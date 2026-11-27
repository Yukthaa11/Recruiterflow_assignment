import { formatPaise, parseRupeesToPaise } from "./money";
import { calculateSplitShares } from "./splits";
import { CATEGORIES, type Category, type Expense, type Member } from "./types";

export type ExpenseSplitType = "equal" | "exact" | "percent";

export interface ExpenseFormDraft {
  description: string;
  amount: string;
  paidBy: string;
  date: string;
  category: Category | "";
  splitType: ExpenseSplitType;
  selectedMemberIds: string[];
  exactShares: Record<string, string>;
  percentShares: Record<string, string>;
}

export interface ExpenseFormErrors {
  description?: string;
  amount?: string;
  paidBy?: string;
  date?: string;
  category?: string;
  equalSplit?: string;
  exactShares?: Record<string, string>;
  exactTotal?: string;
  percentShares?: Record<string, string>;
  percentTotal?: string;
}

export type ValidatedExpenseData = Omit<Expense, "id">;

export type ExpenseValidationResult =
  | { ok: true; expenseData: ValidatedExpenseData }
  | { ok: false; errors: ExpenseFormErrors };

export interface ExpenseValidationContext {
  members: Member[];
  today: string;
}

interface PercentageParseSuccess {
  ok: true;
  basisPoints: number;
  percentage: number;
}

interface PercentageParseFailure {
  ok: false;
  error: string;
}

type PercentageParseResult = PercentageParseSuccess | PercentageParseFailure;

const MAX_AMOUNT_PAISE = 100_000_000;
const PERCENTAGE_PATTERN = /^(\d+)(?:\.(\d{1,2}))?$/;

export function getLocalDateString(date = new Date()): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createEmptyExpenseDraft(members: Member[]): ExpenseFormDraft {
  return {
    description: "",
    amount: "",
    paidBy: "",
    date: "",
    category: "",
    splitType: "equal",
    selectedMemberIds: [],
    exactShares: Object.fromEntries(
      members.map((member) => [member.id, ""]),
    ),
    percentShares: Object.fromEntries(
      members.map((member) => [member.id, ""]),
    ),
  };
}

function parsePercentage(value: string): PercentageParseResult {
  const normalizedValue = value.trim();

  if (normalizedValue === "") {
    return { ok: true, basisPoints: 0, percentage: 0 };
  }

  if (normalizedValue.startsWith("-")) {
    return { ok: false, error: "Percentage must be between 0 and 100." };
  }

  const match = PERCENTAGE_PATTERN.exec(normalizedValue);

  if (match === null) {
    return {
      ok: false,
      error: "Enter a percentage with up to 2 decimal places.",
    };
  }

  const whole = match[1];
  const fractional = match[2] ?? "";
  const basisPoints = Number(BigInt(`${whole}${fractional.padEnd(2, "0")}`));

  if (basisPoints > 10_000) {
    return { ok: false, error: "Percentage must be between 0 and 100." };
  }

  return { ok: true, basisPoints, percentage: basisPoints / 100 };
}

function formatBasisPoints(basisPoints: number): string {
  const whole = Math.floor(basisPoints / 100);
  const fractional = basisPoints % 100;
  return fractional === 0
    ? String(whole)
    : `${whole}.${String(fractional).padStart(2, "0").replace(/0$/, "")}`;
}

function formatPaiseDifference(difference: bigint): string {
  if (difference <= BigInt(Number.MAX_SAFE_INTEGER)) {
    return formatPaise(Number(difference));
  }

  return "Amount";
}

export function validateExpenseForm(
  draft: ExpenseFormDraft,
  context: ExpenseValidationContext,
): ExpenseValidationResult {
  const errors: ExpenseFormErrors = {};
  let hasErrors = false;
  const description = draft.description.trim();

  if (description === "") {
    errors.description = "Description is required.";
    hasErrors = true;
  } else if (description.length > 60) {
    errors.description = "Description must be 60 characters or fewer.";
    hasErrors = true;
  }

  const parsedAmount = parseRupeesToPaise(draft.amount);
  let amountPaise: number | null = null;

  if (!parsedAmount.ok) {
    if (parsedAmount.error === "required") {
      errors.amount = "Amount is required.";
    } else if (draft.amount.trim().startsWith("-")) {
      errors.amount = "Amount must be more than ₹0";
    } else {
      errors.amount = "Enter a valid amount with up to 2 decimal places.";
    }
    hasErrors = true;
  } else if (parsedAmount.paise <= 0) {
    errors.amount = "Amount must be more than ₹0";
    hasErrors = true;
  } else if (parsedAmount.paise > MAX_AMOUNT_PAISE) {
    errors.amount = "Amount must be at most ₹10,00,000.00.";
    hasErrors = true;
  } else {
    amountPaise = parsedAmount.paise;
  }

  const knownMemberIds = new Set(context.members.map((member) => member.id));

  if (draft.paidBy === "") {
    errors.paidBy = "Paid by is required.";
    hasErrors = true;
  } else if (!knownMemberIds.has(draft.paidBy)) {
    errors.paidBy = "Choose a valid trip member.";
    hasErrors = true;
  }

  if (draft.date === "") {
    errors.date = "Date is required.";
    hasErrors = true;
  } else if (draft.date > context.today) {
    errors.date = "Date cannot be in the future.";
    hasErrors = true;
  }

  if (draft.category === "") {
    errors.category = "Category is required.";
    hasErrors = true;
  } else if (!CATEGORIES.some((category) => category === draft.category)) {
    errors.category = "Choose a valid category.";
    hasErrors = true;
  }

  let split: Expense["split"] | null = null;

  if (draft.splitType === "equal") {
    const selectedMemberIds = context.members
      .filter((member) => draft.selectedMemberIds.includes(member.id))
      .map((member) => member.id);

    if (selectedMemberIds.length === 0) {
      errors.equalSplit = "Select at least one member.";
      hasErrors = true;
    } else {
      split = { type: "equal", memberIds: selectedMemberIds };
    }
  }

  if (draft.splitType === "exact") {
    const shareErrors: Record<string, string> = {};
    const shares: Record<string, number> = {};
    let assignedPaise = 0n;

    for (const member of context.members) {
      const rawShare = draft.exactShares[member.id] ?? "";
      const normalizedShare = rawShare.trim() === "" ? "0" : rawShare;
      const parsedShare = parseRupeesToPaise(normalizedShare);

      if (!parsedShare.ok) {
        shareErrors[member.id] = normalizedShare.trim().startsWith("-")
          ? "Share must be ₹0 or more."
          : "Enter a valid share with up to 2 decimal places.";
        hasErrors = true;
      } else {
        shares[member.id] = parsedShare.paise;
        assignedPaise += BigInt(parsedShare.paise);
      }
    }

    if (Object.keys(shareErrors).length > 0) {
      errors.exactShares = shareErrors;
    } else if (amountPaise !== null) {
      const target = BigInt(amountPaise);
      if (assignedPaise < target) {
        errors.exactTotal = `${formatPaiseDifference(target - assignedPaise)} left to assign`;
        hasErrors = true;
      } else if (assignedPaise > target) {
        errors.exactTotal = `${formatPaiseDifference(assignedPaise - target)} over-assigned`;
        hasErrors = true;
      } else {
        split = { type: "exact", shares };
      }
    }
  }

  if (draft.splitType === "percent") {
    const shareErrors: Record<string, string> = {};
    const shares: Record<string, number> = {};
    let totalBasisPoints = 0;

    for (const member of context.members) {
      const parsedPercentage = parsePercentage(
        draft.percentShares[member.id] ?? "",
      );

      if (!parsedPercentage.ok) {
        shareErrors[member.id] = parsedPercentage.error;
        hasErrors = true;
      } else {
        shares[member.id] = parsedPercentage.percentage;
        totalBasisPoints += parsedPercentage.basisPoints;
      }
    }

    if (Object.keys(shareErrors).length > 0) {
      errors.percentShares = shareErrors;
    } else if (totalBasisPoints !== 10_000) {
      errors.percentTotal = `Percentages must total 100% (currently ${formatBasisPoints(totalBasisPoints)}%).`;
      hasErrors = true;
    } else {
      split = { type: "percent", shares };
    }
  }

  if (
    hasErrors ||
    amountPaise === null ||
    split === null ||
    draft.category === ""
  ) {
    return { ok: false, errors };
  }

  try {
    calculateSplitShares(amountPaise, split);
  } catch {
    return {
      ok: false,
      errors: { ...errors, equalSplit: "Enter a valid expense split." },
    };
  }

  return {
    ok: true,
    expenseData: {
      description,
      amount: amountPaise,
      paidBy: draft.paidBy,
      date: draft.date,
      category: draft.category,
      split,
    },
  };
}
