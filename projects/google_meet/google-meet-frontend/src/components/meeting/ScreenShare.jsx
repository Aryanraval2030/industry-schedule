import { MonitorOff, MonitorUp } from 'lucide-react';

export const ScreenShare = ({ isScreenSharing, disabled, onStart, onStop }) => {
  return (
    <button
      type="button"
      onClick={isScreenSharing ? onStop : onStart}
      disabled={disabled && !isScreenSharing}
      title={
        disabled && !isScreenSharing
          ? 'Screen sharing disabled by host'
          : isScreenSharing
            ? 'Stop presenting'
            : 'Present screen'
      }
      className={`flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium transition ${
        isScreenSharing
          ? 'bg-blue-600 text-white hover:bg-blue-700'
          : 'bg-slate-800 text-slate-100 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40'
      }`}
    >
      {isScreenSharing ? <MonitorOff className="h-4 w-4" /> : <MonitorUp className="h-4 w-4" />}
      <span className="hidden md:inline">{isScreenSharing ? 'Stop Share' : 'Share Screen'}</span>
    </button>
  );
};

export default ScreenShare;
