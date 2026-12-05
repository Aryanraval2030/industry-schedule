import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme.js';

export const ThemeToggle = ({ compact = false, className = '' }) => {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white ${className}`}
    >
      {isDark ? (
        <>
          <Sun className="h-4 w-4 text-amber-400" />
          {!compact ? <span className="hidden sm:inline">Light</span> : null}
        </>
      ) : (
        <>
          <Moon className="h-4 w-4 text-slate-600" />
          {!compact ? <span className="hidden sm:inline">Dark</span> : null}
        </>
      )}
    </button>
  );
};

export default ThemeToggle;
