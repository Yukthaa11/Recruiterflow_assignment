import { describe, expect, it } from "vitest";

import sampleDataJson from "../data/sample-data.json";
import { calculateBalances } from "./balances";
import { CATEGORIES, type Expense, type Member, type TripData } from "./types";

const members: Member[] = [
  { id: "m1", name: "Aarav" },
  { id: "m2", name: "Diya" },
  { id: "m3", name: "Kabir" },
  { id: "m4", name: "Meera" },
  { id: "m5", name: "Rohan" },
];

function expense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: "expense-1",
    description: "Test expense",
    amount: 10_000,
    paidBy: "m1",
    date: "2026-03-12",
    category: "Other",
    split: { type: "equal", memberIds: ["m1", "m2", "m3"] },
    ...overrides,
  };
}

function expectZeroSum(
  inputMembers: Member[],
  expenses: Expense[],
  expectedBalances: Record<string, number>,
): void {
  const balances = calculateBalances(inputMembers, expenses);

  expect(balances).toEqual(expectedBalances);
  expect(
    Object.values(balances).reduce((total, balance) => total + balance, 0),
  ).toBe(0);
  expect(Object.values(balances).every(Number.isSafeInteger)).toBe(true);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isMember(value: unknown): value is Member {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string"
  );
}

function hasNumericShares(value: unknown): value is Record<string, number> {
  return (
    isRecord(value) &&
    Object.values(value).every((share) => typeof share === "number")
  );
}

function isExpense(value: unknown): value is Expense {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.description !== "string" ||
    typeof value.amount !== "number" ||
    typeof value.paidBy !== "string" ||
    typeof value.date !== "string" ||
    !CATEGORIES.some((category) => category === value.category) ||
    !isRecord(value.split) ||
    typeof value.split.type !== "string"
  ) {
    return false;
  }

  if (value.split.type === "equal") {
    return (
      Array.isArray(value.split.memberIds) &&
      value.split.memberIds.every((memberId) => typeof memberId === "string")
    );
  }

  if (value.split.type === "exact" || value.split.type === "percent") {
    return hasNumericShares(value.split.shares);
  }

  return false;
}

function isTripData(value: unknown): value is TripData {
  return (
    isRecord(value) &&
    Array.isArray(value.members) &&
    value.members.every(isMember) &&
    Array.isArray(value.expenses) &&
    value.expenses.every(isExpense)
  );
}

describe("calculateBalances", () => {
  it("initializes every member to zero when there are no expenses", () => {
    expectZeroSum(members, [], {
      m1: 0,
      m2: 0,
      m3: 0,
      m4: 0,
      m5: 0,
    });
  });

  it("credits and debits a payer who also participates", () => {
    expectZeroSum(members.slice(0, 3), [expense()], {
      m1: 6666,
      m2: -3333,
      m3: -3333,
    });
  });

  it("credits a payer who is excluded from the split", () => {
    expectZeroSum(
      members.slice(0, 4),
      [
        expense({
          amount: 90_000,
          paidBy: "m4",
          split: { type: "equal", memberIds: ["m1", "m2", "m3"] },
        }),
      ],
      { m1: -30_000, m2: -30_000, m3: -30_000, m4: 90_000 },
    );
  });

  it("calculates balances for an exact split", () => {
    expectZeroSum(
      members.slice(0, 3),
      [
        expense({
          paidBy: "m2",
          split: { type: "exact", shares: { m1: 2000, m2: 3000, m3: 5000 } },
        }),
      ],
      { m1: -2000, m2: 7000, m3: -5000 },
    );
  });

  it("calculates balances for a percentage split", () => {
    expectZeroSum(
      members.slice(0, 4),
      [
        expense({
          amount: 101,
          paidBy: "m4",
          split: { type: "percent", shares: { m1: 50, m2: 25, m3: 25 } },
        }),
      ],
      { m1: -51, m2: -25, m3: -25, m4: 101 },
    );
  });

  it("accumulates multiple expenses and leaves an uninvolved member at zero", () => {
    expectZeroSum(
      members.slice(0, 4),
      [
        expense({
          id: "expense-1",
          amount: 300,
          paidBy: "m1",
          split: { type: "equal", memberIds: ["m1", "m2", "m3"] },
        }),
        expense({
          id: "expense-2",
          amount: 200,
          paidBy: "m2",
          split: { type: "exact", shares: { m1: 50, m2: 150 } },
        }),
      ],
      { m1: 150, m2: -50, m3: -100, m4: 0 },
    );
  });

  it("rejects an unknown payer", () => {
    expect(() =>
      calculateBalances(members, [expense({ paidBy: "unknown" })]),
    ).toThrow("Unknown payer ID: unknown");
  });

  it("rejects an unknown split participant", () => {
    expect(() =>
      calculateBalances(members, [
        expense({
          split: { type: "exact", shares: { unknown: 10_000 } },
        }),
      ]),
    ).toThrow("Unknown split participant ID: unknown");
  });

  it("rejects duplicate member IDs", () => {
    expect(() =>
      calculateBalances(
        [
          { id: "m1", name: "Aarav" },
          { id: "m1", name: "Another Aarav" },
        ],
        [],
      ),
    ).toThrow("Duplicate member ID: m1");
  });

  it.each([-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid expense amount %s",
    (amount) => {
      expect(() => calculateBalances(members, [expense({ amount })])).toThrow(
        "must be a non-negative safe integer in paise",
      );
    },
  );

  it("rejects an accumulated balance outside the safe integer range", () => {
    const maximum = Number.MAX_SAFE_INTEGER;
    const largeExpense = (id: string): Expense =>
      expense({
        id,
        amount: maximum,
        paidBy: "m1",
        split: { type: "exact", shares: { m2: maximum } },
      });

    expect(() =>
      calculateBalances(members.slice(0, 2), [
        largeExpense("expense-1"),
        largeExpense("expense-2"),
      ]),
    ).toThrow("Balance for m1 exceeds the safe integer range");
  });

  it("calculates the complete assignment sample exactly", () => {
    if (!isTripData(sampleDataJson)) {
      throw new Error("Sample data does not match the TripData domain model");
    }

    expectZeroSum(sampleDataJson.members, sampleDataJson.expenses, {
      m1: 1_855_420,
      m2: -369_578,
      m3: 55_408,
      m4: -811_250,
      m5: -730_000,
    });
  });
});
