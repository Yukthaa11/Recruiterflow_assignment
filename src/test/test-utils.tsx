import { render, type RenderOptions } from "@testing-library/react";
import type { PropsWithChildren, ReactElement } from "react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";

import { createAppStore, type AppStore } from "../app/store";

interface TestRenderOptions extends Omit<RenderOptions, "wrapper"> {
  route?: string;
  store?: AppStore;
}

export function renderWithProviders(
  ui: ReactElement,
  {
    route = "/",
    store = createAppStore({ storage: null }),
    ...renderOptions
  }: TestRenderOptions = {},
) {
  function Wrapper({ children }: PropsWithChildren) {
    return (
      <Provider store={store}>
        <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
      </Provider>
    );
  }

  return { store, ...render(ui, { wrapper: Wrapper, ...renderOptions }) };
}
