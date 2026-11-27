export type MoneyParseError = "required" | "invalid_format" | "out_of_range";

export type MoneyParseResult =
  | { ok: true; paise: number }
  | { ok: false; error: MoneyParseError };

const RUPEE_INPUT_PATTERN = /^(\d+)(?:\.(\d{1,2}))?$/;
const MAX_SAFE_PAISE = BigInt(Number.MAX_SAFE_INTEGER);

/**
 * Parses an unsigned user-entered rupee amount without floating-point
 * arithmetic. Surrounding whitespace is ignored; signs and grouping commas
 * are not accepted.
 */
export function parseRupeesToPaise(value: string): MoneyParseResult {
  const normalizedValue = value.trim();

  if (normalizedValue.length === 0) {
    return { ok: false, error: "required" };
  }

  const match = RUPEE_INPUT_PATTERN.exec(normalizedValue);

  if (match === null) {
    return { ok: false, error: "invalid_format" };
  }

  const wholeRupees = match[1];
  const fractionalRupees = match[2] ?? "";
  const paiseDigits = `${wholeRupees}${fractionalRupees.padEnd(2, "0")}`;
  const paise = BigInt(paiseDigits);

  if (paise > MAX_SAFE_PAISE) {
    return { ok: false, error: "out_of_range" };
  }

  return { ok: true, paise: Number(paise) };
}

function addIndianDigitGrouping(digits: string): string {
  if (digits.length <= 3) {
    return digits;
  }

  const finalThreeDigits = digits.slice(-3);
  const leadingDigits = digits.slice(0, -3);
  const groupedLeadingDigits = leadingDigits.replace(
    /\B(?=(\d{2})+(?!\d))/g,
    ",",
  );

  return `${groupedLeadingDigits},${finalThreeDigits}`;
}

/**
 * Formats signed integer paise with Indian grouping. Invalid paise values are
 * programmer errors, so non-safe integers are rejected instead of coerced.
 */
export function formatPaise(paise: number): string {
  if (!Number.isSafeInteger(paise)) {
    throw new RangeError("Paise must be a safe integer");
  }

  const absolutePaise = Math.abs(paise);
  const wholeRupees = Math.floor(absolutePaise / 100);
  const fractionalPaise = absolutePaise % 100;
  const sign = paise < 0 ? "-" : "";

  return `${sign}₹${addIndianDigitGrouping(String(wholeRupees))}.${String(
    fractionalPaise,
  ).padStart(2, "0")}`;
}
