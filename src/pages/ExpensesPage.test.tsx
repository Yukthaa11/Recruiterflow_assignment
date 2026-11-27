import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { App } from "../App";
import { createAppStore } from "../app/store";
import { deleteExpense } from "../features/expenses/expensesSlice";
import { renderWithProviders } from "../test/test-utils";

function renderDashboard() {
  const store = createAppStore({ storage: null });
  return renderWithProviders(<App />, { store });
}

function getExpenseRow(description: string): HTMLElement {
  const row = screen
    .getAllByTestId("expense-row")
    .find((candidate) => within(candidate).queryByText(description) !== null);

  if (row === undefined) {
    throw new Error(`Expense row not found: ${description}`);
  }

  return row;
}

describe("Expenses dashboard", () => {
  it("renders all five sample balances", () => {
    renderDashboard();

    expect(screen.getByText("gets back ₹18,554.20")).toBeTruthy();
    expect(screen.getByText("owes ₹3,695.78")).toBeTruthy();
    expect(screen.getByText("gets back ₹554.08")).toBeTruthy();
    expect(screen.getByText("owes ₹8,112.50")).toBeTruthy();
    expect(screen.getByText("owes ₹7,300.00")).toBeTruthy();
  });

  it("renders six expenses newest-first with stable same-date ordering", () => {
    renderDashboard();

    const descriptions = screen
      .getAllByTestId("expense-row")
      .map((row) => within(row).getAllByRole("cell")[1]?.textContent);

    expect(descriptions).toEqual([
      "Airport cab",
      "Groceries",
      "Scuba diving",
      "Scooter rental",
      "Villa booking",
      "Beach shack dinner",
    ]);
  });

  it("shows payer names and Indian-formatted amounts", () => {
    renderDashboard();

    expect(within(getExpenseRow("Airport cab")).getByText("Aarav")).toBeTruthy();
    expect(
      within(getExpenseRow("Villa booking")).getByText("₹24,000.00"),
    ).toBeTruthy();
    expect(
      within(getExpenseRow("Beach shack dinner")).getByText("₹3,250.00"),
    ).toBeTruthy();
    expect(
      within(getExpenseRow("Airport cab")).getByText("₹1,499.99"),
    ).toBeTruthy();
    expect(
      within(getExpenseRow("Airport cab")).getByText("15 Mar 2026"),
    ).toBeTruthy();
    expect(
      screen.getByRole("region", { name: "Expenses table" }).getAttribute(
        "tabindex",
      ),
    ).toBe("0");
  });

  it("shows readable summaries for every split type", () => {
    renderDashboard();

    expect(
      within(getExpenseRow("Villa booking")).getByText("Equally, 5 people"),
    ).toBeTruthy();
    expect(
      within(getExpenseRow("Scuba diving")).getByText(
        "Exact amounts, 3 people",
      ),
    ).toBeTruthy();
    expect(
      within(getExpenseRow("Airport cab")).getByText(
        "Percentages, 3 people",
      ),
    ).toBeTruthy();
  });

  it("filters Food expenses and updates the total", () => {
    renderDashboard();

    fireEvent.change(screen.getByLabelText("Category"), {
      target: { value: "Food" },
    });

    expect(screen.getAllByTestId("expense-row")).toHaveLength(2);
    expect(screen.getByText("Groceries")).toBeTruthy();
    expect(screen.getByText("Beach shack dinner")).toBeTruthy();
    expect(screen.queryByText("Airport cab")).toBeNull();
    expect(screen.getByText("₹4,250.00")).toBeTruthy();
  });

  it("filters Travel expenses and restores all categories", () => {
    renderDashboard();
    const filter = screen.getByLabelText("Category");

    fireEvent.change(filter, { target: { value: "Travel" } });

    expect(screen.getAllByTestId("expense-row")).toHaveLength(2);
    expect(screen.getByText("Airport cab")).toBeTruthy();
    expect(screen.getByText("Scooter rental")).toBeTruthy();
    expect(screen.getByText("₹3,499.99")).toBeTruthy();

    fireEvent.change(filter, { target: { value: "all" } });

    expect(screen.getAllByTestId("expense-row")).toHaveLength(6);
    expect(screen.getByText("₹42,249.99")).toBeTruthy();
  });

  it("keeps the expense and balances when deletion is cancelled", () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    renderDashboard();

    fireEvent.click(
      screen.getByRole("button", { name: "Delete Airport cab" }),
    );

    expect(screen.getByText("Airport cab")).toBeTruthy();
    expect(screen.getByText("gets back ₹18,554.20")).toBeTruthy();
    expect(screen.getByText("₹42,249.99")).toBeTruthy();
  });

  it("deletes a confirmed expense and updates balances and total", () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderDashboard();

    fireEvent.click(
      screen.getByRole("button", { name: "Delete Airport cab" }),
    );

    expect(screen.queryByText("Airport cab")).toBeNull();
    expect(screen.getByText("gets back ₹17,554.16")).toBeTruthy();
    expect(screen.getByText("₹40,750.00")).toBeTruthy();
  });

  it("shows a no-expenses state with an Add expense route", () => {
    const store = createAppStore({ storage: null });

    for (const expense of store.getState().expenses.expenses) {
      store.dispatch(deleteExpense(expense.id));
    }

    renderWithProviders(<App />, { store });

    expect(screen.getByText("No expenses yet.")).toBeTruthy();
    const emptyStateLink = screen.getAllByRole("link", {
      name: "Add expense",
    })[2];
    expect(emptyStateLink?.getAttribute("href")).toBe("/expenses/new");
  });

  it("shows a no-matching-category state", () => {
    renderDashboard();

    fireEvent.change(screen.getByLabelText("Category"), {
      target: { value: "Other" },
    });

    expect(screen.getByText("No expenses in this category.")).toBeTruthy();
    expect(screen.queryAllByTestId("expense-row")).toHaveLength(0);
    expect(screen.getByText("₹0.00")).toBeTruthy();
  });

  it("provides dashboard and navbar navigation with current-page state", () => {
    renderDashboard();

    const expensesLink = screen.getByRole("link", { name: "Expenses" });
    const addExpenseLinks = screen.getAllByRole("link", {
      name: "Add expense",
    });

    expect(expensesLink.getAttribute("href")).toBe("/");
    expect(expensesLink.getAttribute("aria-current")).toBe("page");
    expect(addExpenseLinks).toHaveLength(2);
    expect(
      addExpenseLinks.every(
        (link) => link.getAttribute("href") === "/expenses/new",
      ),
    ).toBe(true);
  });
});
