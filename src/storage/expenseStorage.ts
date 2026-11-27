import { calculateSplitShares } from "../domain/splits";
import {
  CATEGORIES,
  type EqualSplit,
  type ExactSplit,
  type Expense,
  type ExpenseSplit,
  type Member,
  type PercentSplit,
} from "../domain/types";

export const EXPENSES_STORAGE_KEY = "recruiterflow-trip-splitter-expenses";

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function usesKnownMemberIds(
  memberIds: string[],
  knownMemberIds: ReadonlySet<string>,
): boolean {
  return memberIds.every((memberId) => knownMemberIds.has(memberId));
}

function isEqualSplit(
  value: unknown,
  knownMemberIds: ReadonlySet<string>,
): value is EqualSplit {
  return (
    isRecord(value) &&
    value.type === "equal" &&
    Array.isArray(value.memberIds) &&
    value.memberIds.every((memberId) => typeof memberId === "string") &&
    usesKnownMemberIds(value.memberIds, knownMemberIds)
  );
}

function hasKnownNumericShares(
  value: unknown,
  knownMemberIds: ReadonlySet<string>,
): value is Record<string, number> {
  return (
    isRecord(value) &&
    Object.entries(value).every(
      ([memberId, share]) =>
        knownMemberIds.has(memberId) && typeof share === "number",
    )
  );
}

function isExactSplit(
  value: unknown,
  knownMemberIds: ReadonlySet<string>,
): value is ExactSplit {
  return (
    isRecord(value) &&
    value.type === "exact" &&
    hasKnownNumericShares(value.shares, knownMemberIds)
  );
}

function isPercentSplit(
  value: unknown,
  knownMemberIds: ReadonlySet<string>,
): value is PercentSplit {
  return (
    isRecord(value) &&
    value.type === "percent" &&
    hasKnownNumericShares(value.shares, knownMemberIds)
  );
}

function isExpenseSplit(
  value: unknown,
  knownMemberIds: ReadonlySet<string>,
): value is ExpenseSplit {
  return (
    isEqualSplit(value, knownMemberIds) ||
    isExactSplit(value, knownMemberIds) ||
    isPercentSplit(value, knownMemberIds)
  );
}

function isExpense(
  value: unknown,
  knownMemberIds: ReadonlySet<string>,
): value is Expense {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.description !== "string" ||
    !Number.isSafeInteger(value.amount) ||
    typeof value.amount !== "number" ||
    value.amount < 0 ||
    typeof value.paidBy !== "string" ||
    !knownMemberIds.has(value.paidBy) ||
    typeof value.date !== "string" ||
    !CATEGORIES.some((category) => category === value.category) ||
    !isExpenseSplit(value.split, knownMemberIds)
  ) {
    return false;
  }

  try {
    calculateSplitShares(value.amount, value.split);
    return true;
  } catch {
    return false;
  }
}

export function validateExpenses(
  value: unknown,
  members: Member[],
): Expense[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const knownMemberIds = new Set(members.map((member) => member.id));

  if (!value.every((expense) => isExpense(expense, knownMemberIds))) {
    return null;
  }

  const expenseIds = new Set(value.map((expense) => expense.id));

  return expenseIds.size === value.length ? value : null;
}

export function getBrowserStorage(): StorageAdapter | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function loadExpenses(
  members: Member[],
  storage: StorageAdapter | null = getBrowserStorage(),
): Expense[] | null {
  if (storage === null) {
    return null;
  }

  try {
    const savedValue = storage.getItem(EXPENSES_STORAGE_KEY);

    if (savedValue === null) {
      return null;
    }

    return validateExpenses(JSON.parse(savedValue), members);
  } catch {
    return null;
  }
}

/** Storage writes are best-effort: Redux remains authoritative on failure. */
export function saveExpenses(
  expenses: Expense[],
  storage: StorageAdapter | null = getBrowserStorage(),
): void {
  if (storage === null) {
    return;
  }

  try {
    storage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(expenses));
  } catch {
    // Quota, privacy, and access failures must not roll back Redux state.
  }
}
