import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, Copy, Radio, ShieldCheck, Wifi, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../hooks/useAuth.js';
import { useMeeting } from '../hooks/useMeeting.js';
import { useWebRTC } from '../hooks/useWebRTC.js';
import { meetingService } from '../services/meetingService.js';
import Loader from '../components/common/Loader.jsx';
import VideoGrid from '../components/meeting/VideoGrid.jsx';
import MeetingControls from '../components/meeting/MeetingControls.jsx';
import ParticipantsPanel from '../components/meeting/ParticipantsPanel.jsx';
import FileSharing from '../components/meeting/FileSharing.jsx';
import RecordingControls from '../components/meeting/RecordingControls.jsx';
import HostControls from '../components/meeting/HostControls.jsx';
import ChatPanel from '../components/meeting/ChatPanel.jsx';

export const MeetingPage = () => {
  const { meetingId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    meeting,
    participants,
    setParticipants,
    meetingPermissions,
    setMeetingPermissions,
    sharedFiles,
    recordings,
    activePanel,
    setActivePanel,
    pinnedUserId,
    setPinnedUserId,
    chatMessages,
    addChatMessage,
    loadMeetingDetails,
    loadFiles,
    loadRecordings,
    upsertParticipant,
    removeParticipantById,
    resetMeetingState
  } = useMeeting();

  const [initializing, setInitializing] = useState(true);
  const [joinError, setJoinError] = useState('');
  const [isRecordingActive, setIsRecordingActive] = useState(false);

  const normalizedMeetingId = meeting?.meetingId || meetingId?.toLowerCase();
  const hostId = meeting?.host?._id || meeting?.host;
  const isHost = Boolean(hostId && user?._id && hostId === user._id);

  const myParticipant = useMemo(
    () =>
      participants.find((p) => {
        const uid = p.user?._id || p.user;
        return uid === user?._id;
      }),
    [participants, user?._id]
  );

  useEffect(() => {
    let active = true;

    const enterMeeting = async () => {
      setInitializing(true);
      setJoinError('');
      try {
        await meetingService.joinMeeting(meetingId);
        if (!active) return;

        await Promise.all([
          loadMeetingDetails(meetingId),
          loadFiles(meetingId),
          loadRecordings(meetingId)
        ]);
      } catch (err) {
        if (!active) return;
        const msg = err.message || 'Unable to join meeting';
        setJoinError(msg);
        toast.error(msg);
      } finally {
        if (active) setInitializing(false);
      }
    };

    enterMeeting();

    return () => {
      active = false;
      resetMeetingState();
    };
  }, [loadFiles, loadMeetingDetails, loadRecordings, meetingId, resetMeetingState]);

  const handleRoomJoined = useCallback(
    (data) => {
      if (data?.participants) {
        setParticipants(data.participants);
      }
      if (data?.permissions) {
        setMeetingPermissions(data.permissions);
      }
    },
    [setMeetingPermissions, setParticipants]
  );

  const handleUserJoined = useCallback(
    (payload) => {
      if (!payload) return;
      upsertParticipant({
        _id: payload.participantId,
        user: payload.user,
        role: payload.role,
        socketId: payload.socketId,
        status: 'active',
        isOnline: true,
        isMuted: payload.isMuted,
        isCameraOn: payload.isCameraOn,
        isScreenSharing: payload.isScreenSharing,
        isHandRaised: payload.isHandRaised,
        permissions: payload.permissions
      });
      if (payload.user?._id !== user?._id) {
        toast.info(`${payload.user?.name || 'Someone'} joined the meeting`);
      }
    },
    [upsertParticipant, user?._id]
  );

  const handleUserLeft = useCallback(
    (payload) => {
      if (!payload) return;
      removeParticipantById(payload.userId, payload.participantId);
      if (payload.userId !== user?._id) {
        toast.info(`${payload.name || 'A participant'} left the meeting`);
      }
    },
    [removeParticipantById, user?._id]
  );

  const handleParticipantUpdated = useCallback(
    (payload) => {
      if (!payload) return;
      upsertParticipant({
        _id: payload.participantId,
        userId: payload.userId,
        isMuted: payload.isMuted,
        isCameraOn: payload.isCameraOn,
        isScreenSharing: payload.isScreenSharing,
        isHandRaised: payload.isHandRaised,
        isOnline: payload.isOnline,
        permissions: payload.permissions
      });
    },
    [upsertParticipant]
  );

  const handleHandRaise = useCallback(
    (payload) => {
      upsertParticipant({
        _id: payload.participantId,
        userId: payload.userId,
        isHandRaised: true,
        handRaisedAt: payload.handRaisedAt
      });
    },
    [upsertParticipant]
  );

  const handleHostHandRaiseAlert = useCallback(
    (payload) => {
      if (isHost && payload?.userId !== user?._id) {
        toast.info(`${payload?.name || 'A participant'} raised their hand`);
      }
    },
    [isHost, user?._id]
  );

  const handleHandLowered = useCallback(
    (payload) => {
      upsertParticipant({
        _id: payload.participantId,
        userId: payload.userId,
        isHandRaised: false,
        handRaisedAt: null
      });
    },
    [upsertParticipant]
  );

  const handleScreenShareStarted = useCallback(
    (payload) => {
      upsertParticipant({
        _id: payload.participantId,
        userId: payload.userId,
        isScreenSharing: true
      });
      if (payload.userId !== user?._id) {
        toast.info(`${payload.name || 'Someone'} started presenting`);
      }
    },
    [upsertParticipant, user?._id]
  );

  const handleScreenShareStopped = useCallback(
    (payload) => {
      upsertParticipant({
        _id: payload.participantId,
        userId: payload.userId,
        isScreenSharing: false
      });
    },
    [upsertParticipant]
  );

  const handlePermissionsUpdated = useCallback(
    (payload) => {
      if (payload?.permissions) {
        setMeetingPermissions(payload.permissions);
        if (payload.updatedBy) {
          toast.info('Host updated meeting permissions');
        }
      }
      if (normalizedMeetingId) {
        loadMeetingDetails(normalizedMeetingId).catch(() => {});
      }
    },
    [loadMeetingDetails, normalizedMeetingId, setMeetingPermissions]
  );

  const handleAllMuted = useCallback(() => {
    setParticipants((prev) =>
      prev.map((p) => (p.role === 'host' ? p : { ...p, isMuted: true }))
    );
  }, [setParticipants]);

  const handleRemoved = useCallback(() => {
    toast.error('You have been removed from the meeting by the host');
    navigate('/dashboard', { replace: true });
  }, [navigate]);

  const handleMeetingEnded = useCallback(() => {
    toast.info('The meeting has ended');
    navigate('/dashboard', { replace: true });
  }, [navigate]);

  const handleFileShared = useCallback(() => {
    if (normalizedMeetingId) {
      loadFiles(normalizedMeetingId).catch(() => {});
    }
  }, [loadFiles, normalizedMeetingId]);

  const handleRecordingStarted = useCallback(() => {
    setIsRecordingActive(true);
    toast.info('Meeting recording started');
    if (normalizedMeetingId) {
      loadRecordings(normalizedMeetingId).catch(() => {});
    }
  }, [loadRecordings, normalizedMeetingId]);

  const handleRecordingStopped = useCallback(() => {
    setIsRecordingActive(false);
    if (normalizedMeetingId) {
      loadRecordings(normalizedMeetingId).catch(() => {});
    }
  }, [loadRecordings, normalizedMeetingId]);

  const {
    localStream,
    screenStream,
    remoteStreams,
    speakingUsers,
    isMuted,
    isCameraOn,
    isScreenSharing,
    mediaError,
    socketConnected,
    connectedPeersCount,
    toggleMic,
    toggleCamera,
    startScreenShare,
    stopScreenShare,
    sendChatMessage,
    cleanupMediaAndPeers
  } = useWebRTC({
    meetingId: !initializing && !joinError ? normalizedMeetingId : null,
    user,
    isHost,
    meetingPermissions,
    myParticipantPermissions: myParticipant?.permissions,
    onRoomJoined: handleRoomJoined,
    onUserJoined: handleUserJoined,
    onUserLeft: handleUserLeft,
    onParticipantUpdated: handleParticipantUpdated,
    onHandRaise: handleHandRaise,
    onHandLowered: handleHandLowered,
    onHostHandRaiseAlert: handleHostHandRaiseAlert,
    onScreenShareStarted: handleScreenShareStarted,
    onScreenShareStopped: handleScreenShareStopped,
    onPermissionsUpdated: handlePermissionsUpdated,
    onAllMuted: handleAllMuted,
    onRemoved: handleRemoved,
    onMeetingEnded: handleMeetingEnded,
    onFileShared: handleFileShared,
    onRecordingStarted: handleRecordingStarted,
    onRecordingStopped: handleRecordingStopped,
    onChatMessage: addChatMessage
  });

  const handleLeaveMeeting = async () => {
    cleanupMediaAndPeers();
    try {
      await meetingService.leaveMeeting(normalizedMeetingId);
    } catch {
      // Ignore if already ended/left
    }
    navigate('/dashboard', { replace: true });
  };

  const handleEndMeeting = async () => {
    try {
      await meetingService.endMeeting(normalizedMeetingId);
      cleanupMediaAndPeers();
      toast.success('Meeting ended');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(err.message || 'Unable to end meeting');
    }
  };

  const handleTogglePanel = (panelName) => {
    setActivePanel((prev) => (prev === panelName ? null : panelName));
  };

  const handleTogglePin = (targetUserId) => {
    setPinnedUserId((prev) => (prev === targetUserId ? null : targetUserId));
  };

  const tiles = useMemo(() => {
    const remoteByUserId = new Map();
    Object.values(remoteStreams).forEach((entry) => {
      if (entry.userId) {
        remoteByUserId.set(entry.userId, entry);
      }
    });

    const localTile = {
      key: `local-${user?._id}`,
      userId: user?._id,
      stream: isScreenSharing && screenStream ? screenStream : localStream,
      name: user?.name || 'You',
      profilePicture: user?.profilePicture,
      isLocal: true,
      isHost,
      isMuted,
      isCameraOn,
      isScreenSharing,
      isHandRaised: Boolean(myParticipant?.isHandRaised),
      isSpeaking: Boolean(speakingUsers[user?._id])
    };

    const remoteTiles = participants
      .filter((p) => {
        const uid = p.user?._id || p.user;
        return uid && uid !== user?._id;
      })
      .map((p) => {
        const pUser = p.user || {};
        const uid = pUser._id || p.user;
        const streamEntry = (p.socketId && remoteStreams[p.socketId]) || remoteByUserId.get(uid);

        return {
          key: `remote-${p._id}`,
          userId: uid,
          stream: streamEntry?.stream || null,
          name: pUser.name || 'Participant',
          profilePicture: pUser.profilePicture,
          isLocal: false,
          isHost: p.role === 'host',
          isMuted: Boolean(p.isMuted),
          isCameraOn: p.isCameraOn !== false,
          isScreenSharing: Boolean(p.isScreenSharing),
          isHandRaised: Boolean(p.isHandRaised),
          isSpeaking: Boolean(speakingUsers[uid])
        };
      });

    return [localTile, ...remoteTiles];
  }, [
    isCameraOn,
    isHost,
    isMuted,
    isScreenSharing,
    localStream,
    myParticipant?.isHandRaised,
    participants,
    remoteStreams,
    screenStream,
    speakingUsers,
    user?._id,
    user?.name,
    user?.profilePicture
  ]);

  if (initializing) {
    return <Loader fullScreen text="Joining meeting room..." />;
  }

  if (joinError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 text-center text-white">
        <AlertTriangle className="h-12 w-12 text-amber-400" />
        <h1 className="mt-4 text-2xl font-bold">Cannot join meeting</h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">{joinError}</p>
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="mt-6 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const raisedHandsCount = participants.filter((p) => p.isHandRaised).length;
  const micDisabled = !isHost && (!meetingPermissions.allowMic || myParticipant?.permissions?.allowMic === false);
  const cameraDisabled =
    !isHost && (!meetingPermissions.allowCamera || myParticipant?.permissions?.allowCamera === false);
  const screenShareDisabled =
    !isHost &&
    (!meetingPermissions.allowScreenShare || myParticipant?.permissions?.allowScreenShare === false);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-950 text-white">
      {/* Top Meeting Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/90 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-semibold text-white sm:text-base">
            {meeting?.title || 'MeetSpace Room'}
          </h1>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(normalizedMeetingId);
              toast.success('Meeting ID copied');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-300 transition hover:bg-slate-800"
            title="Copy Meeting ID"
          >
            {normalizedMeetingId}
            <Copy className="h-3 w-3 text-slate-400" />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          {isRecordingActive ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600/20 px-2.5 py-1 text-xs font-semibold text-rose-400">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              Recording
            </span>
          ) : null}

          {isHost ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-600/20 px-2.5 py-1 text-xs font-medium text-blue-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Host
            </span>
          ) : null}

          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
              socketConnected
                ? 'bg-emerald-500/15 text-emerald-400'
                : 'bg-amber-500/15 text-amber-300'
            }`}
          >
            {socketConnected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{socketConnected ? 'Live' : 'Reconnecting'}</span>
          </span>
        </div>
      </header>

      {mediaError ? (
        <div className="border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-center text-xs text-amber-200">
          {mediaError}
        </div>
      ) : null}

      {/* Main Content + Side Panel */}
      <div className="relative flex flex-1 overflow-hidden">
        <main className="flex-1 overflow-y-auto p-3 sm:p-4">
          <VideoGrid tiles={tiles} pinnedUserId={pinnedUserId} onTogglePin={handleTogglePin} />
        </main>

        {activePanel ? (
          <aside className="absolute inset-y-0 right-0 z-30 w-full border-l border-slate-800 shadow-2xl sm:w-96 lg:static">
            {activePanel === 'participants' ? (
              <ParticipantsPanel
                meetingId={normalizedMeetingId}
                participants={participants}
                currentUserId={user?._id}
                isHost={isHost}
                onParticipantUpdated={upsertParticipant}
                onParticipantRemoved={removeParticipantById}
                onClose={() => setActivePanel(null)}
              />
            ) : null}

            {activePanel === 'files' ? (
              <FileSharing
                meetingId={normalizedMeetingId}
                files={sharedFiles}
                currentUserId={user?._id}
                isHost={isHost}
                onFilesRefresh={() => loadFiles(normalizedMeetingId)}
                onClose={() => setActivePanel(null)}
              />
            ) : null}

            {activePanel === 'recording' ? (
              <RecordingControls
                meetingId={normalizedMeetingId}
                localStream={localStream}
                screenStream={screenStream}
                remoteStreams={remoteStreams}
                recordings={recordings}
                currentUserId={user?._id}
                isHost={isHost}
                onRecordingsRefresh={() => loadRecordings(normalizedMeetingId)}
                onRecordingActiveChange={setIsRecordingActive}
                onClose={() => setActivePanel(null)}
              />
            ) : null}

            {activePanel === 'chat' ? (
              <ChatPanel
                messages={chatMessages}
                currentUserId={user?._id}
                connectedPeersCount={connectedPeersCount}
                onSendMessage={sendChatMessage}
                onClose={() => setActivePanel(null)}
              />
            ) : null}

            {activePanel === 'host' && isHost ? (
              <HostControls
                meetingId={normalizedMeetingId}
                permissions={meetingPermissions}
                participants={participants}
                onPermissionsChange={setMeetingPermissions}
                onParticipantUpdated={upsertParticipant}
                onParticipantRemoved={removeParticipantById}
                onEndMeeting={handleEndMeeting}
                onClose={() => setActivePanel(null)}
              />
            ) : null}
          </aside>
        ) : null}
      </div>

      {/* Bottom Control Bar */}
      <MeetingControls
        meetingId={normalizedMeetingId}
        isHost={isHost}
        isMuted={isMuted}
        isCameraOn={isCameraOn}
        isScreenSharing={isScreenSharing}
        isHandRaised={Boolean(myParticipant?.isHandRaised)}
        isRecordingActive={isRecordingActive}
        micDisabled={micDisabled}
        cameraDisabled={cameraDisabled}
        screenShareDisabled={screenShareDisabled}
        activePanel={activePanel}
        participantsCount={participants.length}
        raisedHandsCount={raisedHandsCount}
        filesCount={sharedFiles.length}
        chatCount={chatMessages.length}
        onToggleMic={toggleMic}
        onToggleCamera={toggleCamera}
        onStartScreenShare={startScreenShare}
        onStopScreenShare={stopScreenShare}
        onHandStateChange={(raised) =>
          upsertParticipant({
            _id: myParticipant?._id,
            userId: user?._id,
            isHandRaised: raised
          })
        }
        onTogglePanel={handleTogglePanel}
        onLeaveMeeting={handleLeaveMeeting}
      />
    </div>
  );
};

export default MeetingPage;
