import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { useAppDispatch, useAppSelector } from "../app/hooks";
import { CATEGORIES, type Category, type Expense } from "../domain/types";
import {
  createEmptyExpenseDraft,
  getLocalDateString,
  validateExpenseForm,
  type ExpenseFormDraft,
  type ExpenseFormErrors,
} from "../domain/validation";
import { addExpense } from "../features/expenses/expensesSlice";
import { selectMembers } from "../features/expenses/selectors";

interface FieldErrorProps {
  id: string;
  message: string | undefined;
}

function FieldError({ id, message }: FieldErrorProps) {
  return message === undefined ? null : (
    <p className="field-error" id={id}>
      {message}
    </p>
  );
}

function describedBy(error: string | undefined, errorId: string) {
  return error === undefined ? undefined : errorId;
}

function isCategory(value: string): value is Category {
  return CATEGORIES.some((category) => category === value);
}

function createExpenseId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `expense-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function AddExpensePage() {
  const members = useAppSelector(selectMembers);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<ExpenseFormDraft>(() =>
    createEmptyExpenseDraft(members),
  );
  const [errors, setErrors] = useState<ExpenseFormErrors>({});
  const [invalidSubmissionCount, setInvalidSubmissionCount] = useState(0);
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const today = getLocalDateString();
  const hasErrors = Object.keys(errors).length > 0;

  useEffect(() => {
    if (invalidSubmissionCount > 0) {
      errorSummaryRef.current?.focus();
    }
  }, [invalidSubmissionCount]);

  function updateDraft<Key extends keyof ExpenseFormDraft>(
    key: Key,
    value: ExpenseFormDraft[Key],
  ): void {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function toggleEqualMember(memberId: string, checked: boolean): void {
    const selectedIds = new Set(draft.selectedMemberIds);
    if (checked) selectedIds.add(memberId);
    else selectedIds.delete(memberId);

    updateDraft(
      "selectedMemberIds",
      members
        .filter((member) => selectedIds.has(member.id))
        .map((member) => member.id),
    );
  }

  function updateShare(
    field: "exactShares" | "percentShares",
    memberId: string,
    value: string,
  ): void {
    updateDraft(field, { ...draft[field], [memberId]: value });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const result = validateExpenseForm(draft, { members, today });

    if (!result.ok) {
      setErrors(result.errors);
      setInvalidSubmissionCount((count) => count + 1);
      return;
    }

    const expense: Expense = {
      id: createExpenseId(),
      ...result.expenseData,
    };

    dispatch(addExpense(expense));
    void navigate("/", { replace: true, state: { expenseAdded: true } });
  }

  return (
    <main className="page-shell form-page">
      <section className="page-heading">
        <div>
          <p className="eyebrow">Goa trip</p>
          <h1>Add expense</h1>
          <p className="page-heading__description">
            Record who paid and how the cost should be shared.
          </p>
        </div>
      </section>

      <form className="expense-form" onSubmit={handleSubmit} noValidate>
        {hasErrors && (
          <div
            className="error-summary"
            ref={errorSummaryRef}
            role="alert"
            tabIndex={-1}
            aria-labelledby="error-summary-heading"
          >
            <h2 id="error-summary-heading">Please fix the form errors</h2>
            <p>Review the highlighted fields below, then try saving again.</p>
          </div>
        )}

        <section className="form-section" aria-labelledby="details-heading">
          <h2 id="details-heading">Expense details</h2>
          <div className="form-grid">
            <div className="form-field form-field--wide">
              <label htmlFor="description">Description</label>
              <input
                id="description"
                value={draft.description}
                onChange={(event) => updateDraft("description", event.target.value)}
                aria-invalid={errors.description !== undefined}
                aria-describedby={describedBy(errors.description, "description-error")}
              />
              <FieldError id="description-error" message={errors.description} />
            </div>

            <div className="form-field">
              <label htmlFor="amount">Amount in ₹</label>
              <input
                id="amount"
                inputMode="decimal"
                value={draft.amount}
                onChange={(event) => updateDraft("amount", event.target.value)}
                aria-invalid={errors.amount !== undefined}
                aria-describedby={describedBy(errors.amount, "amount-error")}
              />
              <FieldError id="amount-error" message={errors.amount} />
            </div>

            <div className="form-field">
              <label htmlFor="paid-by">Paid by</label>
              <select
                id="paid-by"
                value={draft.paidBy}
                onChange={(event) => updateDraft("paidBy", event.target.value)}
                aria-invalid={errors.paidBy !== undefined}
                aria-describedby={describedBy(errors.paidBy, "paid-by-error")}
              >
                <option value="">Choose a member</option>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>{member.name}</option>
                ))}
              </select>
              <FieldError id="paid-by-error" message={errors.paidBy} />
            </div>

            <div className="form-field">
              <label htmlFor="expense-date">Date</label>
              <input
                id="expense-date"
                type="date"
                max={today}
                value={draft.date}
                onChange={(event) => updateDraft("date", event.target.value)}
                aria-invalid={errors.date !== undefined}
                aria-describedby={describedBy(errors.date, "date-error")}
              />
              <FieldError id="date-error" message={errors.date} />
            </div>

            <div className="form-field">
              <label htmlFor="category">Category</label>
              <select
                id="category"
                value={draft.category}
                onChange={(event) => {
                  const value = event.target.value;
                  updateDraft("category", isCategory(value) ? value : "");
                }}
                aria-invalid={errors.category !== undefined}
                aria-describedby={describedBy(errors.category, "category-error")}
              >
                <option value="">Choose a category</option>
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
              <FieldError id="category-error" message={errors.category} />
            </div>
          </div>
        </section>

        <section className="form-section" aria-labelledby="split-heading">
          <fieldset className="split-fieldset">
            <legend id="split-heading">How should this be split?</legend>
            <div className="split-type-options">
              {([
                ["equal", "Equally"],
                ["exact", "Exact amounts"],
                ["percent", "Percentages"],
              ] as const).map(([value, label]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="split-type"
                    checked={draft.splitType === value}
                    onChange={() => updateDraft("splitType", value)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          {draft.splitType === "equal" && (
            <fieldset
              className="member-controls"
              aria-invalid={errors.equalSplit !== undefined}
              aria-describedby={describedBy(
                errors.equalSplit,
                "equal-split-error",
              )}
            >
              <legend>Select members</legend>
              <div className="member-checkboxes">
                {members.map((member) => (
                  <label key={member.id}>
                    <input
                      type="checkbox"
                      checked={draft.selectedMemberIds.includes(member.id)}
                      onChange={(event) => toggleEqualMember(member.id, event.target.checked)}
                    />
                    {member.name}
                  </label>
                ))}
              </div>
              <FieldError id="equal-split-error" message={errors.equalSplit} />
            </fieldset>
          )}

          {draft.splitType === "exact" && (
            <fieldset
              className="member-controls"
              aria-invalid={errors.exactTotal !== undefined}
              aria-describedby={describedBy(
                errors.exactTotal,
                "exact-total-error",
              )}
            >
              <legend>Exact amount per member</legend>
              <div className="share-grid">
                {members.map((member) => {
                  const error = errors.exactShares?.[member.id];
                  const errorId = `exact-${member.id}-error`;
                  return (
                    <div className="form-field" key={member.id}>
                      <label htmlFor={`exact-${member.id}`}>{member.name} share in ₹</label>
                      <input
                        id={`exact-${member.id}`}
                        inputMode="decimal"
                        value={draft.exactShares[member.id] ?? ""}
                        onChange={(event) => updateShare("exactShares", member.id, event.target.value)}
                        aria-invalid={error !== undefined}
                        aria-describedby={describedBy(error, errorId)}
                      />
                      <FieldError id={errorId} message={error} />
                    </div>
                  );
                })}
              </div>
              <FieldError id="exact-total-error" message={errors.exactTotal} />
            </fieldset>
          )}

          {draft.splitType === "percent" && (
            <fieldset
              className="member-controls"
              aria-invalid={errors.percentTotal !== undefined}
              aria-describedby={describedBy(
                errors.percentTotal,
                "percent-total-error",
              )}
            >
              <legend>Percentage per member</legend>
              <div className="share-grid">
                {members.map((member) => {
                  const error = errors.percentShares?.[member.id];
                  const errorId = `percent-${member.id}-error`;
                  return (
                    <div className="form-field" key={member.id}>
                      <label htmlFor={`percent-${member.id}`}>{member.name} percentage</label>
                      <input
                        id={`percent-${member.id}`}
                        inputMode="decimal"
                        value={draft.percentShares[member.id] ?? ""}
                        onChange={(event) => updateShare("percentShares", member.id, event.target.value)}
                        aria-invalid={error !== undefined}
                        aria-describedby={describedBy(error, errorId)}
                      />
                      <FieldError id={errorId} message={error} />
                    </div>
                  );
                })}
              </div>
              <FieldError id="percent-total-error" message={errors.percentTotal} />
            </fieldset>
          )}
        </section>

        <div className="form-actions">
          <button
            type="button"
            className="button button--secondary"
            onClick={() => {
              void navigate("/");
            }}
          >
            Cancel
          </button>
          <button type="submit" className="button button--primary">Save expense</button>
        </div>
      </form>
    </main>
  );
}
