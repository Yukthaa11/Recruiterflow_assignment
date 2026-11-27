import type {
  EqualSplit,
  ExactSplit,
  ExpenseSplit,
  PercentSplit,
} from "./types";

const TOTAL_BASIS_POINTS = 10_000;
const PERCENTAGE_PATTERN = /^(\d+)(?:\.(\d{1,2}))?$/;

function assertValidAmount(amountPaise: number): void {
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 0) {
    throw new RangeError("Amount must be a non-negative safe integer in paise");
  }
}

function assertUniqueMembers(memberIds: string[]): void {
  if (new Set(memberIds).size !== memberIds.length) {
    throw new Error("A split cannot contain duplicate members");
  }
}

export function calculateEqualShares(
  amountPaise: number,
  split: EqualSplit,
): Record<string, number> {
  assertValidAmount(amountPaise);

  if (split.memberIds.length === 0) {
    throw new Error("An equal split requires at least one member");
  }

  assertUniqueMembers(split.memberIds);

  const baseShare = Math.floor(amountPaise / split.memberIds.length);
  const remainder = amountPaise % split.memberIds.length;
  const calculatedShares: Record<string, number> = {};

  split.memberIds.forEach((memberId, index) => {
    calculatedShares[memberId] = baseShare + (index < remainder ? 1 : 0);
  });

  return calculatedShares;
}

export function calculateExactShares(
  amountPaise: number,
  split: ExactSplit,
): Record<string, number> {
  assertValidAmount(amountPaise);

  const calculatedShares: Record<string, number> = {};
  let total = 0n;

  for (const [memberId, share] of Object.entries(split.shares)) {
    if (!Number.isSafeInteger(share) || share < 0) {
      throw new RangeError(
        `Exact share for ${memberId} must be a non-negative safe integer in paise`,
      );
    }

    calculatedShares[memberId] = share;
    total += BigInt(share);
  }

  if (total !== BigInt(amountPaise)) {
    throw new Error("Exact shares must total the expense amount");
  }

  return calculatedShares;
}

function percentageToBasisPoints(percentage: number, memberId: string): number {
  if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
    throw new RangeError(
      `Percentage for ${memberId} must be between 0 and 100`,
    );
  }

  const match = PERCENTAGE_PATTERN.exec(String(percentage));

  if (match === null) {
    throw new Error(
      `Percentage for ${memberId} must have no more than two decimal places`,
    );
  }

  const wholePercent = match[1];
  const fractionalPercent = match[2] ?? "";

  return Number(
    BigInt(`${wholePercent}${fractionalPercent.padEnd(2, "0")}`),
  );
}

export function calculatePercentShares(
  amountPaise: number,
  split: PercentSplit,
): Record<string, number> {
  assertValidAmount(amountPaise);

  // Object.entries preserves the property enumeration order used by the
  // assignment's Record-based percentage data and therefore defines which
  // members receive remainder paise first.
  const entries = Object.entries(split.shares).map(([memberId, percentage]) => ({
    memberId,
    basisPoints: percentageToBasisPoints(percentage, memberId),
  }));
  const totalBasisPoints = entries.reduce(
    (total, entry) => total + entry.basisPoints,
    0,
  );

  if (totalBasisPoints !== TOTAL_BASIS_POINTS) {
    throw new Error("Percentage shares must total exactly 100%");
  }

  const calculatedShares: Record<string, number> = {};
  const amount = BigInt(amountPaise);
  const basisPointDivisor = BigInt(TOTAL_BASIS_POINTS);
  let allocatedPaise = 0n;

  for (const { memberId, basisPoints } of entries) {
    const share = (amount * BigInt(basisPoints)) / basisPointDivisor;
    calculatedShares[memberId] = Number(share);
    allocatedPaise += share;
  }

  let remainder = amount - allocatedPaise;
  let remainderIndex = 0;

  while (remainder > 0n) {
    const entry = entries[remainderIndex];

    if (entry === undefined) {
      throw new Error("Unable to allocate percentage remainder");
    }

    calculatedShares[entry.memberId] += 1;
    remainder -= 1n;
    remainderIndex += 1;
  }

  return calculatedShares;
}

export function calculateSplitShares(
  amountPaise: number,
  split: ExpenseSplit,
): Record<string, number> {
  switch (split.type) {
    case "equal":
      return calculateEqualShares(amountPaise, split);
    case "exact":
      return calculateExactShares(amountPaise, split);
    case "percent":
      return calculatePercentShares(amountPaise, split);
  }
}
