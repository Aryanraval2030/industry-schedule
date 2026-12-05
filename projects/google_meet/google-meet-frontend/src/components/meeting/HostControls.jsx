import { useState } from 'react';
import {
  Mic,
  MicOff,
  Monitor,
  Power,
  Shield,
  UserMinus,
  Video,
  X
} from 'lucide-react';
import { toast } from 'sonner';
import { meetingService } from '../../services/meetingService.js';

export const HostControls = ({
  meetingId,
  permissions,
  participants,
  onPermissionsChange,
  onParticipantUpdated,
  onParticipantRemoved,
  onEndMeeting,
  onClose
}) => {
  const [busy, setBusy] = useState(false);

  const nonHostParticipants = participants.filter((p) => p.role !== 'host');

  const handleToggleMeetingPermission = async (key) => {
    setBusy(true);
    try {
      const nextVal = !permissions[key];
      const res = await meetingService.updatePermissions(meetingId, { [key]: nextVal });
      onPermissionsChange?.(res.data?.permissions);
      toast.success('Meeting permissions updated');
    } catch (err) {
      toast.error(err.message || 'Failed to update permissions');
    } finally {
      setBusy(false);
    }
  };

  const handleMuteAll = async () => {
    setBusy(true);
    try {
      await meetingService.muteAllParticipants(meetingId);
      toast.success('All participants muted');
    } catch (err) {
      toast.error(err.message || 'Failed to mute all participants');
    } finally {
      setBusy(false);
    }
  };

  const handleControlParticipant = async (participant, payload) => {
    setBusy(true);
    try {
      const res = await meetingService.controlParticipant(meetingId, participant._id, payload);
      onParticipantUpdated?.(res.data?.participant);
      toast.success('Participant permissions updated');
    } catch (err) {
      toast.error(err.message || 'Failed to update participant permissions');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveParticipant = async (participant) => {
    setBusy(true);
    try {
      await meetingService.removeParticipantByHost(meetingId, participant._id);
      const uid = participant.user?._id || participant.user;
      onParticipantRemoved?.(uid, participant._id);
      toast.success(`Removed ${participant.user?.name || 'participant'}`);
    } catch (err) {
      toast.error(err.message || 'Failed to remove participant');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Shield className="h-4 w-4 text-blue-400" />
          Host Controls
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {/* Meeting-wide Permissions */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Room Permissions
          </p>

          {[
            { key: 'allowMic', label: 'Allow Microphones', icon: Mic },
            { key: 'allowCamera', label: 'Allow Cameras', icon: Video },
            { key: 'allowScreenShare', label: 'Allow Screen Sharing', icon: Monitor }
          ].map(({ key, label, icon: Icon }) => {
            const enabled = permissions?.[key] ?? true;
            return (
              <div
                key={key}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5"
              >
                <span className="flex items-center gap-2 text-xs font-medium text-slate-200">
                  <Icon className="h-4 w-4 text-slate-400" />
                  {label}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleToggleMeetingPermission(key)}
                  className={`relative h-6 w-11 rounded-full transition ${
                    enabled ? 'bg-blue-600' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`block h-4 w-4 translate-y-1 rounded-full bg-white transition ${
                      enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            disabled={busy}
            onClick={handleMuteAll}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:opacity-60"
          >
            <MicOff className="h-3.5 w-3.5 text-rose-400" />
            Mute All Participants
          </button>
        </div>

        {/* Individual Participant Permissions */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Participant Controls ({nonHostParticipants.length})
          </p>

          {nonHostParticipants.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-800 py-4 text-center text-xs text-slate-500">
              No other participants in the room.
            </p>
          ) : (
            nonHostParticipants.map((p) => {
              const pPerms = p.permissions || {
                allowMic: true,
                allowCamera: true,
                allowScreenShare: true
              };

              return (
                <div
                  key={p._id}
                  className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-white">
                      {p.user?.name || 'Participant'}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRemoveParticipant(p)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2 py-1 text-[11px] font-medium text-rose-400 hover:bg-rose-500/25"
                    >
                      <UserMinus className="h-3 w-3" />
                      Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleControlParticipant(p, {
                          allowMic: !pPerms.allowMic,
                          isMuted: pPerms.allowMic ? true : p.isMuted
                        })
                      }
                      className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                        pPerms.allowMic
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      Mic: {pPerms.allowMic ? 'On' : 'Off'}
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleControlParticipant(p, {
                          allowCamera: !pPerms.allowCamera,
                          isCameraOn: pPerms.allowCamera ? false : p.isCameraOn
                        })
                      }
                      className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                        pPerms.allowCamera
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      Cam: {pPerms.allowCamera ? 'On' : 'Off'}
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleControlParticipant(p, {
                          allowScreenShare: !pPerms.allowScreenShare,
                          isScreenSharing: pPerms.allowScreenShare ? false : p.isScreenSharing
                        })
                      }
                      className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                        pPerms.allowScreenShare
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      Share: {pPerms.allowScreenShare ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="border-t border-slate-800 p-4">
        <button
          type="button"
          onClick={onEndMeeting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-700"
        >
          <Power className="h-4 w-4" />
          End Meeting for Everyone
        </button>
      </div>
    </div>
  );
};

export default HostControls;
