import { calculateSplitShares } from "./splits";
import type { Expense, Member } from "./types";

const MAX_SAFE_INTEGER = BigInt(Number.MAX_SAFE_INTEGER);
const MIN_SAFE_INTEGER = BigInt(Number.MIN_SAFE_INTEGER);

export function calculateBalances(
  members: Member[],
  expenses: Expense[],
): Record<string, number> {
  const balances = new Map<string, bigint>();

  for (const member of members) {
    if (balances.has(member.id)) {
      throw new Error(`Duplicate member ID: ${member.id}`);
    }

    balances.set(member.id, 0n);
  }

  for (const expense of expenses) {
    const payerBalance = balances.get(expense.paidBy);

    if (payerBalance === undefined) {
      throw new Error(`Unknown payer ID: ${expense.paidBy}`);
    }

    if (!Number.isSafeInteger(expense.amount) || expense.amount < 0) {
      throw new RangeError(
        `Expense ${expense.id} amount must be a non-negative safe integer in paise`,
      );
    }

    balances.set(
      expense.paidBy,
      payerBalance + BigInt(expense.amount),
    );

    const calculatedShares = calculateSplitShares(
      expense.amount,
      expense.split,
    );

    for (const [memberId, share] of Object.entries(calculatedShares)) {
      const participantBalance = balances.get(memberId);

      if (participantBalance === undefined) {
        throw new Error(`Unknown split participant ID: ${memberId}`);
      }

      balances.set(memberId, participantBalance - BigInt(share));
    }
  }

  const resultEntries: [string, number][] = [];
  let totalBalance = 0n;

  for (const [memberId, balance] of balances) {
    if (balance < MIN_SAFE_INTEGER || balance > MAX_SAFE_INTEGER) {
      throw new RangeError(`Balance for ${memberId} exceeds the safe integer range`);
    }

    resultEntries.push([memberId, Number(balance)]);
    totalBalance += balance;
  }

  if (totalBalance !== 0n) {
    throw new Error("Balances must total exactly zero");
  }

  return Object.fromEntries(resultEntries);
}
