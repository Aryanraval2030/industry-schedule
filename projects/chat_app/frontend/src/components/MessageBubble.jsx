import { BsCheck, BsCheckAll } from 'react-icons/bs';
import { formatMessageTime } from '../utils/formatters';

const MessageBubble = ({ message, isOwn }) => {
  return (
    <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'} mb-1.5`}>
      <div
        className={`relative max-w-[82%] sm:max-w-[70%] lg:max-w-[62%] px-3.5 py-2 rounded-2xl shadow-sm transition-colors ${
          isOwn
            ? 'bg-chat-outgoingLight text-slate-900 dark:bg-chat-outgoingDark dark:text-slate-100 rounded-tr-sm'
            : 'bg-chat-incomingLight text-slate-900 dark:bg-chat-incomingDark dark:text-slate-100 rounded-tl-sm'
        }`}
      >
        <p className="text-[14.5px] leading-relaxed whitespace-pre-wrap break-words">
          {message.text}
        </p>

        <div className="flex items-center justify-end gap-1 mt-1 select-none">
          <span
            className={`text-[10.5px] leading-none ${
              isOwn
                ? 'text-slate-600/80 dark:text-emerald-100/75'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {formatMessageTime(message.createdAt)}
          </span>

          {isOwn && (
            <span
              title={message.isSeen ? 'Seen' : 'Sent'}
              className={`inline-flex items-center ${
                message.isSeen
                  ? 'text-sky-500 dark:text-sky-400'
                  : 'text-slate-500/80 dark:text-emerald-100/60'
              }`}
            >
              {message.isSeen ? (
                <BsCheckAll className="w-4 h-4" />
              ) : (
                <BsCheck className="w-4 h-4" />
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default MessageBubble;
