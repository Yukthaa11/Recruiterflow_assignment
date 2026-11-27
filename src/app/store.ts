import { configureStore } from "@reduxjs/toolkit";

import sampleDataJson from "../data/sample-data.json";
import type { Member } from "../domain/types";
import { expensesReducer } from "../features/expenses/expensesSlice";
import {
  getBrowserStorage,
  loadExpenses,
  saveExpenses,
  type StorageAdapter,
  validateExpenses,
} from "../storage/expenseStorage";

function isMember(value: unknown): value is Member {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "name" in value &&
    typeof value.name === "string"
  );
}

function readSampleMembers(value: unknown): Member[] {
  if (!Array.isArray(value) || !value.every(isMember)) {
    throw new Error("Bundled sample members are invalid");
  }

  if (new Set(value.map((member) => member.id)).size !== value.length) {
    throw new Error("Bundled sample members contain duplicate IDs");
  }

  return value;
}

const sampleMembers = readSampleMembers(sampleDataJson.members);
const sampleExpenses = validateExpenses(sampleDataJson.expenses, sampleMembers);

if (sampleExpenses === null) {
  throw new Error("Bundled sample expenses are invalid");
}

export interface CreateAppStoreOptions {
  storage?: StorageAdapter | null;
}

export const createAppStore = (options: CreateAppStoreOptions = {}) => {
  const storage =
    options.storage === undefined ? getBrowserStorage() : options.storage;
  const persistedExpenses = loadExpenses(sampleMembers, storage);
  const appStore = configureStore({
    reducer: {
      expenses: expensesReducer,
    },
    preloadedState: {
      expenses: {
        members: sampleMembers,
        expenses: persistedExpenses ?? sampleExpenses,
      },
    },
  });

  let previouslyPersistedExpenses = appStore.getState().expenses.expenses;

  appStore.subscribe(() => {
    const currentExpenses = appStore.getState().expenses.expenses;

    if (currentExpenses !== previouslyPersistedExpenses) {
      previouslyPersistedExpenses = currentExpenses;
      saveExpenses(currentExpenses, storage);
    }
  });

  return appStore;
};

export const store = createAppStore();

export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
