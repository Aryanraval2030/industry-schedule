import api from './api';

export const getAllUsers = async () => {
  const { data } = await api.get('/api/users');
  return data;
};

export const getUserById = async (userId) => {
  const { data } = await api.get(`/api/users/${userId}`);
  return data;
};
