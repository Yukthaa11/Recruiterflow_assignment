import { describe, expect, it } from "vitest";

import type { ExpenseSplit } from "./types";
import { calculateSplitShares } from "./splits";

function expectConserved(
  amountPaise: number,
  split: ExpenseSplit,
  expectedShares: Record<string, number>,
): void {
  const shares = calculateSplitShares(amountPaise, split);

  expect(shares).toEqual(expectedShares);
  expect(Object.values(shares).reduce((total, share) => total + share, 0)).toBe(
    amountPaise,
  );
  expect(Object.values(shares).every(Number.isSafeInteger)).toBe(true);
}

describe("equal splits", () => {
  it("splits ₹100 between three members without losing a paisa", () => {
    expectConserved(
      10_000,
      { type: "equal", memberIds: ["m1", "m2", "m3"] },
      { m1: 3334, m2: 3333, m3: 3333 },
    );
  });

  it("splits an exactly divisible amount", () => {
    expectConserved(
      300,
      { type: "equal", memberIds: ["m1", "m2", "m3"] },
      { m1: 100, m2: 100, m3: 100 },
    );
  });

  it.each([
    [1, { m1: 1, m2: 0, m3: 0 }],
    [2, { m1: 1, m2: 1, m3: 0 }],
    [3, { m1: 1, m2: 1, m3: 1 }],
  ])("splits %i paise between three members", (amount, expected) => {
    expectConserved(
      amount,
      { type: "equal", memberIds: ["m1", "m2", "m3"] },
      expected,
    );
  });

  it("gives remainder paise in the provided member order", () => {
    expectConserved(
      2,
      { type: "equal", memberIds: ["m3", "m1", "m2"] },
      { m3: 1, m1: 1, m2: 0 },
    );
  });

  it("rejects an empty member list", () => {
    expect(() =>
      calculateSplitShares(100, { type: "equal", memberIds: [] }),
    ).toThrow("An equal split requires at least one member");
  });

  it("rejects duplicate members because a record cannot preserve both shares", () => {
    expect(() =>
      calculateSplitShares(100, {
        type: "equal",
        memberIds: ["m1", "m1"],
      }),
    ).toThrow("A split cannot contain duplicate members");
  });
});

describe("exact splits", () => {
  it("preserves valid exact integer-paise shares", () => {
    expectConserved(
      100_000,
      { type: "exact", shares: { m1: 50_000, m2: 25_000, m3: 25_000 } },
      { m1: 50_000, m2: 25_000, m3: 25_000 },
    );
  });

  it("rejects a total below the expense", () => {
    expect(() =>
      calculateSplitShares(100, { type: "exact", shares: { m1: 99 } }),
    ).toThrow("Exact shares must total the expense amount");
  });

  it("rejects a total above the expense", () => {
    expect(() =>
      calculateSplitShares(100, { type: "exact", shares: { m1: 101 } }),
    ).toThrow("Exact shares must total the expense amount");
  });

  it.each([-1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid exact share %s",
    (share) => {
      expect(() =>
        calculateSplitShares(100, {
          type: "exact",
          shares: { m1: share, m2: 100 },
        }),
      ).toThrow("must be a non-negative safe integer in paise");
    },
  );
});

describe("percentage splits", () => {
  it("calculates a 60% / 40% split", () => {
    expectConserved(
      1_000,
      { type: "percent", shares: { m1: 60, m2: 40 } },
      { m1: 600, m2: 400 },
    );
  });

  it("calculates a 50% / 25% / 25% split", () => {
    expectConserved(
      2_000,
      { type: "percent", shares: { m1: 50, m2: 25, m3: 25 } },
      { m1: 1000, m2: 500, m3: 500 },
    );
  });

  it("converts two-decimal percentages to basis points", () => {
    expectConserved(
      10_000,
      { type: "percent", shares: { m1: 33.33, m2: 33.33, m3: 33.34 } },
      { m1: 3333, m2: 3333, m3: 3334 },
    );
  });

  it("distributes percentage rounding remainder by property order", () => {
    expectConserved(
      1,
      { type: "percent", shares: { m3: 33.33, m1: 33.33, m2: 33.34 } },
      { m3: 1, m1: 0, m2: 0 },
    );
  });

  it("calculates the Airport cab sample exactly", () => {
    expectConserved(
      149_999,
      { type: "percent", shares: { m1: 33.33, m2: 33.33, m3: 33.34 } },
      { m1: 49_995, m2: 49_995, m3: 50_009 },
    );
  });

  it("rejects a percentage total below 100", () => {
    expect(() =>
      calculateSplitShares(100, {
        type: "percent",
        shares: { m1: 60, m2: 39.99 },
      }),
    ).toThrow("Percentage shares must total exactly 100%");
  });

  it("rejects a percentage total above 100", () => {
    expect(() =>
      calculateSplitShares(100, {
        type: "percent",
        shares: { m1: 60, m2: 40.01 },
      }),
    ).toThrow("Percentage shares must total exactly 100%");
  });

  it("rejects percentages with more than two decimal places", () => {
    expect(() =>
      calculateSplitShares(100, {
        type: "percent",
        shares: { m1: 33.333, m2: 66.667 },
      }),
    ).toThrow("must have no more than two decimal places");
  });

  it.each([-1, 100.01, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects percentage %s",
    (percentage) => {
      expect(() =>
        calculateSplitShares(100, {
          type: "percent",
          shares: { m1: percentage, m2: 100 },
        }),
      ).toThrow("must be between 0 and 100");
    },
  );
});

describe("money input invariants", () => {
  it.each([-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid amount %s",
    (amount) => {
      expect(() =>
        calculateSplitShares(amount, { type: "equal", memberIds: ["m1"] }),
      ).toThrow("Amount must be a non-negative safe integer in paise");
    },
  );
});
