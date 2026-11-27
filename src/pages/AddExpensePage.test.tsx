import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App } from "../App";
import { createAppStore } from "../app/store";
import { getLocalDateString } from "../domain/validation";
import { selectExpenses } from "../features/expenses/selectors";
import {
  EXPENSES_STORAGE_KEY,
  type StorageAdapter,
} from "../storage/expenseStorage";
import { renderWithProviders } from "../test/test-utils";

class TestStorage implements StorageAdapter {
  readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

function renderForm(storage: StorageAdapter | null = null) {
  const store = createAppStore({ storage });
  return renderWithProviders(<App />, { route: "/expenses/new", store });
}

function fillBaseFields(): void {
  fireEvent.change(screen.getByLabelText("Description"), {
    target: { value: "Coffee" },
  });
  fireEvent.change(screen.getByLabelText("Amount in ₹"), {
    target: { value: "100.00" },
  });
  fireEvent.change(screen.getByLabelText("Paid by"), {
    target: { value: "m1" },
  });
  fireEvent.change(screen.getByLabelText("Date"), {
    target: { value: getLocalDateString() },
  });
  fireEvent.change(screen.getByLabelText("Category"), {
    target: { value: "Food" },
  });
}

function save(): void {
  fireEvent.click(screen.getByRole("button", { name: "Save expense" }));
}

describe("Add Expense form", () => {
  it("renders all base fields, split controls, and five members", () => {
    renderForm();

    expect(screen.getByLabelText("Description")).toBeTruthy();
    expect(screen.getByLabelText("Amount in ₹")).toBeTruthy();
    expect(screen.getByLabelText("Paid by")).toBeTruthy();
    expect(screen.getByLabelText("Date")).toBeTruthy();
    expect(screen.getByLabelText("Category")).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(
      screen.getByRole("group", { name: "How should this be split?" }),
    ).toBeTruthy();
    expect(screen.getAllByRole("checkbox")).toHaveLength(5);
    expect(
      screen
        .getByRole("link", { name: "Add expense" })
        .getAttribute("aria-current"),
    ).toBe("page");
  });

  it("shows all relevant errors after saving an empty form", () => {
    renderForm();
    save();

    expect(screen.getByText("Description is required.")).toBeTruthy();
    expect(screen.getByText("Amount is required.")).toBeTruthy();
    expect(screen.getByText("Paid by is required.")).toBeTruthy();
    expect(screen.getByText("Date is required.")).toBeTruthy();
    expect(screen.getByText("Category is required.")).toBeTruthy();
    expect(screen.getByText("Select at least one member.")).toBeTruthy();
    expect(
      screen.getByRole("alert", { name: "Please fix the form errors" }),
    ).toBe(document.activeElement);
  });

  it("does not update Redux or persistence for invalid input", () => {
    const storage = new TestStorage();
    const { store } = renderForm(storage);
    const initialExpenses = selectExpenses(store.getState());

    save();

    expect(selectExpenses(store.getState())).toEqual(initialExpenses);
    expect(storage.values.has(EXPENSES_STORAGE_KEY)).toBe(false);
  });

  it("shows the required negative-amount message", () => {
    renderForm();
    fireEvent.change(screen.getByLabelText("Amount in ₹"), {
      target: { value: "-1" },
    });
    save();

    expect(screen.getByText("Amount must be more than ₹0")).toBeTruthy();
    const amount = screen.getByLabelText("Amount in ₹");
    expect(amount.getAttribute("aria-invalid")).toBe("true");
    expect(amount.getAttribute("aria-describedby")).toBe("amount-error");
  });

  it("rejects a future date", () => {
    renderForm();
    fireEvent.change(screen.getByLabelText("Date"), {
      target: { value: "2999-01-01" },
    });
    save();

    expect(screen.getByText("Date cannot be in the future.")).toBeTruthy();
  });

  it("shows equal controls and requires a selected member", () => {
    renderForm();

    expect(screen.getByRole("radio", { name: "Equally" })).toBeTruthy();
    expect(screen.getAllByRole("checkbox")).toHaveLength(5);
    save();
    const equalGroup = screen.getByRole("group", { name: "Select members" });
    expect(screen.getByText("Select at least one member.")).toBeTruthy();
    expect(equalGroup.getAttribute("aria-invalid")).toBe("true");
    expect(equalGroup.getAttribute("aria-describedby")).toBe(
      "equal-split-error",
    );
  });

  it("switches to exact controls and reports under-assignment", () => {
    renderForm();
    fillBaseFields();
    fireEvent.click(screen.getByRole("radio", { name: "Exact amounts" }));

    expect(screen.getAllByLabelText(/share in ₹$/)).toHaveLength(5);
    fireEvent.change(screen.getByLabelText("Aarav share in ₹"), {
      target: { value: "50" },
    });
    save();

    expect(screen.getByText("₹50.00 left to assign")).toBeTruthy();
    const exactGroup = screen.getByRole("group", {
      name: "Exact amount per member",
    });
    expect(exactGroup.getAttribute("aria-invalid")).toBe("true");
    expect(exactGroup.getAttribute("aria-describedby")).toBe(
      "exact-total-error",
    );
  });

  it("reports exact over-assignment", () => {
    renderForm();
    fillBaseFields();
    fireEvent.click(screen.getByRole("radio", { name: "Exact amounts" }));
    fireEvent.change(screen.getByLabelText("Aarav share in ₹"), {
      target: { value: "108" },
    });
    save();

    expect(screen.getByText("₹8.00 over-assigned")).toBeTruthy();
  });

  it("switches to percentage controls and requires a 100% total", () => {
    renderForm();
    fillBaseFields();
    fireEvent.click(screen.getByRole("radio", { name: "Percentages" }));

    expect(screen.getAllByLabelText(/percentage$/)).toHaveLength(5);
    fireEvent.change(screen.getByLabelText("Aarav percentage"), {
      target: { value: "60" },
    });
    save();

    expect(
      screen.getByText("Percentages must total 100% (currently 60%)."),
    ).toBeTruthy();
    const percentageGroup = screen.getByRole("group", {
      name: "Percentage per member",
    });
    expect(percentageGroup.getAttribute("aria-invalid")).toBe("true");
    expect(percentageGroup.getAttribute("aria-describedby")).toBe(
      "percent-total-error",
    );
  });

  it("accepts 33.33 + 33.33 + 33.34 percentages", () => {
    const { store } = renderForm();
    fillBaseFields();
    fireEvent.click(screen.getByRole("radio", { name: "Percentages" }));
    fireEvent.change(screen.getByLabelText("Aarav percentage"), {
      target: { value: "33.33" },
    });
    fireEvent.change(screen.getByLabelText("Diya percentage"), {
      target: { value: "33.33" },
    });
    fireEvent.change(screen.getByLabelText("Kabir percentage"), {
      target: { value: "33.34" },
    });
    save();

    expect(selectExpenses(store.getState())).toHaveLength(7);
    expect(selectExpenses(store.getState())[6]?.split).toEqual({
      type: "percent",
      shares: { m1: 33.33, m2: 33.33, m3: 33.34, m4: 0, m5: 0 },
    });
  });

  it("saves a valid exact expense", () => {
    const { store } = renderForm();
    fillBaseFields();
    fireEvent.click(screen.getByRole("radio", { name: "Exact amounts" }));
    fireEvent.change(screen.getByLabelText("Aarav share in ₹"), {
      target: { value: "50" },
    });
    fireEvent.change(screen.getByLabelText("Diya share in ₹"), {
      target: { value: "50" },
    });
    save();

    expect(selectExpenses(store.getState())[6]?.split).toEqual({
      type: "exact",
      shares: { m1: 5000, m2: 5000, m3: 0, m4: 0, m5: 0 },
    });
  });

  it("completes the equal-split integration flow", () => {
    const storage = new TestStorage();
    const { store } = renderForm(storage);
    fillBaseFields();
    fireEvent.click(screen.getByRole("checkbox", { name: "Aarav" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Diya" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Kabir" }));
    save();

    expect(screen.getByRole("heading", { name: "Expenses" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain(
      "Expense added successfully.",
    );
    expect(screen.getByText("Coffee")).toBeTruthy();
    expect(screen.getByText("₹100.00")).toBeTruthy();
    expect(screen.getByText("gets back ₹18,620.86")).toBeTruthy();
    expect(selectExpenses(store.getState())).toHaveLength(7);
    expect(storage.values.has(EXPENSES_STORAGE_KEY)).toBe(true);
  });

  it("cancels back to the dashboard without saving", () => {
    const { store } = renderForm();
    fillBaseFields();
    const initialCount = selectExpenses(store.getState()).length;

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getByRole("heading", { name: "Expenses" })).toBeTruthy();
    expect(selectExpenses(store.getState())).toHaveLength(initialCount);
    expect(screen.queryByText("Coffee")).toBeNull();
  });
});
