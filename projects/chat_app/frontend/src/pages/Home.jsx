import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import useSocket from '../hooks/useSocket';
import { getAllUsers, getUserById } from '../services/userService';
import { getChatHistory, sendMessageHttp } from '../services/messageService';
import Sidebar from '../components/Sidebar';
import ChatWindow from '../components/ChatWindow';
import Profile from '../components/Profile';

const sortUsersList = (list) =>
  [...list].sort((a, b) => {
    if (a.isOnline !== b.isOnline) {
      return a.isOnline ? -1 : 1;
    }
    return (a.name || '').localeCompare(b.name || '');
  });

const Home = ({ darkMode, onToggleTheme }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const {
    socket,
    isConnected,
    onlineUserIds,
    sendMessage: sendSocketMessage,
    emitMessageSeen,
  } = useSocket();

  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [profileModal, setProfileModal] = useState(null); // { user, isSelf }

  const selectedUserRef = useRef(null);
  selectedUserRef.current = selectedUser;

  const fetchUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await getAllUsers();
      if (res?.success && Array.isArray(res.users)) {
        setUsers(sortUsersList(res.users));
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load contacts.');
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Synchronize online status whenever onlineUserIds changes from Socket.IO
  useEffect(() => {
    if (!onlineUserIds || onlineUserIds.length === 0) return;
    const onlineSet = new Set(onlineUserIds);

    setUsers((prev) =>
      sortUsersList(
        prev.map((u) => ({
          ...u,
          isOnline: onlineSet.has(u._id),
        }))
      )
    );

    setSelectedUser((prev) =>
      prev ? { ...prev, isOnline: onlineSet.has(prev._id) } : prev
    );
  }, [onlineUserIds]);

  // Subscribe to real-time Socket.IO events
  useEffect(() => {
    if (!socket || !user) return;

    const handleUserOnline = async (data) => {
      const onlineSet = new Set(data?.onlineUsers || []);
      let foundInList = false;

      setUsers((prev) => {
        const updated = prev.map((u) => {
          if (u._id === data?.userId) foundInList = true;
          return {
            ...u,
            isOnline: onlineSet.size > 0 ? onlineSet.has(u._id) : u._id === data?.userId ? true : u.isOnline,
          };
        });
        return sortUsersList(updated);
      });

      if (data?.userId && data.userId !== user._id && !foundInList) {
        try {
          const res = await getUserById(data.userId);
          if (res?.success && res?.user) {
            setUsers((prev) => {
              if (prev.some((u) => u._id === res.user._id)) return prev;
              return sortUsersList([...prev, { ...res.user, isOnline: true }]);
            });
          }
        } catch {
          // Ignore transient lookup failure
        }
      }

      setSelectedUser((prev) =>
        prev && (prev._id === data?.userId || onlineSet.has(prev._id))
          ? { ...prev, isOnline: true }
          : prev
      );
    };

    const handleUserOffline = (data) => {
      const offlineId = data?.userId;
      if (!offlineId) return;

      setUsers((prev) =>
        sortUsersList(
          prev.map((u) =>
            u._id === offlineId
              ? { ...u, isOnline: false, lastSeen: data.lastSeen || new Date().toISOString() }
              : u
          )
        )
      );

      setSelectedUser((prev) =>
        prev && prev._id === offlineId
          ? { ...prev, isOnline: false, lastSeen: data.lastSeen || new Date().toISOString() }
          : prev
      );
    };

    const handleReceiveMessage = (incomingMessage) => {
      if (!incomingMessage?._id) return;

      const activeContact = selectedUserRef.current;
      const isFromActiveChat =
        activeContact && incomingMessage.sender === activeContact._id;

      if (isFromActiveChat) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === incomingMessage._id)) {
            return prev;
          }
          return [...prev, incomingMessage];
        });

        // Acknowledge seen immediately because receiver has this chat open
        emitMessageSeen(incomingMessage.sender, [incomingMessage._id]);
      } else if (incomingMessage.sender !== user._id) {
        setUnreadCounts((prev) => ({
          ...prev,
          [incomingMessage.sender]: (prev[incomingMessage.sender] || 0) + 1,
        }));
      }
    };

    const handleMessageSeen = (data) => {
      if (!data?.seenBy) return;
      const seenIds = Array.isArray(data.messageIds) ? data.messageIds : null;

      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.sender !== user._id || msg.receiver !== data.seenBy) {
            return msg;
          }
          if (seenIds && seenIds.length > 0) {
            return seenIds.includes(msg._id) ? { ...msg, isSeen: true } : msg;
          }
          return { ...msg, isSeen: true };
        })
      );
    };

    socket.on('userOnline', handleUserOnline);
    socket.on('userOffline', handleUserOffline);
    socket.on('receiveMessage', handleReceiveMessage);
    socket.on('messageSeen', handleMessageSeen);

    return () => {
      socket.off('userOnline', handleUserOnline);
      socket.off('userOffline', handleUserOffline);
      socket.off('receiveMessage', handleReceiveMessage);
      socket.off('messageSeen', handleMessageSeen);
    };
  }, [socket, user, emitMessageSeen]);

  // Load chat history whenever a user is selected
  useEffect(() => {
    if (!selectedUser?._id) {
      setMessages([]);
      return;
    }

    let cancelled = false;
    const targetUserId = selectedUser._id;

    const loadHistory = async () => {
      setLoadingMessages(true);
      try {
        const res = await getChatHistory(targetUserId);
        if (!cancelled && res?.success && Array.isArray(res.messages)) {
          setMessages(res.messages);
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(err.message || 'Failed to load chat history.');
        }
      } finally {
        if (!cancelled) {
          setLoadingMessages(false);
        }
      }
    };

    loadHistory();

    return () => {
      cancelled = true;
    };
  }, [selectedUser?._id]);

  const handleSelectUser = useCallback((contact) => {
    setSelectedUser(contact);
    setUnreadCounts((prev) => {
      if (!prev[contact._id]) return prev;
      const next = { ...prev };
      delete next[contact._id];
      return next;
    });
  }, []);

  const handleSendMessage = useCallback(
    async (text) => {
      const recipient = selectedUserRef.current;
      if (!recipient?._id) return false;

      setSendingMessage(true);
      try {
        let savedMessage = null;

        if (isConnected) {
          savedMessage = await sendSocketMessage(recipient._id, text);
        } else {
          const res = await sendMessageHttp(recipient._id, text);
          savedMessage = res?.data;
        }

        if (savedMessage?._id) {
          setMessages((prev) => {
            if (prev.some((m) => m._id === savedMessage._id)) {
              return prev;
            }
            return [...prev, savedMessage];
          });
        }
        return true;
      } catch (err) {
        toast.error(err.message || 'Could not send message.');
        return false;
      } finally {
        setSendingMessage(false);
      }
    },
    [isConnected, sendSocketMessage]
  );

  const handleLogout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await logout();
      toast.info('Signed out successfully.');
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(err.message || 'Error signing out.');
    } finally {
      setLoggingOut(false);
    }
  }, [logout, navigate]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q)
    );
  }, [users, searchQuery]);

  return (
    <div className="h-screen w-screen overflow-hidden bg-slate-200 dark:bg-chat-darkBg flex">
      <div className="w-full h-full flex bg-white dark:bg-chat-darkPanel overflow-hidden">
        {/* Left Sidebar: visible on desktop always; on mobile only when no chat is open */}
        <div
          className={`${
            selectedUser ? 'hidden md:flex' : 'flex'
          } w-full md:w-[340px] lg:w-[380px] shrink-0 h-full`}
        >
          <Sidebar
            user={user}
            users={filteredUsers}
            selectedUserId={selectedUser?._id}
            onSelectUser={handleSelectUser}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            loadingUsers={loadingUsers}
            isConnected={isConnected}
            darkMode={darkMode}
            onToggleTheme={onToggleTheme}
            onOpenProfile={() => setProfileModal({ user, isSelf: true })}
            onLogout={handleLogout}
            loggingOut={loggingOut}
            unreadCounts={unreadCounts}
          />
        </div>

        {/* Right Chat Area: visible on desktop always; on mobile only when a chat is selected */}
        <div
          className={`${
            selectedUser ? 'flex' : 'hidden md:flex'
          } flex-1 h-full min-w-0`}
        >
          <ChatWindow
            currentUser={user}
            selectedUser={selectedUser}
            messages={messages}
            loadingMessages={loadingMessages}
            sendingMessage={sendingMessage}
            isConnected={isConnected}
            onSendMessage={handleSendMessage}
            onBack={() => setSelectedUser(null)}
            onOpenContactProfile={() =>
              selectedUser && setProfileModal({ user: selectedUser, isSelf: false })
            }
          />
        </div>
      </div>

      {profileModal && (
        <Profile
          profileUser={profileModal.user}
          isSelf={profileModal.isSelf}
          onClose={() => setProfileModal(null)}
        />
      )}
    </div>
  );
};

export default Home;
