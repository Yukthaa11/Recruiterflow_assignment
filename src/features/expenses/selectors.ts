import { createSelector } from "@reduxjs/toolkit";

import type { RootState } from "../../app/store";
import { calculateBalances } from "../../domain/balances";

export const selectMembers = (state: RootState) => state.expenses.members;
export const selectExpenses = (state: RootState) => state.expenses.expenses;
export const selectBalances = createSelector(
  [selectMembers, selectExpenses],
  (members, expenses) => calculateBalances(members, expenses),
);
