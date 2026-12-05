import { createContext, useCallback, useMemo, useState } from 'react';
import { meetingService } from '../services/meetingService.js';
import { fileService } from '../services/fileService.js';
import { recordingService } from '../services/recordingService.js';

export const MeetingContext = createContext(null);

const DEFAULT_PERMISSIONS = {
  allowMic: true,
  allowCamera: true,
  allowScreenShare: true
};

export const MeetingProvider = ({ children }) => {
  const [meeting, setMeeting] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [meetingPermissions, setMeetingPermissions] = useState(DEFAULT_PERMISSIONS);
  const [sharedFiles, setSharedFiles] = useState([]);
  const [recordings, setRecordings] = useState([]);
  const [activePanel, setActivePanel] = useState(null);
  const [pinnedUserId, setPinnedUserId] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);

  const loadFiles = useCallback(async (meetingId) => {
    const res = await fileService.getSharedFiles(meetingId);
    setSharedFiles(res.data?.files || []);
    return res.data?.files || [];
  }, []);

  const loadRecordings = useCallback(async (meetingId) => {
    const res = await recordingService.getMeetingRecordings(meetingId);
    setRecordings(res.data?.recordings || []);
    return res.data?.recordings || [];
  }, []);

  const loadMeetingDetails = useCallback(async (meetingId) => {
    const res = await meetingService.getMeetingDetails(meetingId);
    const mtg = res.data?.meeting || null;
    const active = res.data?.activeParticipants || [];
    setMeeting(mtg);
    setParticipants(active);
    if (mtg?.permissions) {
      setMeetingPermissions(mtg.permissions);
    }
    return { meeting: mtg, activeParticipants: active };
  }, []);

  const upsertParticipant = useCallback((incoming) => {
    if (!incoming) return;
    setParticipants((prev) => {
      const targetUserId = incoming.user?._id || incoming.user || incoming.userId;
      const idx = prev.findIndex((p) => {
        const pUserId = p.user?._id || p.user;
        return p._id === incoming._id || (targetUserId && pUserId === targetUserId);
      });

      if (idx === -1) {
        return [...prev, incoming];
      }

      const next = [...prev];
      next[idx] = {
        ...next[idx],
        ...incoming,
        user: incoming.user || next[idx].user
      };
      return next;
    });
  }, []);

  const removeParticipantById = useCallback((userId, participantId) => {
    setParticipants((prev) =>
      prev.filter((p) => {
        const pUserId = p.user?._id || p.user;
        if (participantId && p._id === participantId) return false;
        if (userId && pUserId === userId) return false;
        return true;
      })
    );
  }, []);

  const addChatMessage = useCallback((msg) => {
    setChatMessages((prev) => [...prev, msg]);
  }, []);

  const resetMeetingState = useCallback(() => {
    setMeeting(null);
    setParticipants([]);
    setMeetingPermissions(DEFAULT_PERMISSIONS);
    setSharedFiles([]);
    setRecordings([]);
    setActivePanel(null);
    setPinnedUserId(null);
    setChatMessages([]);
  }, []);

  const value = useMemo(
    () => ({
      meeting,
      setMeeting,
      participants,
      setParticipants,
      meetingPermissions,
      setMeetingPermissions,
      sharedFiles,
      setSharedFiles,
      recordings,
      setRecordings,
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
    }),
    [
      meeting,
      participants,
      meetingPermissions,
      sharedFiles,
      recordings,
      activePanel,
      pinnedUserId,
      chatMessages,
      addChatMessage,
      loadMeetingDetails,
      loadFiles,
      loadRecordings,
      upsertParticipant,
      removeParticipantById,
      resetMeetingState
    ]
  );

  return <MeetingContext.Provider value={value}>{children}</MeetingContext.Provider>;
};
