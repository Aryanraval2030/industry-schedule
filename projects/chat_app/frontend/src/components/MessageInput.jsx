import { useState, useRef } from 'react';
import { IoSend } from 'react-icons/io5';

const MAX_LENGTH = 5000;

const MessageInput = ({ onSend, disabled, sending }) => {
  const [text, setText] = useState('');
  const textareaRef = useRef(null);

  const trimmed = text.trim();
  const canSend = Boolean(trimmed) && trimmed.length <= MAX_LENGTH && !disabled && !sending;

  const submitMessage = async () => {
    if (!canSend) return;
    const messageToSend = trimmed;
    setText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    const success = await onSend(messageToSend);
    if (!success) {
      setText(messageToSend);
    }
    textareaRef.current?.focus();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await submitMessage();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitMessage();
    }
  };

  const handleChange = (e) => {
    const val = e.target.value;
    setText(val);
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="px-3 sm:px-4 py-3 bg-chat-lightElevated dark:bg-chat-darkElevated border-t border-slate-200 dark:border-chat-darkBorder"
    >
      <div className="flex items-end gap-2.5">
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder="Type a message..."
            aria-label="Type a message"
            className="w-full resize-none rounded-2xl px-4 py-2.5 text-sm bg-white dark:bg-chat-darkPanel text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 border border-slate-200 dark:border-chat-darkBorder focus:outline-none focus:ring-2 focus:ring-emerald-500/60 transition max-h-32 leading-relaxed"
          />
          {text.length > MAX_LENGTH - 300 && (
            <span
              className={`absolute right-3 bottom-1.5 text-[10px] font-medium ${
                trimmed.length > MAX_LENGTH ? 'text-rose-500' : 'text-slate-400'
              }`}
            >
              {trimmed.length}/{MAX_LENGTH}
            </span>
          )}
        </div>

        <button
          type="submit"
          disabled={!canSend}
          aria-label="Send message"
          title="Send message"
          className="h-10 w-10 shrink-0 rounded-full flex items-center justify-center bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
        >
          {sending ? (
            <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <IoSend className="w-4 h-4 translate-x-[1px]" />
          )}
        </button>
      </div>
    </form>
  );
};

export default MessageInput;
