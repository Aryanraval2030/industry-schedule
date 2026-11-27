import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { connectSocket, disconnectSocket } from '../socket/socket';
import { useAuth } from '../context/AuthContext';

/**
 * Manage the authenticated Socket.IO lifecycle, connection status, and online users list.
 */
const useSocket = () => {
  const { user, token } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [socketError, setSocketError] = useState(null);
  const [onlineUserIds, setOnlineUserIds] = useState([]);

  useEffect(() => {
    if (!user || !token) {
      disconnectSocket();
      setSocket(null);
      setIsConnected(false);
      setOnlineUserIds([]);
      setSocketError(null);
      return;
    }

    const activeSocket = connectSocket(token);
    setSocket(activeSocket);

    const handleConnect = () => {
      setIsConnected(true);
      setSocketError(null);
    };

    const handleDisconnect = () => {
      setIsConnected(false);
    };

    const handleConnectError = (err) => {
      setIsConnected(false);
      setSocketError(err?.message || 'Real-time connection failed');
    };

    const handleUserOnline = (data) => {
      if (Array.isArray(data?.onlineUsers)) {
        setOnlineUserIds(data.onlineUsers);
      }
    };

    const handleUserOffline = (data) => {
      if (Array.isArray(data?.onlineUsers)) {
        setOnlineUserIds(data.onlineUsers);
      }
    };

    const handleMessageError = (err) => {
      toast.error(err?.message || 'Message delivery error');
    };

    activeSocket.on('connect', handleConnect);
    activeSocket.on('disconnect', handleDisconnect);
    activeSocket.on('connect_error', handleConnectError);
    activeSocket.on('userOnline', handleUserOnline);
    activeSocket.on('userOffline', handleUserOffline);
    activeSocket.on('messageError', handleMessageError);

    if (activeSocket.connected) {
      setIsConnected(true);
    }

    return () => {
      activeSocket.off('connect', handleConnect);
      activeSocket.off('disconnect', handleDisconnect);
      activeSocket.off('connect_error', handleConnectError);
      activeSocket.off('userOnline', handleUserOnline);
      activeSocket.off('userOffline', handleUserOffline);
      activeSocket.off('messageError', handleMessageError);
      disconnectSocket();
      setSocket(null);
      setIsConnected(false);
    };
  }, [user?._id, token]);

  const sendMessage = useCallback(
    (receiverId, text) =>
      new Promise((resolve, reject) => {
        if (!socket || !socket.connected) {
          reject(new Error('Socket is not connected.'));
          return;
        }
        socket.emit('sendMessage', { receiverId, text }, (response) => {
          if (response?.success) {
            resolve(response.message);
          } else {
            reject(new Error(response?.message || 'Failed to send message'));
          }
        });
      }),
    [socket]
  );

  const emitMessageSeen = useCallback(
    (senderId, messageIds) => {
      if (!socket || !socket.connected || !senderId) return;
      const payload =
        Array.isArray(messageIds) && messageIds.length > 0
          ? { senderId, messageIds }
          : { senderId };
      socket.emit('messageSeen', payload);
    },
    [socket]
  );

  return {
    socket,
    isConnected,
    socketError,
    onlineUserIds,
    sendMessage,
    emitMessageSeen,
  };
};

export default useSocket;
