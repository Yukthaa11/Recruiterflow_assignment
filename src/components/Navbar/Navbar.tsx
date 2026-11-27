import { Link, NavLink } from "react-router-dom";

function navigationClassName({ isActive }: { isActive: boolean }): string {
  return isActive ? "nav-link nav-link--active" : "nav-link";
}

export function Navbar() {
  return (
    <header className="site-header">
      <nav className="navbar" aria-label="Primary navigation">
        <Link className="brand" to="/" aria-label="Trip Splitter home">
          <span className="brand__mark" aria-hidden="true">₹</span>
          <span>Trip Splitter</span>
        </Link>
        <div className="nav-links">
          <NavLink to="/" end className={navigationClassName}>
            Expenses
          </NavLink>
          <NavLink to="/expenses/new" className={navigationClassName}>
            Add expense
          </NavLink>
        </div>
      </nav>
    </header>
  );
}
