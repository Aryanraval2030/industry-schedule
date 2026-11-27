import { BsChatDotsFill, BsSun, BsMoon, BsWifi, BsWifiOff } from 'react-icons/bs';
import { FiLogOut } from 'react-icons/fi';
import Avatar from './Avatar';

const Navbar = ({
  user,
  isConnected,
  darkMode,
  onToggleTheme,
  onOpenProfile,
  onLogout,
  loggingOut,
}) => {
  return (
    <header className="flex items-center justify-between px-4 py-3 bg-chat-lightElevated dark:bg-chat-darkElevated border-b border-slate-200 dark:border-chat-darkBorder">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm shrink-0">
          <BsChatDotsFill className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
            PulseChat
          </h1>
          <div className="flex items-center gap-1.5 text-[11px] leading-tight">
            {isConnected ? (
              <>
                <BsWifi className="w-3 h-3 text-emerald-500 shrink-0" />
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                  Connected
                </span>
              </>
            ) : (
              <>
                <BsWifiOff className="w-3 h-3 text-amber-500 shrink-0" />
                <span className="text-amber-600 dark:text-amber-400 font-medium">
                  Reconnecting...
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleTheme}
          title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          className="p-2 rounded-full text-slate-600 hover:bg-slate-200/80 dark:text-slate-300 dark:hover:bg-chat-darkHover transition-colors"
        >
          {darkMode ? <BsSun className="w-4 h-4" /> : <BsMoon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onOpenProfile}
          title="View your profile"
          aria-label="View your profile"
          className="flex items-center gap-2 p-1 rounded-full hover:bg-slate-200/80 dark:hover:bg-chat-darkHover transition-colors"
        >
          <Avatar
            name={user?.name}
            src={user?.profilePicture}
            isOnline={isConnected}
            showStatus
            size="sm"
          />
        </button>

        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          title="Logout"
          aria-label="Logout"
          className="p-2 rounded-full text-slate-600 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-300 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 transition-colors disabled:opacity-50"
        >
          <FiLogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};

export default Navbar;
