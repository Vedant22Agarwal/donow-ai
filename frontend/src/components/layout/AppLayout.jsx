import { useState } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";

import {
  LayoutDashboard,
  Target,
  FileText,
  CalendarDays,
  Timer,
  MessageCircle,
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
  { name: "Documents", path: "/documents", icon: FileText },
  { name: "Planner", path: "/planner", icon: CalendarDays },
  { name: "Focus", path: "/focus", icon: Timer },
  { name: "Assistant", path: "/assistant", icon: MessageCircle },
];

function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);

  const navigate = useNavigate();
  const location = useLocation();

  const { logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const isDark = theme === "dark";
  const isAssistant = location.pathname === "/assistant";

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors duration-200 ${
      isActive
        ? "bg-violet-500/15 text-violet-500"
        : "text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
    }`;

  const logoutButtonClass =
    "mt-2 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-red-400 transition-colors duration-200 hover:bg-red-500/10";

  const themeButton = (
    <button
      type="button"
      onClick={toggleTheme}
      className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm font-medium text-[var(--text-primary)] transition-all duration-200 hover:border-violet-500/40"
      aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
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
    <div className="min-h-dvh bg-[var(--background)] text-[var(--text-primary)] transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside
        aria-hidden={!desktopSidebarOpen}
        className={`fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-[var(--border)] bg-[var(--surface)] transform-gpu will-change-transform transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex ${
          desktopSidebarOpen
            ? "translate-x-0"
            : "-translate-x-full pointer-events-none"
        }`}
      >
        {/* Logo */}
        <div className="flex h-20 shrink-0 items-center gap-3 px-7">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600">
            <Zap size={22} fill="white" />
          </div>

          <span className="text-xl font-bold tracking-tight">
            DoNow <span className="text-violet-500">AI</span>
          </span>
        </div>

        {/* Navigation */}
        <div className="px-4 pt-8">
          <p className="mb-4 px-4 text-xs font-semibold uppercase tracking-widest text-[var(--text-muted)]">
            Workspace
          </p>

          <nav className="space-y-2">
            {navigation.map(({ name, path, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                end={path === "/"}
                tabIndex={desktopSidebarOpen ? 0 : -1}
                className={navLinkClass}
              >
                <Icon size={19} />
                {name}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="mt-auto space-y-2 p-4">
          {themeButton}

          <NavLink
            to="/settings"
            tabIndex={desktopSidebarOpen ? 0 : -1}
            className={navLinkClass}
          >
            <Settings size={19} />
            Settings
          </NavLink>

          <button onClick={handleLogout} className={logoutButtonClass}>
            <LogOut size={19} />
            Logout
          </button>

          {/* Motivation Card */}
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
            type="button"
            onClick={toggleTheme}
            className="rounded-lg border border-[var(--border)] p-2 text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)]"
            aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
          >
            {isDark ? <Sun size={19} /> : <Moon size={19} />}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-lg p-2 text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)]"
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
          className="fixed inset-0 z-50 bg-black/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <nav
            className="absolute right-0 top-16 w-72 max-w-[85vw] space-y-2 border-b border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            {navigation.map(({ name, path, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                end={path === "/"}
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
      <main
        className={`transition-[margin-left] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isAssistant
            ? "h-[calc(100dvh-4rem)] overflow-hidden lg:h-dvh"
            : "min-h-screen pb-20 lg:pb-0"
        } ${desktopSidebarOpen ? "lg:ml-64" : "lg:ml-0"}`}
      >
        {/* Desktop Toolbar */}
        <div className="hidden h-12 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 lg:flex">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDesktopSidebarOpen((previous) => !previous)}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors duration-200 hover:bg-[var(--surface-secondary)] hover:text-violet-500"
              aria-label={
                desktopSidebarOpen ? "Collapse sidebar" : "Expand sidebar"
              }
              title={desktopSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            >
              <Menu
                size={21}
                className={`transition-transform duration-300 ${
                  desktopSidebarOpen ? "rotate-0" : "rotate-180"
                }`}
              />
            </button>

            <span className="text-sm font-medium text-[var(--text-secondary)]">
              {isAssistant ? "DoNow Assistant" : "DoNow AI"}
            </span>
          </div>

          {/* Theme Toggle When Sidebar Is Hidden */}
          <div
            className={`transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              desktopSidebarOpen
                ? "pointer-events-none translate-x-3 opacity-0"
                : "translate-x-0 opacity-100"
            }`}
          >
            {!desktopSidebarOpen && (
              <button
                type="button"
                onClick={toggleTheme}
                className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] transition-all duration-200 hover:border-violet-500/40 hover:text-violet-500"
                aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
                title={`Switch to ${isDark ? "light" : "dark"} mode`}
              >
                {isDark ? (
                  <Sun size={17} className="text-amber-400" />
                ) : (
                  <Moon size={17} className="text-violet-500" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Page Content */}
        <div
          className={
            isAssistant
              ? "h-full lg:h-[calc(100%-3rem)]"
              : "mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10"
          }
        >
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Navigation - Hidden on Assistant */}
      {!isAssistant && (
        <nav className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-6 border-t border-[var(--border)] bg-[var(--surface)]/95 px-1 py-2 backdrop-blur lg:hidden">
          {navigation.map(({ name, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-medium transition-colors ${
                  isActive ? "text-violet-500" : "text-[var(--text-muted)]"
                }`
              }
            >
              <Icon size={20} />
              <span>{name}</span>
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}

export default AppLayout;
