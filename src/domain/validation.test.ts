import { describe, expect, it } from "vitest";

import type { Member } from "./types";
import {
  createEmptyExpenseDraft,
  validateExpenseForm,
  type ExpenseFormDraft,
  type ExpenseFormErrors,
} from "./validation";

const members: Member[] = [
  { id: "m1", name: "Aarav" },
  { id: "m2", name: "Diya" },
  { id: "m3", name: "Kabir" },
  { id: "m4", name: "Meera" },
  { id: "m5", name: "Rohan" },
];
const today = "2026-03-20";

function validDraft(): ExpenseFormDraft {
  return {
    ...createEmptyExpenseDraft(members),
    description: "Coffee",
    amount: "100.00",
    paidBy: "m1",
    date: today,
    category: "Food",
    selectedMemberIds: ["m1", "m2", "m3"],
  };
}

function errorsFor(draft: ExpenseFormDraft): ExpenseFormErrors {
  const result = validateExpenseForm(draft, { members, today });
  if (result.ok) throw new Error("Expected validation to fail");
  return result.errors;
}

function expectValid(draft: ExpenseFormDraft): void {
  expect(validateExpenseForm(draft, { members, today }).ok).toBe(true);
}

describe("expense description validation", () => {
  it.each(["", "   "])("rejects an empty description", (description) => {
    expect(errorsFor({ ...validDraft(), description }).description).toBe(
      "Description is required.",
    );
  });

  it("rejects descriptions longer than 60 characters", () => {
    expect(errorsFor({ ...validDraft(), description: "x".repeat(61) }).description)
      .toBe("Description must be 60 characters or fewer.");
  });

  it("accepts and trims a valid description", () => {
    const result = validateExpenseForm(
      { ...validDraft(), description: "  Coffee  " },
      { members, today },
    );
    expect(result).toMatchObject({
      ok: true,
      expenseData: { description: "Coffee" },
    });
  });
});

describe("expense amount validation", () => {
  it("requires an amount", () => {
    expect(errorsFor({ ...validDraft(), amount: "" }).amount).toBe(
      "Amount is required.",
    );
  });

  it.each(["0", "-1"])("rejects non-positive amount %s", (amount) => {
    expect(errorsFor({ ...validDraft(), amount }).amount).toBe(
      "Amount must be more than ₹0",
    );
  });

  it("rejects an amount above ₹10,00,000", () => {
    expect(errorsFor({ ...validDraft(), amount: "1000000.01" }).amount).toBe(
      "Amount must be at most ₹10,00,000.00.",
    );
  });

  it("rejects more than two decimal places", () => {
    expect(errorsFor({ ...validDraft(), amount: "1.234" }).amount).toBe(
      "Enter a valid amount with up to 2 decimal places.",
    );
  });

  it("accepts a valid amount as integer paise", () => {
    const result = validateExpenseForm(validDraft(), { members, today });
    expect(result).toMatchObject({ ok: true, expenseData: { amount: 10_000 } });
  });
});

describe("required fields and date validation", () => {
  it("reports paid-by and category errors together", () => {
    const errors = errorsFor({ ...validDraft(), paidBy: "", category: "" });
    expect(errors.paidBy).toBe("Paid by is required.");
    expect(errors.category).toBe("Category is required.");
  });

  it("requires a date", () => {
    expect(errorsFor({ ...validDraft(), date: "" }).date).toBe(
      "Date is required.",
    );
  });

  it("rejects a future date", () => {
    expect(errorsFor({ ...validDraft(), date: "2026-03-21" }).date).toBe(
      "Date cannot be in the future.",
    );
  });

  it.each(["2026-03-20", "2026-03-19"])("accepts date %s", (date) => {
    expectValid({ ...validDraft(), date });
  });
});

describe("equal split validation", () => {
  it("requires at least one selected member", () => {
    expect(errorsFor({ ...validDraft(), selectedMemberIds: [] }).equalSplit).toBe(
      "Select at least one member.",
    );
  });

  it.each([
    { selectedMemberIds: ["m2"] },
    { selectedMemberIds: ["m1", "m3", "m5"] },
  ])(
    "accepts selected members $selectedMemberIds",
    ({ selectedMemberIds }) => {
      expectValid({ ...validDraft(), selectedMemberIds });
    },
  );
});

describe("exact split validation", () => {
  function exactDraft(shares: Record<string, string>): ExpenseFormDraft {
    return { ...validDraft(), splitType: "exact", exactShares: shares };
  }

  it("accepts an exact total", () => {
    expectValid(exactDraft({ m1: "50", m2: "25", m3: "25" }));
  });

  it("reports the amount left to assign", () => {
    expect(
      errorsFor(exactDraft({ m1: "25", m2: "25" })).exactTotal,
    ).toBe("₹50.00 left to assign");
  });

  it("reports an over-assigned amount", () => {
    expect(
      errorsFor(exactDraft({ m1: "60", m2: "48" })).exactTotal,
    ).toBe("₹8.00 over-assigned");
  });

  it("rejects a negative share", () => {
    expect(
      errorsFor(exactDraft({ m1: "-1", m2: "101" })).exactShares?.m1,
    ).toBe("Share must be ₹0 or more.");
  });

  it("rejects a share with more than two decimals", () => {
    expect(
      errorsFor(exactDraft({ m1: "1.234", m2: "98.766" })).exactShares
        ?.m1,
    ).toBe("Enter a valid share with up to 2 decimal places.");
  });
});

describe("percentage split validation", () => {
  function percentDraft(shares: Record<string, string>): ExpenseFormDraft {
    return { ...validDraft(), splitType: "percent", percentShares: shares };
  }

  it.each([
    [{ m1: "60", m2: "40" }],
    [{ m1: "33.33", m2: "33.33", m3: "33.34" }],
  ])("accepts percentages totaling exactly 100", (shares) => {
    expectValid(percentDraft(shares));
  });

  it.each([
    [{ m1: "60", m2: "30" }, "90"],
    [{ m1: "60", m2: "50" }, "110"],
  ])("rejects a percentage total of %s", (shares, total) => {
    expect(errorsFor(percentDraft(shares)).percentTotal).toBe(
      `Percentages must total 100% (currently ${total}%).`,
    );
  });

  it.each(["-1", "100.01"])("rejects individual percentage %s", (value) => {
    expect(errorsFor(percentDraft({ m1: value, m2: "100" })).percentShares?.m1)
      .toBe("Percentage must be between 0 and 100.");
  });

  it("rejects more than two percentage decimals", () => {
    expect(
      errorsFor(percentDraft({ m1: "33.333", m2: "66.667" }))
        .percentShares?.m1,
    ).toBe("Enter a percentage with up to 2 decimal places.");
  });
});

describe("complete-form validation", () => {
  it("returns every relevant error for an empty draft", () => {
    const errors = errorsFor(createEmptyExpenseDraft(members));
    expect(errors).toMatchObject({
      description: "Description is required.",
      amount: "Amount is required.",
      paidBy: "Paid by is required.",
      date: "Date is required.",
      category: "Category is required.",
      equalSplit: "Select at least one member.",
    });
  });
});
