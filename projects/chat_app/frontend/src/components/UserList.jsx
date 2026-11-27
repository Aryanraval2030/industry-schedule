import Avatar from './Avatar';
import { formatLastSeen } from '../utils/formatters';
import { FiUsers } from 'react-icons/fi';

const UserList = ({
  users,
  selectedUserId,
  onSelectUser,
  loading,
  searchQuery,
  unreadCounts = {},
}) => {
  if (loading) {
    return (
      <div className="p-3 space-y-2.5" aria-label="Loading users">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="flex items-center gap-3 p-2.5 rounded-xl animate-pulse bg-slate-100/70 dark:bg-chat-darkElevated/50"
          >
            <div className="w-11 h-11 rounded-full bg-slate-200 dark:bg-slate-700 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-2/5 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-2.5 w-3/5 rounded bg-slate-200 dark:bg-slate-700" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center text-center px-6 py-14 text-slate-500 dark:text-slate-400">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-chat-darkElevated flex items-center justify-center mb-3">
          <FiUsers className="w-5 h-5 text-slate-400" />
        </div>
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
          {searchQuery ? 'No matching contacts' : 'No other users registered yet'}
        </p>
        <p className="text-xs mt-1 max-w-[220px]">
          {searchQuery
            ? `No user found matching "${searchQuery}".`
            : 'Once another user signs up, they will appear here.'}
        </p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-slate-100 dark:divide-chat-darkBorder/60">
      {users.map((contact) => {
        const isSelected = contact._id === selectedUserId;
        const unread = unreadCounts[contact._id] || 0;

        return (
          <li key={contact._id}>
            <button
              type="button"
              onClick={() => onSelectUser(contact)}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors duration-150 ${
                isSelected
                  ? 'bg-emerald-50/90 dark:bg-chat-darkHover'
                  : 'hover:bg-slate-50 dark:hover:bg-chat-darkElevated/70'
              }`}
            >
              <Avatar
                name={contact.name}
                src={contact.profilePicture}
                isOnline={contact.isOnline}
                showStatus
                size="md"
              />

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                    {contact.name}
                  </span>
                  {unread > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold bg-emerald-500 text-white shrink-0">
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 mt-0.5">
                  <span
                    className={`text-xs truncate ${
                      contact.isOnline
                        ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {contact.isOnline ? 'Online' : formatLastSeen(contact.lastSeen)}
                  </span>
                </div>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
};

export default UserList;
