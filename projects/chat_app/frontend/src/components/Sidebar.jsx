import { FiSearch, FiX, FiLogOut } from 'react-icons/fi';
import Navbar from './Navbar';
import UserList from './UserList';

const Sidebar = ({
  user,
  users,
  selectedUserId,
  onSelectUser,
  searchQuery,
  onSearchChange,
  loadingUsers,
  isConnected,
  darkMode,
  onToggleTheme,
  onOpenProfile,
  onLogout,
  loggingOut,
  unreadCounts,
}) => {
  const onlineCount = users.filter((u) => u.isOnline).length;

  return (
    <aside className="flex flex-col h-full w-full bg-white dark:bg-chat-darkPanel border-r border-slate-200 dark:border-chat-darkBorder">
      <Navbar
        user={user}
        isConnected={isConnected}
        darkMode={darkMode}
        onToggleTheme={onToggleTheme}
        onOpenProfile={onOpenProfile}
        onLogout={onLogout}
        loggingOut={loggingOut}
      />

      {/* Logged-in user summary strip */}
      <div className="px-4 py-2.5 bg-slate-50/80 dark:bg-chat-darkPanel border-b border-slate-200/80 dark:border-chat-darkBorder flex items-center justify-between">
        <button
          type="button"
          onClick={onOpenProfile}
          className="text-left min-w-0 group"
        >
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
            {user?.name}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {user?.email}
          </p>
        </button>

        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 shrink-0">
          {onlineCount} online
        </span>
      </div>

      {/* Search bar */}
      <div className="p-3 border-b border-slate-100 dark:border-chat-darkBorder">
        <div className="relative flex items-center">
          <FiSearch className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search users by name..."
            aria-label="Search users by name"
            className="w-full pl-9 pr-8 py-2 text-sm rounded-xl bg-slate-100 dark:bg-chat-darkElevated text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/60 transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <FiX className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Contacts list */}
      <div className="flex-1 overflow-y-auto">
        <UserList
          users={users}
          selectedUserId={selectedUserId}
          onSelectUser={onSelectUser}
          loading={loadingUsers}
          searchQuery={searchQuery}
          unreadCounts={unreadCounts}
        />
      </div>

      {/* Explicit Logout footer for clarity */}
      <div className="p-3 border-t border-slate-200 dark:border-chat-darkBorder bg-slate-50/70 dark:bg-chat-darkPanel">
        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 transition-colors disabled:opacity-50"
        >
          <FiLogOut className="w-3.5 h-3.5" />
          <span>{loggingOut ? 'Signing out...' : 'Logout'}</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
