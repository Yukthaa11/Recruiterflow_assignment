import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <main className="page-shell not-found-page">
      <p className="eyebrow">404</p>
      <h1>Page not found</h1>
      <p>The page you requested does not exist or may have moved.</p>
      <Link className="button button--primary" to="/">
        Back to Expenses
      </Link>
    </main>
  );
}
