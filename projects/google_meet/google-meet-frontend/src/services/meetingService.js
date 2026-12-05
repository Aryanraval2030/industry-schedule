import { apiRequest } from './api.js';

export const meetingService = {
  createMeeting: (payload = {}) =>
    apiRequest('/meetings', {
      method: 'POST',
      body: payload
    }),

  joinMeeting: (meetingId) =>
    apiRequest(`/meetings/${encodeURIComponent(meetingId)}/join`, {
      method: 'POST'
    }),

  getMeetingDetails: (meetingId) =>
    apiRequest(`/meetings/${encodeURIComponent(meetingId)}`),

  getActiveMeetings: () => apiRequest('/meetings/active'),

  getMeetingHistory: () => apiRequest('/meetings/history'),

  leaveMeeting: (meetingId) =>
    apiRequest(`/meetings/${encodeURIComponent(meetingId)}/leave`, {
      method: 'POST'
    }),

  endMeeting: (meetingId) =>
    apiRequest(`/meetings/${encodeURIComponent(meetingId)}/end`, {
      method: 'PUT'
    }),

  deleteMeeting: (meetingId) =>
    apiRequest(`/meetings/${encodeURIComponent(meetingId)}`, {
      method: 'DELETE'
    }),

  getPermissions: (meetingId) =>
    apiRequest(`/permissions/meeting/${encodeURIComponent(meetingId)}`),

  updatePermissions: (meetingId, payload) =>
    apiRequest(`/permissions/meeting/${encodeURIComponent(meetingId)}`, {
      method: 'PATCH',
      body: payload
    }),

  muteAllParticipants: (meetingId) =>
    apiRequest(`/permissions/meeting/${encodeURIComponent(meetingId)}/mute-all`, {
      method: 'PATCH'
    }),

  controlParticipant: (meetingId, participantId, payload) =>
    apiRequest(
      `/permissions/meeting/${encodeURIComponent(meetingId)}/participant/${participantId}`,
      {
        method: 'PATCH',
        body: payload
      }
    ),

  removeParticipantByHost: (meetingId, participantId) =>
    apiRequest(
      `/permissions/meeting/${encodeURIComponent(meetingId)}/participant/${participantId}`,
      {
        method: 'DELETE'
      }
    )
};
