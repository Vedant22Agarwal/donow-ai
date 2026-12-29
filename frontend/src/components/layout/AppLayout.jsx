import { useState } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";

import {
  LayoutDashboard,
  Target,
  FileText,
  CalendarDays,
  Timer,
  MessageCircle,
  Mic,
  Settings,
  Zap,
  Menu,
  X,
  LogOut,
  Sun,
  Moon,
  Clapperboard,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";

const navigation = [
  { name: "Dashboard", short: "Home", path: "/", icon: LayoutDashboard },
  { name: "My Goals", short: "Goals", path: "/goals", icon: Target },
  { name: "Documents", short: "Docs", path: "/documents", icon: FileText },
  { name: "Planner", short: "Plan", path: "/planner", icon: CalendarDays },
  { name: "Focus", short: "Focus", path: "/focus", icon: Timer },
  { name: "Assistant", short: "Chat", path: "/assistant", icon: MessageCircle },
  { name: "Voice", short: "Voice", path: "/voice-test", icon: Mic },
  { name: "Content Studio", short: "Studio", path: "/content-studio", icon: Clapperboard},
];

function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);

  const navigate = useNavigate();
  const location = useLocation();

  const { logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const isDark = theme === "dark";
  const themeLabel = `Switch to ${isDark ? "light" : "dark"} mode`;

  const isAssistant = location.pathname === "/assistant";
  const isVoiceAgent = location.pathname === "/voice-test";

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const closeMobileMenu = () => setMobileMenuOpen(false);

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 ${
      isActive
        ? "bg-violet-500/15 text-violet-500"
        : "text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
    }`;

  const logoutButtonClass =
    "flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-red-500 transition-colors duration-200 hover:bg-red-500/10";

  const themeButton = (
    <button
      type="button"
      onClick={toggleTheme}
      className="flex w-full items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm font-medium text-[var(--text-primary)] transition-colors duration-200 hover:border-violet-500/40"
    >
      {isDark ? (
        <Sun size={19} className="text-amber-400" />
      ) : (
        <Moon size={19} className="text-violet-500" />
      )}
      {themeLabel}
    </button>
  );

  const logo = (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white">
      <Zap size={20} fill="currentColor" />
    </div>
  );

  return (
    <div className="min-h-dvh bg-[var(--background)] text-[var(--text-primary)] transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden w-64 flex-col overflow-y-auto border-r border-[var(--border)] bg-[var(--surface)] transition-[transform,visibility] duration-300 ease-out lg:flex ${
          desktopSidebarOpen
            ? "visible translate-x-0"
            : "invisible -translate-x-full"
        }`}
      >
        <div className="flex h-20 shrink-0 items-center gap-3 px-7">
          {logo}
          <span className="text-xl font-bold tracking-tight">
            DoNow <span className="text-violet-500">AI</span>
          </span>
        </div>

        <div className="shrink-0 px-4 pt-4">
          <p className="mb-3 px-4 text-xs font-semibold text-[var(--text-muted)]">
            Workspace
          </p>

          <nav className="space-y-1">
            {navigation.map(({ name, path, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                end={path === "/"}
                className={navLinkClass}
              >
                <Icon size={19} />
                {name}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="mt-auto shrink-0 space-y-2 p-4">
          {themeButton}

          <NavLink to="/settings" className={navLinkClass}>
            <Settings size={19} />
            Settings
          </NavLink>

          <button
            type="button"
            onClick={handleLogout}
            className={logoutButtonClass}
          >
            <LogOut size={19} />
            Logout
          </button>

          <div className="rounded-2xl border border-violet-500/20 bg-violet-500/10 p-4">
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
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 lg:hidden">
        <div className="flex items-center gap-2">
          {logo}
          <span className="text-lg font-bold">
            DoNow <span className="text-violet-500">AI</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-lg border border-[var(--border)] p-2 text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)]"
            aria-label={themeLabel}
          >
            {isDark ? <Sun size={19} /> : <Moon size={19} />}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((previous) => !previous)}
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
          className="fixed inset-x-0 bottom-0 top-16 z-50 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={closeMobileMenu}
        >
          <nav
            className="absolute right-0 top-0 max-h-full w-72 max-w-[85vw] space-y-1 overflow-y-auto rounded-bl-2xl border-b border-l border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            {navigation.map(({ name, path, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                end={path === "/"}
                onClick={closeMobileMenu}
                className={navLinkClass}
              >
                <Icon size={19} />
                {name}
              </NavLink>
            ))}

            <NavLink
              to="/settings"
              onClick={closeMobileMenu}
              className={navLinkClass}
            >
              <Settings size={19} />
              Settings
            </NavLink>

            {themeButton}

            <button
              type="button"
              onClick={handleLogout}
              className={logoutButtonClass}
            >
              <LogOut size={19} />
              Logout
            </button>
          </nav>
        </div>
      )}

      {/* Main Content */}
      <main
        className={`flex flex-col transition-[margin-left] duration-300 ease-out ${
          isAssistant
            ? "h-[calc(100dvh-4rem)] overflow-hidden lg:h-dvh"
            : "min-h-[calc(100dvh-4rem)] pb-[calc(5rem+env(safe-area-inset-bottom))] lg:min-h-dvh lg:pb-0"
        } ${desktopSidebarOpen ? "lg:ml-64" : "lg:ml-0"}`}
      >
        {/* Desktop Toolbar */}
        <div className="hidden h-12 shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 lg:flex">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDesktopSidebarOpen((previous) => !previous)}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-secondary)] hover:text-violet-500"
              aria-label={
                desktopSidebarOpen ? "Collapse sidebar" : "Expand sidebar"
              }
              aria-expanded={desktopSidebarOpen}
            >
              <Menu size={21} />
            </button>

            <span className="text-sm font-medium text-[var(--text-secondary)]">
              {isAssistant
                ? "DoNow Assistant"
                : isVoiceAgent
                  ? "Voice Companion"
                  : "DoNow AI"}
            </span>
          </div>

          {!desktopSidebarOpen && (
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] transition-colors hover:border-violet-500/40"
              aria-label={themeLabel}
            >
              {isDark ? (
                <Sun size={17} className="text-amber-400" />
              ) : (
                <Moon size={17} className="text-violet-500" />
              )}
            </button>
          )}
        </div>

        {/* Page Content */}
        <div
          className={
            isAssistant
              ? "min-h-0 w-full flex-1 overflow-hidden"
              : isVoiceAgent
                ? "w-full px-3 py-4 sm:px-5 sm:py-6 lg:px-8 lg:py-8"
                : "mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10"
          }
        >
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      {!isAssistant && (
        <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border)] bg-[var(--surface)] px-1 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden">
<div className="grid grid-cols-4 sm:grid-cols-8 gap-0.5">
            {navigation.map(({ name, short, path, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                end={path === "/"}
                aria-label={name}
                className={({ isActive }) =>
                  `flex min-w-0 flex-col items-center gap-1 rounded-xl py-2 transition-colors ${
                    isActive
                      ? "bg-violet-500/10 text-violet-500"
                      : "text-[var(--text-muted)]"
                  }`
                }
              >
                <Icon size={19} />
                <span className="text-[10px] font-medium">{short}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}

export default AppLayout;
