# Trip Splitter

Trip Splitter is a two-page React application for tracking shared trip expenses. It shows each member's balance, supports category filtering and deletion, and provides a validated form for adding equal, exact-amount, or percentage-based splits. Expenses are persisted in browser storage, while invalid or missing saved data safely falls back to the bundled Goa trip sample.

## Run locally

```bash
npm install
npm run dev
```

The development server prints its local URL in the terminal. The project also provides these verification commands:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

## What is implemented

- Expenses dashboard with five member balances, newest-first expenses, category filtering, filtered totals, delete confirmation, and useful empty states
- Add Expense form with description, amount, payer, date, category, and Equal, Exact, and Percentage split modes
- Complete form validation, including exact under/over-assignment feedback and basis-point percentage validation
- Redux Toolkit state with typed hooks and selectors; balance calculations remain in plain TypeScript domain functions
- `localStorage` persistence with runtime validation and safe sample-data fallback
- Integer-paise money calculations, Indian currency formatting, and deterministic remainder allocation
- Responsive layouts down to 360px, keyboard-visible focus, semantic labels and groups, connected validation errors, and status feedback
- 147 automated tests covering domain rules, persistence, Redux, pages, routing, validation, and accessibility behavior

## Three implementation decisions

### Integer paise for money

Money is parsed directly from the user's string and stored as integer paise. The application never uses floating-point rupee multiplication as its source of truth. BigInt is used where intermediate arithmetic or accumulation could exceed safe integer precision, and public values are converted back to numbers only after safety checks.

### Deterministic remainder allocation

An equal split uses quotient and remainder. For ₹100 split across three members, the base share is 3,333 paise and the first member in the supplied order receives the remaining paisa: ₹33.34, ₹33.33, and ₹33.33. Percentage splits use the same explicit member-order rule after basis-point calculation, so no paisa is lost or invented.

### Redux with isolated persistence

Redux is the application source of truth. Reducers remain pure, and React components dispatch actions rather than accessing storage. A small storage boundary validates untrusted JSON, while a centralized store subscription persists only when the expenses array changes. Storage failures do not roll back valid Redux updates.

## If I had another day

I would add browser-level end-to-end tests for reload persistence and complete keyboard flows, explore a card-style small-screen alternative to the horizontally scrollable expense table, and refine focus movement after successful deletion.

## Known limitations / unfinished

All required assignment functionality is implemented. The application is intentionally browser-only, uses one fixed trip and five fixed members, and does not provide settlement recommendations or backend synchronization.

