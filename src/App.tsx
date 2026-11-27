import { Route, Routes } from "react-router-dom";

import { Navbar } from "./components/Navbar/Navbar";
import { AddExpensePage } from "./pages/AddExpensePage";
import { ExpensesPage } from "./pages/ExpensesPage";
import { NotFoundPage } from "./pages/NotFoundPage";

export function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<ExpensesPage />} />
        <Route path="/expenses/new" element={<AddExpensePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
