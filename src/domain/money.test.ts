import { describe, expect, it } from "vitest";

import { formatPaise, parseRupeesToPaise } from "./money";

describe("parseRupeesToPaise", () => {
  it.each([
    ["0", 0],
    ["1", 100],
    ["1.5", 150],
    ["1.50", 150],
    ["1250.50", 125050],
    ["1000000", 100000000],
  ])("parses %s rupees as %i paise", (input, expectedPaise) => {
    expect(parseRupeesToPaise(input)).toEqual({
      ok: true,
      paise: expectedPaise,
    });
  });

  it("distinguishes valid zero from missing input", () => {
    expect(parseRupeesToPaise("0")).toEqual({ ok: true, paise: 0 });
    expect(parseRupeesToPaise("")).toEqual({
      ok: false,
      error: "required",
    });
  });

  it.each([".", "abc", "12abc", "1.2.3", "1.234", "-1"])(
    "rejects malformed input %s",
    (input) => {
      expect(parseRupeesToPaise(input)).toEqual({
        ok: false,
        error: "invalid_format",
      });
    },
  );

  it("rejects an amount that cannot be represented as safe integer paise", () => {
    expect(parseRupeesToPaise("90071992547410")).toEqual({
      ok: false,
      error: "out_of_range",
    });
  });
});

describe("formatPaise", () => {
  it.each([
    [0, "₹0.00"],
    [100, "₹1.00"],
    [125050, "₹1,250.50"],
    [10000000, "₹1,00,000.00"],
    [-125050, "-₹1,250.50"],
  ])("formats %i paise as %s", (paise, expectedCurrency) => {
    expect(formatPaise(paise)).toBe(expectedCurrency);
  });

  it.each([1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects non-integer paise value %s",
    (paise) => {
      expect(() => formatPaise(paise)).toThrow(
        new RangeError("Paise must be a safe integer"),
      );
    },
  );

  it("rejects integers outside JavaScript's safe range", () => {
    expect(() => formatPaise(Number.MAX_SAFE_INTEGER + 1)).toThrow(
      new RangeError("Paise must be a safe integer"),
    );
  });
});
