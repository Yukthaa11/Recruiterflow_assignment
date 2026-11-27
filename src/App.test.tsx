import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App } from "./App";
import { renderWithProviders } from "./test/test-utils";

describe("application routes", () => {
  it("renders the Expenses page at the root route", () => {
    renderWithProviders(<App />);

    expect(screen.getByRole("heading", { name: "Expenses" })).toBeTruthy();
  });

  it("renders the Add expense page", () => {
    renderWithProviders(<App />, { route: "/expenses/new" });

    expect(screen.getByRole("heading", { name: "Add expense" })).toBeTruthy();
  });

  it("renders the not-found page for an unknown route", () => {
    renderWithProviders(<App />, { route: "/unknown" });

    expect(screen.getByRole("heading", { name: "Page not found" })).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Back to Expenses" }).getAttribute(
        "href",
      ),
    ).toBe("/");
  });
});
