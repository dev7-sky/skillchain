import { useEffect, useState } from "react";
import { NavLink, Route, Routes } from "react-router-dom";
import HomePage from "./pages/HomePage";
import CreateJobPage from "./pages/CreateJobPage";
import ApplyJobPage from "./pages/ApplyJobPage";
import DashboardPage from "./pages/DashboardPage";
import WalletButton from "./components/WalletButton";

function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "light");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <h1>Freelancing DApp Demo</h1>
        <div className="topbar-actions">
          <button className="theme-toggle" onClick={toggleTheme} type="button">
            {theme === "dark" ? "Switch to Light" : "Switch to Dark"}
          </button>
          <WalletButton />
        </div>
      </header>

      <nav className="nav-row">
        <NavLink to="/">Home</NavLink>
        <NavLink to="/create">Create Job</NavLink>
        <NavLink to="/apply">Apply Job</NavLink>
        <NavLink to="/dashboard">Dashboard</NavLink>
      </nav>

      <main className="content">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/create" element={<CreateJobPage />} />
          <Route path="/apply" element={<ApplyJobPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
