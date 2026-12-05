import { useEffect, useRef } from 'react';
import {
  Crown,
  Hand,
  Mic,
  MicOff,
  Monitor,
  Pin,
  PinOff,
  VideoOff
} from 'lucide-react';
import { resolveAssetUrl } from '../../utils/constants.js';

export const VideoCard = ({
  stream,
  name,
  profilePicture,
  isLocal = false,
  isHost = false,
  isMuted = false,
  isCameraOn = true,
  isScreenSharing = false,
  isHandRaised = false,
  isSpeaking = false,
  isPinned = false,
  onTogglePin,
  compact = false
}) => {
  const videoRef = useRef(null);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (stream) {
      videoEl.srcObject = stream;
    } else {
      videoEl.srcObject = null;
    }
  }, [stream]);

  const hasLiveVideo =
    Boolean(stream) &&
    stream.getVideoTracks().some((track) => track.readyState === 'live' && track.enabled) &&
    (isCameraOn || isScreenSharing);

  return (
    <div
      className={`group relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-slate-900 transition-all ${
        compact ? 'min-h-[140px]' : 'min-h-[220px] sm:min-h-[260px]'
      } ${
        isSpeaking && !isMuted
          ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-slate-950'
          : 'border border-slate-800'
      }`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal}
        className={`h-full w-full object-cover ${isLocal && !isScreenSharing ? '-scale-x-100' : ''} ${
          hasLiveVideo ? 'block' : 'hidden'
        }`}
      />

      {!hasLiveVideo ? (
        <div className="flex flex-col items-center justify-center gap-3 p-4">
          {profilePicture ? (
            <img
              src={resolveAssetUrl(profilePicture)}
              alt={name}
              className="h-16 w-16 rounded-full object-cover ring-2 ring-slate-700 sm:h-20 sm:w-20"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-2xl font-bold text-white ring-2 ring-blue-400/30 sm:h-20 sm:w-20">
              {name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800/90 px-2.5 py-1 text-xs text-slate-300">
            <VideoOff className="h-3.5 w-3.5 text-slate-400" />
            Camera Off
          </span>
        </div>
      ) : null}

      {/* Top badges */}
      <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {isHandRaised ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-xs font-semibold text-slate-950 shadow">
              <Hand className="h-3.5 w-3.5" />
              Hand Raised
            </span>
          ) : null}
          {isScreenSharing ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white shadow">
              <Monitor className="h-3.5 w-3.5" />
              Presenting
            </span>
          ) : null}
        </div>

        {onTogglePin ? (
          <button
            type="button"
            onClick={onTogglePin}
            className="rounded-lg bg-slate-950/70 p-1.5 text-slate-200 opacity-0 backdrop-blur-sm transition hover:bg-slate-800 group-hover:opacity-100"
            title={isPinned ? 'Unpin participant' : 'Pin participant'}
          >
            {isPinned ? <PinOff className="h-4 w-4 text-blue-400" /> : <Pin className="h-4 w-4" />}
          </button>
        ) : null}
      </div>

      {/* Bottom name & status */}
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
        <div className="inline-flex max-w-[80%] items-center gap-1.5 rounded-xl bg-slate-950/75 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
          {isHost ? <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" /> : null}
          <span className="truncate">
            {name} {isLocal ? '(You)' : ''}
          </span>
        </div>

        <div
          className={`flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-sm ${
            isMuted ? 'bg-rose-600/90 text-white' : 'bg-slate-950/75 text-emerald-400'
          }`}
          title={isMuted ? 'Muted' : 'Microphone on'}
        >
          {isMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
        </div>
      </div>
    </div>
  );
};

export default VideoCard;
