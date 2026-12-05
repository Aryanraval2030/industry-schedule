import { apiDownload, apiRequest } from './api.js';

export const recordingService = {
  startRecording: (meetingId) =>
    apiRequest(`/recordings/meeting/${encodeURIComponent(meetingId)}/start`, {
      method: 'POST'
    }),

  stopRecording: (recordingId) =>
    apiRequest(`/recordings/${recordingId}/stop`, {
      method: 'POST'
    }),

  uploadRecording: (recordingId, blob, filename = `recording-${Date.now()}.webm`) => {
    const formData = new FormData();
    formData.append('recording', blob, filename);
    return apiRequest(`/recordings/${recordingId}/upload`, {
      method: 'POST',
      body: formData
    });
  },

  getRecordingDetails: (recordingId) => apiRequest(`/recordings/${recordingId}`),

  getMeetingRecordings: (meetingId) =>
    apiRequest(`/recordings/meeting/${encodeURIComponent(meetingId)}`),

  downloadRecording: (recordingId, filename = 'meeting-recording.webm') =>
    apiDownload(`/recordings/${recordingId}/download`, filename),

  deleteRecording: (recordingId) =>
    apiRequest(`/recordings/${recordingId}`, {
      method: 'DELETE'
    })
};
