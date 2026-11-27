# Trip Splitter

## Project Overview

Trip Splitter is a React-based expense management application developed as part of a placement assignment. It enables users to track shared trip expenses, monitor individual member balances, and manage expense contributions through flexible splitting methods.

The application supports equal, exact-amount, and percentage-based expense splits, with input validation, category filtering, expense deletion, and persistent browser storage.

The project emphasizes correctness in financial calculations, predictable state management, data validation, accessibility, and responsive UI design.

## Tech Stack

- React
- TypeScript
- Redux Toolkit
- Vite
- CSS
- Vitest and React Testing Library
- Browser localStorage

## Getting Started

### Prerequisites

Make sure the following are installed:

- Node.js (LTS version recommended)
- npm (included with Node.js)
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Yukthaa11/Recruiterflow_assignment.git
```

### 2. Navigate to the Project Directory

```bash
cd Recruiterflow_assignment
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Start the Development Server

```bash
npm run dev
```

### 5. Open the Application

Once the development server starts, Vite displays a local URL in the terminal, typically:

```text
http://localhost:5173/
```

Open this URL in your browser to access Trip Splitter.

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts the development server |
| `npm run build` | Creates a production build |
| `npm run lint` | Runs ESLint |
| `npm run typecheck` | Checks TypeScript types |
| `npm run test` | Runs the automated test suite |

## Key Features

- **Expenses Dashboard:** Displays five member balances and a newest-first expense list.
- **Category Filtering:** Filter expenses by category and view filtered totals.
- **Expense Management:** Add and delete expenses with confirmation.
- **Flexible Splitting:** Supports Equal, Exact Amount, and Percentage-based splits.
- **Form Validation:** Validates required fields, amounts, exact allocations, and percentage totals.
- **Persistent Storage:** Saves expenses using browser localStorage.
- **Safe Data Handling:** Validates persisted data and falls back to bundled Goa trip sample data when saved data is invalid or missing.
- **Responsive UI:** Supports screen sizes down to 360px, with accessible labels and keyboard-visible focus states.

## Engineering Decisions

### 1. Integer Paise for Financial Accuracy

Money is parsed directly from the user's input and stored as integer paise rather than relying on floating-point rupee calculations.

BigInt is used for intermediate arithmetic and accumulation where necessary, with safety checks before converting public values back to numbers.

### 2. Deterministic Remainder Allocation

Equal splits use quotient and remainder calculations.

For example, splitting ₹100 among three members produces:

- Member 1: ₹33.34
- Member 2: ₹33.33
- Member 3: ₹33.33

The first member in the supplied order receives the remaining paisa. Percentage splits follow the same deterministic member-order rule, ensuring no money is lost or created through rounding.

### 3. Redux with Isolated Persistence

Redux Toolkit serves as the application's source of truth. Reducers remain pure, and components dispatch actions rather than accessing browser storage directly.

A dedicated storage layer validates persisted JSON, while a centralized store subscription persists changes only when the expenses array changes. Storage failures do not roll back valid Redux updates.

## Testing and Quality Assurance

The project includes 147 automated tests covering:

- Domain logic and financial calculations
- Expense splitting and validation
- Redux state management
- Local storage persistence
- Dashboard and expense form behavior
- Routing and accessibility behavior

Run the verification commands:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

## Future Improvements

- Add browser-level end-to-end tests for reload persistence and complete keyboard navigation flows.
- Introduce a card-based expense layout for smaller screens.
- Improve focus management after successful expense deletion.
- Explore backend synchronization and multi-trip support.

## Scope and Limitations

All required assignment functionality has been implemented.

The application currently supports one predefined trip with five fixed members. It uses browser localStorage for persistence and does not include backend synchronization or settlement recommendations.