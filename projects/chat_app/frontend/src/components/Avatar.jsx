import { useState, useEffect } from 'react';
import { getInitials } from '../utils/formatters';

const AVATAR_COLORS = [
  'bg-emerald-600',
  'bg-teal-600',
  'bg-cyan-600',
  'bg-sky-600',
  'bg-indigo-600',
  'bg-violet-600',
  'bg-amber-600',
  'bg-rose-600',
];

const getColorClass = (name = '') => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

const sizeMap = {
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-24 h-24 text-2xl',
};

const dotSizeMap = {
  sm: 'w-2.5 h-2.5 border-[1.5px]',
  md: 'w-3 h-3 border-2',
  lg: 'w-4 h-4 border-2',
  xl: 'w-5 h-5 border-2',
};

const Avatar = ({
  name = '',
  src = '',
  isOnline = false,
  showStatus = false,
  size = 'md',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const hasValidImage = Boolean(src && src.trim() && !imgError);

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {hasValidImage ? (
        <img
          src={src}
          alt={name || 'User avatar'}
          onError={() => setImgError(true)}
          className={`${sizeMap[size] || sizeMap.md} rounded-full object-cover ring-1 ring-black/10 dark:ring-white/10`}
        />
      ) : (
        <div
          aria-label={name || 'User avatar'}
          className={`${sizeMap[size] || sizeMap.md} ${getColorClass(
            name
          )} rounded-full flex items-center justify-center font-semibold text-white select-none shadow-sm`}
        >
          {getInitials(name)}
        </div>
      )}

      {showStatus && (
        <span
          title={isOnline ? 'Online' : 'Offline'}
          className={`absolute bottom-0 right-0 rounded-full border-white dark:border-chat-darkPanel ${
            dotSizeMap[size] || dotSizeMap.md
          } ${isOnline ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-500'}`}
        />
      )}
    </div>
  );
};

export default Avatar;
