import { Link, useLocation } from "react-router-dom";
import {
  BarChart3,
  Command,
  Keyboard,
  Maximize2,
  Minimize2,
  Settings,
  Trophy,
  User,
} from "lucide-react";
import { Logo } from "./Logo";
import { useAuthStore } from "../stores/authStore";
import { useSettingsStore } from "../stores/settingsStore";

interface NavbarProps {
  dimmed?: boolean;
  onOpenPalette: () => void;
}

export function Navbar({ dimmed = false, onOpenPalette }: NavbarProps) {
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const focusMode = useSettingsStore((s) => s.focusMode);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const navItems = [
    { to: "/", label: "Test", icon: Keyboard },
    { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
    { to: "/stats", label: "Stats", icon: BarChart3 },
    { to: "/settings", label: "Settings", icon: Settings },
  ];

  const isActive = (path: string) =>
    path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);

  return (
    <header
      className={`w-full transition-opacity duration-300 ${
        dimmed ? "opacity-20 hover:opacity-100 focus-within:opacity-100" : "opacity-100"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-4 sm:gap-6">
          <Link to="/" aria-label="KeyFlow home" className="shrink-0">
            <Logo className="h-7 w-7 sm:h-8 sm:w-8" />
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 sm:flex">
            {navItems.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors ${
                  isActive(to)
                    ? "bg-surface text-accent"
                    : "text-sub hover:bg-surface/70 hover:text-text"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenPalette}
            aria-label="Open command palette"
            title="Command palette (Ctrl+K)"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-sub transition-colors hover:border-sub-alt hover:text-text"
          >
            <Command className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Ctrl+K</span>
          </button>

          <button
            type="button"
            onClick={() => updateSettings({ focusMode: !focusMode })}
            aria-label={focusMode ? "Exit focus mode" : "Enter focus mode"}
            aria-pressed={focusMode}
            title={focusMode ? "Exit focus mode" : "Focus mode"}
            className={`rounded-lg p-2 transition-colors ${
              focusMode
                ? "bg-surface text-accent"
                : "text-sub hover:bg-surface hover:text-text"
            }`}
          >
            {focusMode ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <Link
            to={user ? "/account" : "/login"}
            aria-label={user ? `Account (${user.username})` : "Sign in"}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors ${
              isActive("/account") || isActive("/login")
                ? "bg-surface text-accent"
                : "text-sub hover:bg-surface hover:text-text"
            }`}
          >
            <User className="h-4 w-4" aria-hidden="true" />
            <span className="hidden max-w-[120px] truncate sm:inline">
              {user ? user.username : "Sign in"}
            </span>
          </Link>
        </div>
      </div>

      {/* Mobile compact nav */}
      <nav
        aria-label="Mobile navigation"
        className="flex items-center justify-around border-t border-border/60 px-2 py-1.5 sm:hidden"
      >
        {navItems.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
              isActive(to) ? "text-accent" : "text-sub"
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    </header>
  );
}
