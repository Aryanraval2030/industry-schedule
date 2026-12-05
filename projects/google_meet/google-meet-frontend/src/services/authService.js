import { apiRequest } from './api.js';

export const authService = {
  register: (payload) =>
    apiRequest('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuthClear: true
    }),

  login: (payload) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuthClear: true
    }),

  logout: () =>
    apiRequest('/auth/logout', {
      method: 'POST'
    }),

  getCurrentUser: () => apiRequest('/auth/me'),

  changePassword: (payload) =>
    apiRequest('/auth/change-password', {
      method: 'PUT',
      body: payload
    }),

  getProfile: () => apiRequest('/users/profile'),

  updateProfile: (payload) =>
    apiRequest('/users/profile', {
      method: 'PUT',
      body: payload
    }),

  updateProfilePicture: (file) => {
    const formData = new FormData();
    formData.append('profilePicture', file);
    return apiRequest('/users/profile-picture', {
      method: 'PUT',
      body: formData
    });
  },

  getUserById: (userId) => apiRequest(`/users/${userId}`)
};
