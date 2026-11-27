export const CATEGORIES = [
  "Food",
  "Travel",
  "Stay",
  "Activities",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface Member {
  id: string;
  name: string;
}

export interface EqualSplit {
  type: "equal";
  memberIds: string[];
}

export interface ExactSplit {
  type: "exact";
  shares: Record<string, number>;
}

export interface PercentSplit {
  type: "percent";
  shares: Record<string, number>;
}

export type ExpenseSplit = EqualSplit | ExactSplit | PercentSplit;

export interface Expense {
  id: string;
  description: string;
  amount: number;
  paidBy: string;
  date: string;
  category: Category;
  split: ExpenseSplit;
}

export interface TripData {
  members: Member[];
  expenses: Expense[];
}
