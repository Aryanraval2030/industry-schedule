import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { connectSocket } from '../socket/socket.js';
import { getIceServers } from '../utils/constants.js';
import { participantService } from '../services/participantService.js';

export const useWebRTC = ({
  meetingId,
  user,
  isHost,
  meetingPermissions,
  myParticipantPermissions,
  onRoomJoined,
  onUserJoined,
  onUserLeft,
  onParticipantUpdated,
  onHandRaise,
  onHandLowered,
  onHostHandRaiseAlert,
  onScreenShareStarted,
  onScreenShareStopped,
  onPermissionsUpdated,
  onAllMuted,
  onRemoved,
  onMeetingEnded,
  onFileShared,
  onRecordingStarted,
  onRecordingStopped,
  onChatMessage
}) => {
  const [localStream, setLocalStream] = useState(null);
  const [screenStream, setScreenStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({});
  const [speakingUsers, setSpeakingUsers] = useState({});
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [mediaError, setMediaError] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const [mySocketId, setMySocketId] = useState(null);

  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const peerConnectionsRef = useRef(new Map());
  const dataChannelsRef = useRef(new Map());
  const pendingCandidatesRef = useRef(new Map());
  const socketToUserRef = useRef(new Map());
  const audioContextRef = useRef(null);
  const analysersRef = useRef(new Map());
  const socketRef = useRef(null);

  const callbacksRef = useRef({});
  callbacksRef.current = {
    onRoomJoined,
    onUserJoined,
    onUserLeft,
    onParticipantUpdated,
    onHandRaise,
    onHandLowered,
    onHostHandRaiseAlert,
    onScreenShareStarted,
    onScreenShareStopped,
    onPermissionsUpdated,
    onAllMuted,
    onRemoved,
    onMeetingEnded,
    onFileShared,
    onRecordingStarted,
    onRecordingStopped,
    onChatMessage
  };

  const attachAudioMonitor = useCallback((userId, stream) => {
    if (!userId || !stream || stream.getAudioTracks().length === 0) return;

    try {
      if (!audioContextRef.current) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        audioContextRef.current = new AudioCtx();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      analysersRef.current.set(userId, { analyser, source });
    } catch {
      // Ignore Web Audio errors on unsupported browsers
    }
  }, []);

  const detachAudioMonitor = useCallback((userId) => {
    const entry = analysersRef.current.get(userId);
    if (entry) {
      try {
        entry.source.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      analysersRef.current.delete(userId);
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      if (analysersRef.current.size === 0) return;
      const nextSpeaking = {};
      const dataArray = new Uint8Array(128);

      analysersRef.current.forEach(({ analyser }, uid) => {
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length;
        nextSpeaking[uid] = avg > 18;
      });

      setSpeakingUsers(nextSpeaking);
    }, 250);

    return () => clearInterval(interval);
  }, []);

  const closePeerConnection = useCallback(
    (targetSocketId) => {
      const pc = peerConnectionsRef.current.get(targetSocketId);
      if (pc) {
        pc.ontrack = null;
        pc.onicecandidate = null;
        pc.onconnectionstatechange = null;
        pc.ondatachannel = null;
        pc.close();
        peerConnectionsRef.current.delete(targetSocketId);
      }

      const dc = dataChannelsRef.current.get(targetSocketId);
      if (dc) {
        dc.close();
        dataChannelsRef.current.delete(targetSocketId);
      }

      pendingCandidatesRef.current.delete(targetSocketId);
      const mappedUserId = socketToUserRef.current.get(targetSocketId);
      if (mappedUserId) {
        detachAudioMonitor(mappedUserId);
        socketToUserRef.current.delete(targetSocketId);
      }

      setRemoteStreams((prev) => {
        if (!prev[targetSocketId]) return prev;
        const copy = { ...prev };
        delete copy[targetSocketId];
        return copy;
      });
    },
    [detachAudioMonitor]
  );

  const registerDataChannel = useCallback((targetSocketId, channel) => {
    channel.onopen = () => {
      dataChannelsRef.current.set(targetSocketId, channel);
    };
    channel.onclose = () => {
      dataChannelsRef.current.delete(targetSocketId);
    };
    channel.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);
        callbacksRef.current.onChatMessage?.(parsed);
      } catch {
        // Ignore malformed data channel messages
      }
    };
    dataChannelsRef.current.set(targetSocketId, channel);
  }, []);

  const createPeerConnection = useCallback(
    (targetSocketId, targetUserId, createOfferChannel = false) => {
      if (peerConnectionsRef.current.has(targetSocketId)) {
        return peerConnectionsRef.current.get(targetSocketId);
      }

      if (targetUserId) {
        socketToUserRef.current.set(targetSocketId, targetUserId);
      }

      const pc = new RTCPeerConnection({ iceServers: getIceServers() });
      peerConnectionsRef.current.set(targetSocketId, pc);

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current);
        });
      }

      if (screenStreamRef.current) {
        const screenTrack = screenStreamRef.current.getVideoTracks()[0];
        if (screenTrack) {
          const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (videoSender) {
            videoSender.replaceTrack(screenTrack).catch(() => {});
          }
        }
      }

      if (createOfferChannel) {
        const dc = pc.createDataChannel('meetspace-chat');
        registerDataChannel(targetSocketId, dc);
      } else {
        pc.ondatachannel = (event) => {
          registerDataChannel(targetSocketId, event.channel);
        };
      }

      pc.onicecandidate = (event) => {
        if (event.candidate && socketRef.current) {
          socketRef.current.emit('ice-candidate', {
            meetingId,
            targetSocketId,
            candidate: event.candidate
          });
        }
      };

      pc.ontrack = (event) => {
        const [stream] = event.streams;
        if (!stream) return;

        const uid = targetUserId || socketToUserRef.current.get(targetSocketId);
        if (uid) {
          attachAudioMonitor(uid, stream);
        }

        setRemoteStreams((prev) => ({
          ...prev,
          [targetSocketId]: {
            socketId: targetSocketId,
            userId: uid,
            stream
          }
        }));
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePeerConnection(targetSocketId);
        }
      };

      return pc;
    },
    [attachAudioMonitor, closePeerConnection, meetingId, registerDataChannel]
  );

  const flushPendingCandidates = useCallback(async (targetSocketId, pc) => {
    const queued = pendingCandidatesRef.current.get(targetSocketId) || [];
    pendingCandidatesRef.current.delete(targetSocketId);
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale ICE candidates
      }
    }
  }, []);

  const initiateOffer = useCallback(
    async (targetSocketId, targetUserId) => {
      const pc = createPeerConnection(targetSocketId, targetUserId, true);
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socketRef.current?.emit('offer', {
          meetingId,
          targetSocketId,
          offer: pc.localDescription
        });
      } catch (err) {
        console.error('Failed to create offer:', err);
      }
    },
    [createPeerConnection, meetingId]
  );

  const cleanupMediaAndPeers = useCallback(() => {
    peerConnectionsRef.current.forEach((_, socketId) => {
      closePeerConnection(socketId);
    });
    peerConnectionsRef.current.clear();
    dataChannelsRef.current.clear();

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
      setLocalStream(null);
    }

    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
      setScreenStream(null);
      setIsScreenSharing(false);
    }

    if (user?._id) {
      detachAudioMonitor(user._id);
    }

    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }

    if (socketRef.current && meetingId) {
      socketRef.current.emit('leave-room', { meetingId });
    }
  }, [closePeerConnection, detachAudioMonitor, meetingId, user?._id]);

  useEffect(() => {
    if (!meetingId || !user?._id) return undefined;

    let mounted = true;
    const socket = connectSocket();
    socketRef.current = socket;

    const initMediaAndJoin = async () => {
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: true
        });
        setMediaError('');
      } catch (err) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          setIsCameraOn(false);
          setMediaError('Camera unavailable or denied. Joined with microphone only.');
          toast.warning('Camera unavailable. Joined with audio only.');
        } catch {
          setIsMuted(true);
          setIsCameraOn(false);
          setMediaError('Camera and microphone access denied or unavailable.');
          toast.warning('Camera & mic unavailable. Joined in listen-only mode.');
        }
      }

      if (!mounted) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }

      if (stream) {
        localStreamRef.current = stream;
        setLocalStream(stream);
        setIsMuted(stream.getAudioTracks().every((t) => !t.enabled));
        setIsCameraOn(stream.getVideoTracks().some((t) => t.enabled));
        attachAudioMonitor(user._id, stream);
      }

      const emitJoin = () => {
        setSocketConnected(true);
        setMySocketId(socket.id);
        socket.emit('join-room', { meetingId }, async (ack) => {
          if (!mounted) return;
          if (ack && !ack.success) {
            toast.error(ack.message || 'Unable to join meeting room');
            return;
          }
          const data = ack?.data;
          if (data) {
            callbacksRef.current.onRoomJoined?.(data);
            const existing = data.participants || [];
            for (const p of existing) {
              const pUserId = p.user?._id || p.user;
              if (p.socketId && p.socketId !== socket.id && pUserId !== user._id) {
                await initiateOffer(p.socketId, pUserId);
              }
            }
          }
        });
      };

      if (socket.connected) {
        emitJoin();
      } else {
        socket.once('connect', emitJoin);
      }
    };

    const handleConnect = () => {
      setSocketConnected(true);
      setMySocketId(socket.id);
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleUserJoined = (payload) => {
      if (payload?.socketId && payload?.user?._id) {
        socketToUserRef.current.set(payload.socketId, payload.user._id);
      }
      callbacksRef.current.onUserJoined?.(payload);
    };

    const handleUserLeft = (payload) => {
      if (payload?.socketId) {
        closePeerConnection(payload.socketId);
      }
      callbacksRef.current.onUserLeft?.(payload);
    };

    const handleOffer = async ({ fromSocketId, fromUserId, offer }) => {
      if (!fromSocketId || !offer) return;
      const pc = createPeerConnection(fromSocketId, fromUserId, false);
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        await flushPendingCandidates(fromSocketId, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('answer', {
          meetingId,
          targetSocketId: fromSocketId,
          answer: pc.localDescription
        });
      } catch (err) {
        console.error('Error handling WebRTC offer:', err);
      }
    };

    const handleAnswer = async ({ fromSocketId, answer }) => {
      const pc = peerConnectionsRef.current.get(fromSocketId);
      if (!pc || !answer) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
        await flushPendingCandidates(fromSocketId, pc);
      } catch (err) {
        console.error('Error handling WebRTC answer:', err);
      }
    };

    const handleIceCandidate = async ({ fromSocketId, candidate }) => {
      if (!fromSocketId || !candidate) return;
      const pc = peerConnectionsRef.current.get(fromSocketId);
      if (!pc || !pc.remoteDescription) {
        const existing = pendingCandidatesRef.current.get(fromSocketId) || [];
        pendingCandidatesRef.current.set(fromSocketId, [...existing, candidate]);
        return;
      }
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale ICE candidates
      }
    };

    const handleParticipantUpdated = (payload) => {
      if (payload?.userId === user._id) {
        if (typeof payload.isMuted === 'boolean') {
          localStreamRef.current?.getAudioTracks().forEach((t) => {
            t.enabled = !payload.isMuted;
          });
          setIsMuted(payload.isMuted);
        }
        if (typeof payload.isCameraOn === 'boolean') {
          localStreamRef.current?.getVideoTracks().forEach((t) => {
            t.enabled = payload.isCameraOn;
          });
          setIsCameraOn(payload.isCameraOn);
        }
      }
      callbacksRef.current.onParticipantUpdated?.(payload);
    };

    const handleAllMuted = (payload) => {
      if (!isHost) {
        localStreamRef.current?.getAudioTracks().forEach((t) => {
          t.enabled = false;
        });
        setIsMuted(true);
        toast.info('Host muted all participants');
      }
      callbacksRef.current.onAllMuted?.(payload);
    };

    const handlePermissionsUpdated = (payload) => {
      const perms = payload?.permissions;
      if (perms && !isHost) {
        if (perms.allowMic === false) {
          localStreamRef.current?.getAudioTracks().forEach((t) => {
            t.enabled = false;
          });
          setIsMuted(true);
        }
        if (perms.allowCamera === false) {
          localStreamRef.current?.getVideoTracks().forEach((t) => {
            t.enabled = false;
          });
          setIsCameraOn(false);
        }
        if (perms.allowScreenShare === false && screenStreamRef.current) {
          screenStreamRef.current.getTracks().forEach((t) => t.stop());
          screenStreamRef.current = null;
          setScreenStream(null);
          setIsScreenSharing(false);
        }
      }
      callbacksRef.current.onPermissionsUpdated?.(payload);
    };

    const handleSocketError = (payload) => {
      if (payload?.message) {
        toast.error(payload.message);
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('user-joined', handleUserJoined);
    socket.on('user-left', handleUserLeft);
    socket.on('offer', handleOffer);
    socket.on('answer', handleAnswer);
    socket.on('ice-candidate', handleIceCandidate);
    socket.on('participant-updated', handleParticipantUpdated);
    socket.on('hand-raise', (p) => callbacksRef.current.onHandRaise?.(p));
    socket.on('hand-lowered', (p) => callbacksRef.current.onHandLowered?.(p));
    socket.on('host-hand-raise-notification', (p) => callbacksRef.current.onHostHandRaiseAlert?.(p));
    socket.on('screen-share-started', (p) => callbacksRef.current.onScreenShareStarted?.(p));
    socket.on('screen-share-stopped', (p) => callbacksRef.current.onScreenShareStopped?.(p));
    socket.on('permissions-updated', handlePermissionsUpdated);
    socket.on('all-participants-muted', handleAllMuted);
    socket.on('participant-removed', (p) => callbacksRef.current.onRemoved?.(p));
    socket.on('meeting-ended', (p) => callbacksRef.current.onMeetingEnded?.(p));
    socket.on('file-shared', (p) => callbacksRef.current.onFileShared?.(p));
    socket.on('recording-started', (p) => callbacksRef.current.onRecordingStarted?.(p));
    socket.on('recording-stopped', (p) => callbacksRef.current.onRecordingStopped?.(p));
    socket.on('socket-error', handleSocketError);

    initMediaAndJoin();

    return () => {
      mounted = false;
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('user-joined', handleUserJoined);
      socket.off('user-left', handleUserLeft);
      socket.off('offer', handleOffer);
      socket.off('answer', handleAnswer);
      socket.off('ice-candidate', handleIceCandidate);
      socket.off('participant-updated', handleParticipantUpdated);
      socket.off('hand-raise');
      socket.off('hand-lowered');
      socket.off('host-hand-raise-notification');
      socket.off('screen-share-started');
      socket.off('screen-share-stopped');
      socket.off('permissions-updated', handlePermissionsUpdated);
      socket.off('all-participants-muted', handleAllMuted);
      socket.off('participant-removed');
      socket.off('meeting-ended');
      socket.off('file-shared');
      socket.off('recording-started');
      socket.off('recording-stopped');
      socket.off('socket-error', handleSocketError);
      cleanupMediaAndPeers();
    };
  }, [
    attachAudioMonitor,
    cleanupMediaAndPeers,
    closePeerConnection,
    createPeerConnection,
    flushPendingCandidates,
    initiateOffer,
    isHost,
    meetingId,
    user?._id
  ]);

  const toggleMic = useCallback(async () => {
    const nextMuted = !isMuted;
    const micAllowed =
      isHost ||
      ((meetingPermissions?.allowMic ?? true) && (myParticipantPermissions?.allowMic ?? true));

    if (!nextMuted && !micAllowed) {
      toast.error('Host has disabled microphone access');
      return;
    }

    const audioTracks = localStreamRef.current?.getAudioTracks() || [];
    if (!nextMuted && audioTracks.length === 0) {
      toast.error('No microphone stream available');
      return;
    }

    audioTracks.forEach((track) => {
      track.enabled = !nextMuted;
    });
    setIsMuted(nextMuted);

    socketRef.current?.emit('participant-updated', {
      meetingId,
      isMuted: nextMuted
    });
    try {
      await participantService.updateStatus(meetingId, { isMuted: nextMuted });
    } catch {
      // Handled via socket fallback
    }
  }, [isHost, isMuted, meetingId, meetingPermissions?.allowMic, myParticipantPermissions?.allowMic]);

  const toggleCamera = useCallback(async () => {
    const nextCameraOn = !isCameraOn;
    const camAllowed =
      isHost ||
      ((meetingPermissions?.allowCamera ?? true) && (myParticipantPermissions?.allowCamera ?? true));

    if (nextCameraOn && !camAllowed) {
      toast.error('Host has disabled camera access');
      return;
    }

    const videoTracks = localStreamRef.current?.getVideoTracks() || [];
    if (nextCameraOn && videoTracks.length === 0) {
      toast.error('No camera stream available');
      return;
    }

    videoTracks.forEach((track) => {
      track.enabled = nextCameraOn;
    });
    setIsCameraOn(nextCameraOn);

    socketRef.current?.emit('participant-updated', {
      meetingId,
      isCameraOn: nextCameraOn
    });
    try {
      await participantService.updateStatus(meetingId, { isCameraOn: nextCameraOn });
    } catch {
      // Handled via socket fallback
    }
  }, [
    isCameraOn,
    isHost,
    meetingId,
    meetingPermissions?.allowCamera,
    myParticipantPermissions?.allowCamera
  ]);

  const stopScreenShare = useCallback(async () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
      setScreenStream(null);
    }

    const cameraTrack = localStreamRef.current?.getVideoTracks()[0] || null;
    peerConnectionsRef.current.forEach((pc) => {
      const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (videoSender && cameraTrack) {
        videoSender.replaceTrack(cameraTrack).catch(() => {});
      }
    });

    setIsScreenSharing(false);
    socketRef.current?.emit('screen-share-stopped', { meetingId });
    try {
      await participantService.updateStatus(meetingId, { isScreenSharing: false });
    } catch {
      // Ignore sync errors
    }
  }, [meetingId]);

  const startScreenShare = useCallback(async () => {
    const screenAllowed =
      isHost ||
      ((meetingPermissions?.allowScreenShare ?? true) &&
        (myParticipantPermissions?.allowScreenShare ?? true));

    if (!screenAllowed) {
      toast.error('Host has disabled screen sharing');
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false
      });

      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;

      screenStreamRef.current = displayStream;
      setScreenStream(displayStream);
      setIsScreenSharing(true);

      peerConnectionsRef.current.forEach((pc) => {
        const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (videoSender) {
          videoSender.replaceTrack(screenTrack).catch(() => {});
        } else {
          pc.addTrack(screenTrack, localStreamRef.current || displayStream);
        }
      });

      screenTrack.onended = () => {
        stopScreenShare();
      };

      socketRef.current?.emit('screen-share-started', { meetingId });
      await participantService.updateStatus(meetingId, { isScreenSharing: true }).catch(() => {});
    } catch (err) {
      if (err.name !== 'AbortError' && err.name !== 'NotAllowedError') {
        toast.error('Unable to start screen sharing');
      }
    }
  }, [
    isHost,
    meetingId,
    meetingPermissions?.allowScreenShare,
    myParticipantPermissions?.allowScreenShare,
    stopScreenShare
  ]);

  const sendChatMessage = useCallback(
    (text) => {
      const trimmed = String(text || '').trim();
      if (!trimmed) return false;

      const payload = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        senderId: user?._id,
        senderName: user?.name || 'You',
        text: trimmed,
        timestamp: new Date().toISOString()
      };

      let sentCount = 0;
      dataChannelsRef.current.forEach((dc) => {
        if (dc.readyState === 'open') {
          dc.send(JSON.stringify(payload));
          sentCount += 1;
        }
      });

      callbacksRef.current.onChatMessage?.(payload);
      return sentCount;
    },
    [user?._id, user?.name]
  );

  return {
    localStream,
    screenStream,
    remoteStreams,
    speakingUsers,
    isMuted,
    isCameraOn,
    isScreenSharing,
    mediaError,
    socketConnected,
    mySocketId,
    connectedPeersCount: Object.keys(remoteStreams).length,
    toggleMic,
    toggleCamera,
    startScreenShare,
    stopScreenShare,
    sendChatMessage,
    cleanupMediaAndPeers
  };
};
