import { formatDisplayDate } from "../../domain/date";
import { formatPaise } from "../../domain/money";
import type { Expense, ExpenseSplit, Member } from "../../domain/types";

interface ExpenseTableProps {
  expenses: Expense[];
  members: Member[];
  onDelete: (expense: Expense) => void;
}

export function getSplitSummary(split: ExpenseSplit): string {
  switch (split.type) {
    case "equal":
      return `Equally, ${split.memberIds.length} people`;
    case "exact":
      return `Exact amounts, ${Object.keys(split.shares).length} people`;
    case "percent":
      return `Percentages, ${Object.keys(split.shares).length} people`;
  }
}

export function ExpenseTable({
  expenses,
  members,
  onDelete,
}: ExpenseTableProps) {
  const memberNames = new Map(
    members.map((member) => [member.id, member.name]),
  );

  return (
    <div
      className="table-scroll"
      role="region"
      aria-label="Expenses table"
      tabIndex={0}
    >
      <table className="expense-table">
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Description</th>
            <th scope="col">Category</th>
            <th scope="col">Paid by</th>
            <th scope="col">Amount</th>
            <th scope="col">Split</th>
            <th scope="col">
              <span className="visually-hidden">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {expenses.map((expense) => (
            <tr key={expense.id} data-testid="expense-row">
              <td>
                <time dateTime={expense.date}>
                  {formatDisplayDate(expense.date)}
                </time>
              </td>
              <td className="expense-table__description">{expense.description}</td>
              <td>{expense.category}</td>
              <td>{memberNames.get(expense.paidBy) ?? "Unknown member"}</td>
              <td className="expense-table__amount">
                {formatPaise(expense.amount)}
              </td>
              <td>{getSplitSummary(expense.split)}</td>
              <td>
                <button
                  type="button"
                  className="button button--danger button--small"
                  aria-label={`Delete ${expense.description}`}
                  onClick={() => onDelete(expense)}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
