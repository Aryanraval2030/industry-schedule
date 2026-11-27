import { useEffect, useRef } from 'react';
import { FiArrowLeft, FiAlertCircle } from 'react-icons/fi';
import { BsChatSquareText, BsShieldLock } from 'react-icons/bs';
import Avatar from './Avatar';
import MessageBubble from './MessageBubble';
import MessageInput from './MessageInput';
import { formatLastSeen, formatChatDateLabel } from '../utils/formatters';

const ChatWindow = ({
  currentUser,
  selectedUser,
  messages,
  loadingMessages,
  sendingMessage,
  isConnected,
  onSendMessage,
  onBack,
  onOpenContactProfile,
}) => {
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, selectedUser?._id]);

  if (!selectedUser) {
    return (
      <section className="flex flex-col items-center justify-center h-full w-full px-6 text-center bg-slate-50 dark:bg-chat-darkBg">
        <div className="max-w-md">
          <div className="w-20 h-20 mx-auto mb-5 rounded-3xl bg-gradient-to-br from-emerald-500/15 to-teal-500/20 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-sm">
            <BsChatSquareText className="w-9 h-9" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
            Welcome to PulseChat
          </h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            Select a user from the left sidebar to view your conversation history and start
            chatting in real time.
          </p>
          <div className="mt-6 inline-flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500 bg-white dark:bg-chat-darkPanel px-3.5 py-2 rounded-full border border-slate-200 dark:border-chat-darkBorder">
            <BsShieldLock className="w-3.5 h-3.5 text-emerald-500" />
            <span>Authenticated real-time messaging</span>
          </div>
        </div>
      </section>
    );
  }

  let lastDateLabel = '';

  return (
    <section className="flex flex-col h-full w-full bg-chat-lightBg dark:bg-chat-darkBg">
      {/* Chat Header */}
      <header className="flex items-center justify-between px-3 sm:px-5 py-3 bg-chat-lightElevated dark:bg-chat-darkElevated border-b border-slate-200 dark:border-chat-darkBorder z-10">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to contacts"
            className="md:hidden p-2 -ml-1 rounded-full text-slate-600 hover:bg-slate-200/80 dark:text-slate-300 dark:hover:bg-chat-darkHover transition-colors"
          >
            <FiArrowLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onOpenContactProfile}
            className="flex items-center gap-3 min-w-0 text-left group"
          >
            <Avatar
              name={selectedUser.name}
              src={selectedUser.profilePicture}
              isOnline={selectedUser.isOnline}
              showStatus
              size="md"
            />
            <div className="min-w-0">
              <h2 className="font-semibold text-sm sm:text-base text-slate-900 dark:text-white truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                {selectedUser.name}
              </h2>
              <p
                className={`text-xs truncate ${
                  selectedUser.isOnline
                    ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {selectedUser.isOnline
                  ? 'Online'
                  : formatLastSeen(selectedUser.lastSeen)}
              </p>
            </div>
          </button>
        </div>

        {!isConnected && (
          <div className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 shrink-0">
            <FiAlertCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Socket disconnected</span>
          </div>
        )}
      </header>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 chat-wallpaper-light dark:chat-wallpaper-dark">
        {loadingMessages ? (
          <div className="flex flex-col items-center justify-center h-full gap-3">
            <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Loading conversation...
            </p>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <div className="px-4 py-3 rounded-2xl bg-white/85 dark:bg-chat-darkPanel/90 border border-slate-200/80 dark:border-chat-darkBorder shadow-sm max-w-xs">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                No messages yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Say hello to <span className="font-medium">{selectedUser.name}</span> to
                start the conversation.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            {messages.map((msg) => {
              const dateLabel = formatChatDateLabel(msg.createdAt);
              const showDateDivider = dateLabel && dateLabel !== lastDateLabel;
              if (showDateDivider) {
                lastDateLabel = dateLabel;
              }
              const isOwn = msg.sender === currentUser?._id;

              return (
                <div key={msg._id}>
                  {showDateDivider && (
                    <div className="flex justify-center my-3">
                      <span className="px-3 py-1 rounded-full text-[11px] font-medium bg-white/90 dark:bg-chat-darkPanel/90 text-slate-600 dark:text-slate-300 shadow-sm border border-slate-200/60 dark:border-chat-darkBorder">
                        {dateLabel}
                      </span>
                    </div>
                  )}
                  <MessageBubble message={msg} isOwn={isOwn} />
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input Area */}
      <MessageInput
        onSend={onSendMessage}
        disabled={loadingMessages}
        sending={sendingMessage}
      />
    </section>
  );
};

export default ChatWindow;
