import { describe, expect, it } from "vitest";

import { formatDisplayDate } from "./date";

describe("formatDisplayDate", () => {
  it("formats a date-only value without timezone conversion", () => {
    expect(formatDisplayDate("2026-03-15")).toBe("15 Mar 2026");
  });

  it("returns malformed values unchanged", () => {
    expect(formatDisplayDate("not-a-date")).toBe("not-a-date");
  });
});
