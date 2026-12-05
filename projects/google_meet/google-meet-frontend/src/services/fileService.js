import { apiDownload, apiRequest } from './api.js';

export const fileService = {
  uploadFile: (meetingId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest(`/files/meeting/${encodeURIComponent(meetingId)}/upload`, {
      method: 'POST',
      body: formData
    });
  },

  getSharedFiles: (meetingId) =>
    apiRequest(`/files/meeting/${encodeURIComponent(meetingId)}`),

  downloadFile: (fileId, originalName) =>
    apiDownload(`/files/${fileId}/download`, originalName),

  deleteFile: (fileId) =>
    apiRequest(`/files/${fileId}`, {
      method: 'DELETE'
    })
};
