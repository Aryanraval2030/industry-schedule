import api from './api';

export const getChatHistory = async (userId) => {
  const { data } = await api.get(`/api/messages/${userId}`);
  return data;
};

export const sendMessageHttp = async (receiverId, text) => {
  const { data } = await api.post(`/api/messages/send/${receiverId}`, { text });
  return data;
};
