import { apiRequest } from './api.js';

export const participantService = {
  getAllParticipants: (meetingId, status) => {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    return apiRequest(`/participants/meeting/${encodeURIComponent(meetingId)}${query}`);
  },

  getParticipantDetails: (participantId) => apiRequest(`/participants/${participantId}`),

  joinParticipant: (meetingId) =>
    apiRequest(`/participants/meeting/${encodeURIComponent(meetingId)}/join`, {
      method: 'POST'
    }),

  removeParticipant: (meetingId, participantId) =>
    apiRequest(`/participants/meeting/${encodeURIComponent(meetingId)}/${participantId}`, {
      method: 'DELETE'
    }),

  updateStatus: (meetingId, payload) =>
    apiRequest(`/participants/meeting/${encodeURIComponent(meetingId)}/status`, {
      method: 'PATCH',
      body: payload
    }),

  toggleMute: (meetingId, participantId, isMuted) =>
    apiRequest(`/participants/meeting/${encodeURIComponent(meetingId)}/${participantId}/mute`, {
      method: 'PATCH',
      body: { isMuted }
    }),

  toggleCamera: (meetingId, participantId, isCameraOn) =>
    apiRequest(`/participants/meeting/${encodeURIComponent(meetingId)}/${participantId}/camera`, {
      method: 'PATCH',
      body: { isCameraOn }
    }),

  updateLastSeen: (meetingId, isOnline = true) =>
    apiRequest(`/participants/meeting/${encodeURIComponent(meetingId)}/last-seen`, {
      method: 'PATCH',
      body: { isOnline }
    }),

  raiseHand: (meetingId) =>
    apiRequest(`/participants/meeting/${encodeURIComponent(meetingId)}/hand-raise`, {
      method: 'POST'
    }),

  lowerHand: (meetingId, userId) =>
    apiRequest(`/participants/meeting/${encodeURIComponent(meetingId)}/hand-lower`, {
      method: 'POST',
      body: userId ? { userId } : {}
    }),

  getRaisedHands: (meetingId) =>
    apiRequest(`/participants/meeting/${encodeURIComponent(meetingId)}/raised-hands`)
};
