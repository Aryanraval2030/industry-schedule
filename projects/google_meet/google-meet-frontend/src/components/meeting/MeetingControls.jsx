import {
  FileText,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Shield,
  Users,
  Video,
  VideoOff
} from 'lucide-react';
import ScreenShare from './ScreenShare.jsx';
import HandRaiseButton from './HandRaiseButton.jsx';

export const MeetingControls = ({
  meetingId,
  isHost,
  isMuted,
  isCameraOn,
  isScreenSharing,
  isHandRaised,
  isRecordingActive,
  micDisabled,
  cameraDisabled,
  screenShareDisabled,
  activePanel,
  participantsCount,
  raisedHandsCount,
  filesCount,
  chatCount,
  onToggleMic,
  onToggleCamera,
  onStartScreenShare,
  onStopScreenShare,
  onHandStateChange,
  onTogglePanel,
  onLeaveMeeting
}) => {
  const panelBtnClass = (panelName) =>
    `relative flex h-11 items-center gap-2 rounded-full px-3.5 text-sm font-medium transition ${
      activePanel === panelName
        ? 'bg-blue-600 text-white'
        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
    }`;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-950/95 px-4 py-3 backdrop-blur-md">
      {/* Media Controls */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleMic}
          title={micDisabled && isMuted ? 'Microphone disabled by host' : isMuted ? 'Unmute' : 'Mute'}
          className={`flex h-11 w-11 items-center justify-center rounded-full transition sm:w-auto sm:gap-2 sm:px-4 ${
            isMuted
              ? 'bg-rose-600 text-white hover:bg-rose-700'
              : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
          }`}
        >
          {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          <span className="hidden text-sm font-medium md:inline">{isMuted ? 'Unmute' : 'Mute'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleCamera}
          title={
            cameraDisabled && !isCameraOn
              ? 'Camera disabled by host'
              : isCameraOn
                ? 'Turn camera off'
                : 'Turn camera on'
          }
          className={`flex h-11 w-11 items-center justify-center rounded-full transition sm:w-auto sm:gap-2 sm:px-4 ${
            !isCameraOn
              ? 'bg-rose-600 text-white hover:bg-rose-700'
              : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
          }`}
        >
          {isCameraOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
          <span className="hidden text-sm font-medium md:inline">
            {isCameraOn ? 'Stop Video' : 'Start Video'}
          </span>
        </button>

        <ScreenShare
          isScreenSharing={isScreenSharing}
          disabled={screenShareDisabled}
          onStart={onStartScreenShare}
          onStop={onStopScreenShare}
        />

        <HandRaiseButton
          meetingId={meetingId}
          isHandRaised={isHandRaised}
          onStateChange={onHandStateChange}
        />
      </div>

      {/* Side Panel Toggles */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onTogglePanel('participants')}
          className={panelBtnClass('participants')}
          title="Participants"
        >
          <Users className="h-4 w-4" />
          <span className="text-xs font-semibold">{participantsCount}</span>
          {raisedHandsCount > 0 ? (
            <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
              {raisedHandsCount}
            </span>
          ) : null}
        </button>

        <button
          type="button"
          onClick={() => onTogglePanel('files')}
          className={panelBtnClass('files')}
          title="File Sharing"
        >
          <FileText className="h-4 w-4" />
          {filesCount > 0 ? <span className="text-xs font-semibold">{filesCount}</span> : null}
        </button>

        <button
          type="button"
          onClick={() => onTogglePanel('recording')}
          className={panelBtnClass('recording')}
          title="Recording"
        >
          <Radio className={`h-4 w-4 ${isRecordingActive ? 'animate-pulse text-rose-400' : ''}`} />
          <span className="hidden text-xs font-semibold sm:inline">Record</span>
        </button>

        <button
          type="button"
          onClick={() => onTogglePanel('chat')}
          className={panelBtnClass('chat')}
          title="Peer Chat"
        >
          <MessageSquare className="h-4 w-4" />
          {chatCount > 0 ? <span className="text-xs font-semibold">{chatCount}</span> : null}
        </button>

        {isHost ? (
          <button
            type="button"
            onClick={() => onTogglePanel('host')}
            className={panelBtnClass('host')}
            title="Host Controls"
          >
            <Shield className="h-4 w-4" />
            <span className="hidden text-xs font-semibold lg:inline">Host</span>
          </button>
        ) : null}

        <button
          type="button"
          onClick={onLeaveMeeting}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-semibold text-white transition hover:bg-rose-700"
          title="Leave Meeting"
        >
          <PhoneOff className="h-4 w-4" />
          <span className="hidden sm:inline">Leave</span>
        </button>
      </div>
    </div>
  );
};

export default MeetingControls;
