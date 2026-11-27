import { FiX, FiMail, FiClock, FiCalendar } from 'react-icons/fi';
import Avatar from './Avatar';
import { formatLastSeen, formatMemberSince } from '../utils/formatters';

const Profile = ({ profileUser, isSelf, onClose }) => {
  if (!profileUser) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="User profile"
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white dark:bg-chat-darkPanel border border-slate-200 dark:border-chat-darkBorder shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 bg-chat-lightElevated dark:bg-chat-darkElevated border-b border-slate-200 dark:border-chat-darkBorder">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {isSelf ? 'Your Profile' : 'Contact Info'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="p-1.5 rounded-full text-slate-500 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-chat-darkHover transition-colors"
          >
            <FiX className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center text-center">
          <Avatar
            name={profileUser.name}
            src={profileUser.profilePicture}
            isOnline={profileUser.isOnline}
            showStatus
            size="xl"
          />

          <h4 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
            {profileUser.name}
          </h4>

          <span
            className={`mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${
              profileUser.isOnline
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'bg-slate-100 text-slate-600 dark:bg-chat-darkElevated dark:text-slate-300'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                profileUser.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
              }`}
            />
            {profileUser.isOnline ? 'Online' : 'Offline'}
          </span>

          <div className="w-full mt-6 space-y-3 text-left">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-chat-darkElevated/70">
              <FiMail className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  Email
                </p>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                  {profileUser.email}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-chat-darkElevated/70">
              <FiClock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  Activity
                </p>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {profileUser.isOnline
                    ? 'Active now'
                    : formatLastSeen(profileUser.lastSeen)}
                </p>
              </div>
            </div>

            {profileUser.createdAt && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-chat-darkElevated/70">
                <FiCalendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">
                    Joined
                  </p>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    {formatMemberSince(profileUser.createdAt)}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
