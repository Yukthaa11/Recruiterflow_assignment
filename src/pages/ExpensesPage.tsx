import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { useAppDispatch, useAppSelector } from "../app/hooks";
import { BalanceCard } from "../components/BalanceCard/BalanceCard";
import { ExpenseTable } from "../components/ExpenseTable/ExpenseTable";
import { formatPaise } from "../domain/money";
import { CATEGORIES, type Category, type Expense } from "../domain/types";
import { deleteExpense } from "../features/expenses/expensesSlice";
import {
  selectBalances,
  selectExpenses,
  selectMembers,
} from "../features/expenses/selectors";

type CategoryFilter = "all" | Category;

function isExpenseAddedState(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    "expenseAdded" in value &&
    value.expenseAdded === true
  );
}

function isCategoryFilter(value: string): value is CategoryFilter {
  return value === "all" || CATEGORIES.some((category) => category === value);
}

function sortNewestFirst(expenses: Expense[]): Expense[] {
  return expenses
    .map((expense, originalIndex) => ({ expense, originalIndex }))
    .sort(
      (first, second) =>
        second.expense.date.localeCompare(first.expense.date) ||
        first.originalIndex - second.originalIndex,
    )
    .map(({ expense }) => expense);
}

function totalExpensePaise(expenses: Expense[]): number {
  const total = expenses.reduce(
    (runningTotal, expense) => runningTotal + BigInt(expense.amount),
    0n,
  );

  if (total > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError("Visible expense total exceeds the safe integer range");
  }

  return Number(total);
}

export function ExpensesPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [showExpenseAddedMessage] = useState(() =>
    isExpenseAddedState(location.state),
  );
  const dispatch = useAppDispatch();
  const members = useAppSelector(selectMembers);
  const expenses = useAppSelector(selectExpenses);
  const balances = useAppSelector(selectBalances);
  const [categoryFilter, setCategoryFilter] =
    useState<CategoryFilter>("all");

  const visibleExpenses = useMemo(() => {
    const filteredExpenses =
      categoryFilter === "all"
        ? expenses
        : expenses.filter((expense) => expense.category === categoryFilter);

    return sortNewestFirst(filteredExpenses);
  }, [categoryFilter, expenses]);

  const visibleTotal = totalExpensePaise(visibleExpenses);

  useEffect(() => {
    if (isExpenseAddedState(location.state)) {
      void navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  function handleDelete(expense: Expense): void {
    const confirmed = window.confirm(
      `Delete “${expense.description}”? This action cannot be undone.`,
    );

    if (confirmed) {
      dispatch(deleteExpense(expense.id));
    }
  }

  function handleCategoryChange(event: ChangeEvent<HTMLSelectElement>): void {
    if (isCategoryFilter(event.target.value)) {
      setCategoryFilter(event.target.value);
    }
  }

  return (
    <main className="page-shell">
      <section className="page-heading">
        <div>
          <p className="eyebrow">Goa trip</p>
          <h1>Expenses</h1>
          <p className="page-heading__description">
            Track shared costs and see where everyone stands.
          </p>
        </div>
        <Link className="button button--primary" to="/expenses/new">
          Add expense
        </Link>
      </section>

      {showExpenseAddedMessage && (
        <p className="success-message" role="status">
          Expense added successfully.
        </p>
      )}

      <section aria-labelledby="balances-heading">
        <div className="section-heading">
          <h2 id="balances-heading">Group balances</h2>
        </div>
        <div className="balance-grid">
          {members.map((member) => (
            <BalanceCard
              key={member.id}
              memberName={member.name}
              balance={balances[member.id] ?? 0}
            />
          ))}
        </div>
      </section>

      <section className="expenses-section" aria-labelledby="expenses-heading">
        <div className="section-heading section-heading--expenses">
          <div>
            <h2 id="expenses-heading">Trip expenses</h2>
            <p className="expense-total" aria-live="polite">
              Total shown: <strong>{formatPaise(visibleTotal)}</strong>
            </p>
          </div>
          <div className="filter-control">
            <label htmlFor="category-filter">Category</label>
            <select
              id="category-filter"
              value={categoryFilter}
              onChange={handleCategoryChange}
            >
              <option value="all">All categories</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
        </div>

        {expenses.length === 0 ? (
          <div className="empty-state">
            <h3>No expenses yet.</h3>
            <p>Add the first shared cost for this trip.</p>
            <Link to="/expenses/new">Add expense</Link>
          </div>
        ) : visibleExpenses.length === 0 ? (
          <div className="empty-state">
            <h3>No expenses in this category.</h3>
            <p>Choose another category to see more expenses.</p>
          </div>
        ) : (
          <ExpenseTable
            expenses={visibleExpenses}
            members={members}
            onDelete={handleDelete}
          />
        )}
      </section>
    </main>
  );
}
