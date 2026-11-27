import { describe, expect, it } from "vitest";

import { createAppStore } from "../../app/store";
import type { Expense } from "../../domain/types";
import {
  EXPENSES_STORAGE_KEY,
  loadExpenses,
  type StorageAdapter,
} from "../../storage/expenseStorage";
import { addExpense, deleteExpense } from "./expensesSlice";
import { selectBalances, selectExpenses, selectMembers } from "./selectors";

class MemoryStorage implements StorageAdapter {
  readonly values = new Map<string, string>();
  throwOnGet = false;
  throwOnSet = false;

  constructor(savedExpenses?: unknown) {
    if (savedExpenses !== undefined) {
      this.values.set(EXPENSES_STORAGE_KEY, JSON.stringify(savedExpenses));
    }
  }

  getItem(key: string): string | null {
    if (this.throwOnGet) {
      throw new Error("Storage reads are unavailable");
    }

    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.throwOnSet) {
      throw new Error("Storage writes are unavailable");
    }

    this.values.set(key, value);
  }
}

function createExpense(id = "saved-1"): Expense {
  return {
    id,
    description: "Saved expense",
    amount: 9000,
    paidBy: "m4",
    date: "2026-03-20",
    category: "Other",
    split: { type: "equal", memberIds: ["m1", "m2", "m3"] },
  };
}

function readPersistedValue(storage: MemoryStorage): unknown {
  const value = storage.values.get(EXPENSES_STORAGE_KEY);

  if (value === undefined) {
    return null;
  }

  return JSON.parse(value);
}

describe("store initialization", () => {
  it("uses the five bundled members and six sample expenses without saved data", () => {
    const store = createAppStore({ storage: new MemoryStorage() });

    expect(selectMembers(store.getState())).toHaveLength(5);
    expect(selectExpenses(store.getState())).toHaveLength(6);
  });

  it("uses valid persisted expenses instead of the sample expenses", () => {
    const savedExpense = createExpense();
    const store = createAppStore({
      storage: new MemoryStorage([savedExpense]),
    });

    expect(selectExpenses(store.getState())).toEqual([savedExpense]);
  });

  it("treats a persisted empty list as valid", () => {
    const store = createAppStore({ storage: new MemoryStorage([]) });

    expect(selectExpenses(store.getState())).toEqual([]);
  });

  it("falls back to samples for malformed JSON", () => {
    const storage = new MemoryStorage();
    storage.values.set(EXPENSES_STORAGE_KEY, "not valid JSON");

    const store = createAppStore({ storage });

    expect(selectExpenses(store.getState())).toHaveLength(6);
  });

  it.each([
    { expenses: { id: "not-an-array" }, label: "wrong top-level type" },
    {
      expenses: [{ ...createExpense(), amount: 1.5 }],
      label: "invalid money",
    },
    {
      expenses: [
        {
          ...createExpense(),
          split: { type: "exact", shares: { m1: 1 } },
        },
      ],
      label: "invalid split",
    },
    {
      expenses: [{ ...createExpense(), paidBy: "unknown" }],
      label: "unknown member reference",
    },
  ])("falls back to samples for $label", ({ expenses }) => {
    const store = createAppStore({
      storage: new MemoryStorage(expenses),
    });

    expect(selectExpenses(store.getState())).toHaveLength(6);
  });

  it("falls back to samples when storage access throws", () => {
    const storage = new MemoryStorage();
    storage.throwOnGet = true;

    const store = createAppStore({ storage });

    expect(selectExpenses(store.getState())).toHaveLength(6);
  });
});

describe("expense reducers and persistence", () => {
  it("adds one expense while preserving existing expenses", () => {
    const store = createAppStore({ storage: new MemoryStorage([]) });
    const addedExpense = createExpense("new-expense");

    store.dispatch(addExpense(addedExpense));

    expect(selectExpenses(store.getState())).toEqual([addedExpense]);
  });

  it("ignores an expense with a duplicate ID", () => {
    const originalExpense = createExpense("same-id");
    const store = createAppStore({
      storage: new MemoryStorage([originalExpense]),
    });

    store.dispatch(
      addExpense({ ...originalExpense, description: "Duplicate ID" }),
    );

    expect(selectExpenses(store.getState())).toEqual([originalExpense]);
  });

  it("deletes only the requested expense", () => {
    const firstExpense = createExpense("first");
    const secondExpense = createExpense("second");
    const store = createAppStore({
      storage: new MemoryStorage([firstExpense, secondExpense]),
    });

    store.dispatch(deleteExpense("first"));

    expect(selectExpenses(store.getState())).toEqual([secondExpense]);
  });

  it("treats deletion of an unknown ID as a no-op", () => {
    const originalExpense = createExpense();
    const store = createAppStore({
      storage: new MemoryStorage([originalExpense]),
    });

    store.dispatch(deleteExpense("unknown"));

    expect(selectExpenses(store.getState())).toEqual([originalExpense]);
  });

  it("persists additions after Redux has changed", () => {
    const storage = new MemoryStorage([]);
    const store = createAppStore({ storage });
    const addedExpense = createExpense("added");

    store.dispatch(addExpense(addedExpense));

    expect(readPersistedValue(storage)).toEqual([addedExpense]);
  });

  it("persists deletions after Redux has changed", () => {
    const firstExpense = createExpense("first");
    const secondExpense = createExpense("second");
    const storage = new MemoryStorage([firstExpense, secondExpense]);
    const store = createAppStore({ storage });

    store.dispatch(deleteExpense("first"));

    expect(readPersistedValue(storage)).toEqual([secondExpense]);
  });

  it("keeps the Redux update when a storage write throws", () => {
    const storage = new MemoryStorage([]);
    storage.throwOnSet = true;
    const store = createAppStore({ storage });
    const addedExpense = createExpense("added-despite-storage-failure");

    expect(() => store.dispatch(addExpense(addedExpense))).not.toThrow();
    expect(selectExpenses(store.getState())).toEqual([addedExpense]);
  });
});

describe("storage boundary", () => {
  it("returns null when getItem throws", () => {
    const storage = new MemoryStorage();
    storage.throwOnGet = true;
    const members = selectMembers(
      createAppStore({ storage: new MemoryStorage() }).getState(),
    );

    expect(loadExpenses(members, storage)).toBeNull();
  });
});

describe("selectors", () => {
  it("selects members and expenses", () => {
    const savedExpense = createExpense();
    const store = createAppStore({
      storage: new MemoryStorage([savedExpense]),
    });

    expect(selectMembers(store.getState()).map((member) => member.name)).toEqual([
      "Aarav",
      "Diya",
      "Kabir",
      "Meera",
      "Rohan",
    ]);
    expect(selectExpenses(store.getState())).toEqual([savedExpense]);
  });

  it("reuses the balance engine for the bundled sample expenses", () => {
    const store = createAppStore({ storage: new MemoryStorage() });

    expect(selectBalances(store.getState())).toEqual({
      m1: 1_855_420,
      m2: -369_578,
      m3: 55_408,
      m4: -811_250,
      m5: -730_000,
    });
  });
});
