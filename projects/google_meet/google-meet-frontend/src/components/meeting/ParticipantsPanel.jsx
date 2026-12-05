import { useState } from 'react';
import {
  Crown,
  Hand,
  Mic,
  MicOff,
  UserMinus,
  Video,
  VideoOff,
  X
} from 'lucide-react';
import { toast } from 'sonner';
import { participantService } from '../../services/participantService.js';
import { resolveAssetUrl } from '../../utils/constants.js';

export const ParticipantsPanel = ({
  meetingId,
  participants,
  currentUserId,
  isHost,
  onParticipantUpdated,
  onParticipantRemoved,
  onClose
}) => {
  const [busyId, setBusyId] = useState(null);

  const sortedParticipants = [...participants].sort((a, b) => {
    if (a.role === 'host' && b.role !== 'host') return -1;
    if (a.role !== 'host' && b.role === 'host') return 1;
    if (a.isHandRaised && !b.isHandRaised) return -1;
    if (!a.isHandRaised && b.isHandRaised) return 1;
    return 0;
  });

  const handleToggleMute = async (participant) => {
    setBusyId(participant._id);
    try {
      const res = await participantService.toggleMute(
        meetingId,
        participant._id,
        !participant.isMuted
      );
      onParticipantUpdated?.(res.data?.participant);
    } catch (err) {
      toast.error(err.message || 'Unable to change mute state');
    } finally {
      setBusyId(null);
    }
  };

  const handleLowerHand = async (participant) => {
    const uid = participant.user?._id || participant.user;
    setBusyId(participant._id);
    try {
      const res = await participantService.lowerHand(meetingId, uid);
      onParticipantUpdated?.(res.data?.participant);
    } catch (err) {
      toast.error(err.message || 'Unable to lower hand');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (participant) => {
    setBusyId(participant._id);
    try {
      await participantService.removeParticipant(meetingId, participant._id);
      const uid = participant.user?._id || participant.user;
      onParticipantRemoved?.(uid, participant._id);
      toast.success(`Removed ${participant.user?.name || 'participant'}`);
    } catch (err) {
      toast.error(err.message || 'Unable to remove participant');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
        <h2 className="text-sm font-semibold">Participants ({participants.length})</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {sortedParticipants.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">No active participants.</p>
        ) : (
          sortedParticipants.map((p) => {
            const pUser = p.user || {};
            const pUserId = pUser._id || p.user;
            const isSelf = pUserId === currentUserId;
            const isParticipantHost = p.role === 'host';

            return (
              <div
                key={p._id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {pUser.profilePicture ? (
                    <img
                      src={resolveAssetUrl(pUser.profilePicture)}
                      alt={pUser.name}
                      className="h-9 w-9 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                      {pUser.name?.charAt(0)?.toUpperCase() || 'U'}
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-white">
                        {pUser.name || 'Participant'} {isSelf ? '(You)' : ''}
                      </span>
                      {isParticipantHost ? (
                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                          <Crown className="h-2.5 w-2.5" />
                          Host
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {p.isOnline ? 'Connected' : 'Connecting...'}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {p.isHandRaised ? (
                    <button
                      type="button"
                      disabled={!isHost && !isSelf}
                      onClick={() => handleLowerHand(p)}
                      title={isHost || isSelf ? 'Lower hand' : 'Hand raised'}
                      className="rounded-lg bg-amber-500/20 p-1.5 text-amber-400 hover:bg-amber-500/30 disabled:cursor-default"
                    >
                      <Hand className="h-3.5 w-3.5" />
                    </button>
                  ) : null}

                  <button
                    type="button"
                    disabled={(!isHost && !isSelf) || busyId === p._id}
                    onClick={() => handleToggleMute(p)}
                    title={p.isMuted ? 'Muted' : 'Unmuted'}
                    className={`rounded-lg p-1.5 ${
                      p.isMuted
                        ? 'bg-rose-500/20 text-rose-400'
                        : 'bg-emerald-500/20 text-emerald-400'
                    }`}
                  >
                    {p.isMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  </button>

                  <span
                    className={`rounded-lg p-1.5 ${
                      p.isCameraOn ? 'text-slate-300' : 'text-rose-400'
                    }`}
                    title={p.isCameraOn ? 'Camera on' : 'Camera off'}
                  >
                    {p.isCameraOn ? (
                      <Video className="h-3.5 w-3.5" />
                    ) : (
                      <VideoOff className="h-3.5 w-3.5" />
                    )}
                  </span>

                  {isHost && !isParticipantHost ? (
                    <button
                      type="button"
                      disabled={busyId === p._id}
                      onClick={() => handleRemove(p)}
                      title="Remove participant"
                      className="rounded-lg p-1.5 text-rose-400 transition hover:bg-rose-500/20"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default ParticipantsPanel;
