
import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";

import {
  LayoutDashboard,
  Target,
  CalendarDays,
  Timer,
  Settings,
  Zap,
  Menu,
  X,
  LogOut,
  Sun,
  Moon,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";

const navigation = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard },
  { name: "My Goals", path: "/goals", icon: Target },
  { name: "Planner", path: "/planner", icon: CalendarDays },
  { name: "Focus", path: "/focus", icon: Timer },
];

function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navigate = useNavigate();
  const { logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const isDark = theme === "dark";

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${
      isActive
        ? "bg-violet-500/15 text-violet-500"
        : "text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
    }`;

  const logoutButtonClass =
    "mt-2 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-red-400 transition hover:bg-red-500/10";

  const themeButton = (
    <button
      onClick={toggleTheme}
      className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm font-medium text-[var(--text-primary)] transition hover:border-violet-500/40"
      aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
      title={`Switch to ${isDark ? "light" : "dark"} mode`}
    >
      <span className="flex items-center gap-3">
        {isDark ? (
          <Sun size={19} className="text-amber-400" />
        ) : (
          <Moon size={19} className="text-violet-500" />
        )}
        {isDark ? "Light mode" : "Dark mode"}
      </span>

      <span className="text-xs text-[var(--text-muted)]">
        {isDark ? "Off" : "On"}
      </span>
    </button>
  );

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] transition-colors">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-[var(--border)] bg-[var(--surface)] lg:flex">
        <div className="flex h-20 items-center gap-3 px-7">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600">
            <Zap size={22} fill="white" />
          </div>

          <span className="text-xl font-bold tracking-tight">
            DoNow <span className="text-violet-500">AI</span>
          </span>
        </div>

        <div className="px-4 pt-8">
          <p className="mb-4 px-4 text-xs font-semibold uppercase tracking-widest text-[var(--text-muted)]">
            Workspace
          </p>

          <nav className="space-y-2">
            {navigation.map(({ name, path, icon: Icon }) => (
              <NavLink key={path} to={path} className={navLinkClass}>
                <Icon size={19} />
                {name}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="mt-auto space-y-2 p-4">
          {themeButton}

          <NavLink to="/settings" className={navLinkClass}>
            <Settings size={19} />
            Settings
          </NavLink>

          <button onClick={handleLogout} className={logoutButtonClass}>
            <LogOut size={19} />
            Logout
          </button>

          <div className="mt-5 rounded-2xl border border-violet-500/20 bg-violet-500/10 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-violet-500">
              <Zap size={16} />
              Stay consistent
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              Small actions every day create extraordinary results.
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/95 px-4 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600">
            <Zap size={19} fill="white" />
          </div>

          <span className="text-lg font-bold">
            DoNow <span className="text-violet-500">AI</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="rounded-lg border border-[var(--border)] p-2 text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]"
            aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
          >
            {isDark ? <Sun size={19} /> : <Moon size={19} />}
          </button>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]"
            aria-label="Toggle navigation"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <nav
            className="absolute right-0 top-16 w-72 max-w-[85vw] space-y-2 border-b border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {navigation.map(({ name, path, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                onClick={() => setMobileMenuOpen(false)}
                className={navLinkClass}
              >
                <Icon size={19} />
                {name}
              </NavLink>
            ))}

            <NavLink
              to="/settings"
              onClick={() => setMobileMenuOpen(false)}
              className={navLinkClass}
            >
              <Settings size={19} />
              Settings
            </NavLink>

            <button onClick={handleLogout} className={logoutButtonClass}>
              <LogOut size={19} />
              Logout
            </button>
          </nav>
        </div>
      )}

      {/* Main Content */}
      <main className="min-h-screen bg-[var(--background)] pb-20 lg:ml-64 lg:pb-0">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-4 border-t border-[var(--border)] bg-[var(--surface)]/95 px-2 py-2 backdrop-blur lg:hidden">
        {navigation.map(({ name, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-medium ${
                isActive
                  ? "text-violet-500"
                  : "text-[var(--text-muted)]"
              }`
            }
          >
            <Icon size={20} />
            {name}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default AppLayout;
