import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Copy,
  History,
  Plus,
  Users,
  Video
} from 'lucide-react';
import { toast } from 'sonner';
import Navbar from '../components/common/Navbar.jsx';
import Sidebar from '../components/common/Sidebar.jsx';
import Loader from '../components/common/Loader.jsx';
import Modal from '../components/common/Modal.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { meetingService } from '../services/meetingService.js';
import { MEETING_ID_REGEX, resolveAssetUrl } from '../utils/constants.js';
import { formatDateTime } from '../utils/formatDate.js';

export const DashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeMeetings, setActiveMeetings] = useState([]);
  const [recentHistory, setRecentHistory] = useState([]);

  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [meetingTitle, setMeetingTitle] = useState('');
  const [creating, setCreating] = useState(false);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const [activeRes, historyRes] = await Promise.all([
        meetingService.getActiveMeetings(),
        meetingService.getMeetingHistory()
      ]);
      setActiveMeetings(activeRes.data?.meetings || []);
      setRecentHistory((historyRes.data?.meetings || []).slice(0, 5));
    } catch (err) {
      toast.error(err.message || 'Failed to load dashboard meetings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleCreateMeeting = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await meetingService.createMeeting({
        title: meetingTitle.trim() || 'Instant Meeting',
        status: 'active'
      });
      const created = res.data?.meeting;
      if (!created?.meetingId) {
        throw new Error('Meeting ID not returned by server');
      }
      toast.success(`Meeting ${created.meetingId} created`);
      setCreateOpen(false);
      setMeetingTitle('');
      navigate(`/meeting/${created.meetingId}`);
    } catch (err) {
      toast.error(err.message || 'Failed to create meeting');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinMeeting = async (e) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toLowerCase();
    if (!cleaned) {
      toast.error('Please enter a Meeting ID');
      return;
    }
    if (!MEETING_ID_REGEX.test(cleaned) && cleaned.length < 6) {
      toast.error('Invalid Meeting ID format (example: a1b-2c3d-4e5)');
      return;
    }

    setJoining(true);
    try {
      await meetingService.joinMeeting(cleaned);
      navigate(`/meeting/${cleaned}`);
    } catch (err) {
      toast.error(err.message || 'Could not join meeting');
    } finally {
      setJoining(false);
    }
  };

  const handleCopyId = (id) => {
    navigator.clipboard?.writeText(id);
    toast.success('Meeting ID copied');
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar onToggleSidebar={() => setSidebarOpen(true)} />

      <div className="flex flex-1">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <main className="flex-1 px-4 py-8 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl space-y-8">
            {/* Welcome & Profile Summary */}
            <div className="flex flex-col justify-between gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                {user?.profilePicture ? (
                  <img
                    src={resolveAssetUrl(user.profilePicture)}
                    alt={user.name}
                    className="h-14 w-14 rounded-2xl object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-xl font-bold text-white">
                    {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                )}
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">
                    Welcome back, {user?.name?.split(' ')[0] || 'there'}
                  </h1>
                  <p className="text-sm text-slate-500">{user?.email}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                >
                  <Plus className="h-4 w-4" />
                  New Meeting
                </button>
                <Link
                  to="/profile"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Edit Profile
                </Link>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Video className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">Start an Instant Meeting</h2>
                    <p className="text-xs text-slate-500">Generate a unique room ID and invite participants</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                  <Plus className="h-4 w-4" />
                  Create New Meeting
                </button>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <ArrowRight className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">Join with Meeting ID</h2>
                    <p className="text-xs text-slate-500">Enter a code like a1b-2c3d-4e5 to enter the room</p>
                  </div>
                </div>
                <form onSubmit={handleJoinMeeting} className="mt-5 flex gap-2.5">
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    placeholder="Enter meeting ID"
                    className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                  />
                  <button
                    type="submit"
                    disabled={joining}
                    className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                  >
                    {joining ? 'Joining...' : 'Join'}
                  </button>
                </form>
              </div>
            </div>

            {loading ? (
              <Loader text="Loading your meetings..." />
            ) : (
              <div className="grid gap-6 lg:grid-cols-2">
                {/* Active Meetings */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                      Active Meetings
                    </h2>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                      {activeMeetings.length}
                    </span>
                  </div>

                  {activeMeetings.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center">
                      <p className="text-sm text-slate-500">No active meetings right now.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {activeMeetings.map((mtg) => (
                        <div
                          key={mtg._id}
                          className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center"
                        >
                          <div>
                            <h3 className="font-semibold text-slate-900">{mtg.title}</h3>
                            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                              <button
                                type="button"
                                onClick={() => handleCopyId(mtg.meetingId)}
                                className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-mono text-slate-700 hover:bg-slate-200"
                              >
                                {mtg.meetingId}
                                <Copy className="h-3 w-3" />
                              </button>
                              <span className="inline-flex items-center gap-1">
                                <Users className="h-3.5 w-3.5" />
                                {mtg.participants?.length || 1}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate(`/meeting/${mtg.meetingId}`)}
                            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
                          >
                            Rejoin
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Recent History */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                      <History className="h-4 w-4 text-slate-500" />
                      Recent Meetings
                    </h2>
                    <Link to="/history" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
                      View All
                    </Link>
                  </div>

                  {recentHistory.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center">
                      <p className="text-sm text-slate-500">Your meeting history will appear here.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {recentHistory.map((mtg) => (
                        <div
                          key={mtg._id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">{mtg.title}</p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                              <Calendar className="h-3.5 w-3.5" />
                              {formatDateTime(mtg.startTime || mtg.createdAt)}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                              mtg.status === 'active'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {mtg.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        </main>
      </div>

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create New Meeting">
        <form onSubmit={handleCreateMeeting} className="space-y-4">
          <div>
            <label htmlFor="meeting-title" className="block text-sm font-medium text-slate-700">
              Meeting Title
            </label>
            <input
              id="meeting-title"
              type="text"
              value={meetingTitle}
              onChange={(e) => setMeetingTitle(e.target.value)}
              placeholder="e.g. Weekly Engineering Sync"
              maxLength={150}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {creating ? 'Creating...' : 'Create & Enter Room'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default DashboardPage;
