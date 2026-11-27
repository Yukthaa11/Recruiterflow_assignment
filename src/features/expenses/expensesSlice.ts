import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { Expense, Member } from "../../domain/types";

export interface ExpensesState {
  members: Member[];
  expenses: Expense[];
}

const initialState: ExpensesState = {
  members: [],
  expenses: [],
};

const expensesSlice = createSlice({
  name: "expenses",
  initialState,
  reducers: {
    addExpense(state, action: PayloadAction<Expense>) {
      const alreadyExists = state.expenses.some(
        (expense) => expense.id === action.payload.id,
      );

      if (!alreadyExists) {
        state.expenses.push(action.payload);
      }
    },
    deleteExpense(state, action: PayloadAction<string>) {
      const expenseIndex = state.expenses.findIndex(
        (expense) => expense.id === action.payload,
      );

      if (expenseIndex !== -1) {
        state.expenses.splice(expenseIndex, 1);
      }
    },
  },
});

export const { addExpense, deleteExpense } = expensesSlice.actions;
export const expensesReducer = expensesSlice.reducer;
