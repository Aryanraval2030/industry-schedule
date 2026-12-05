import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Copy, Trash2, Users, Video } from 'lucide-react';
import { toast } from 'sonner';
import Navbar from '../components/common/Navbar.jsx';
import Sidebar from '../components/common/Sidebar.jsx';
import Loader from '../components/common/Loader.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { meetingService } from '../services/meetingService.js';
import { formatDateTime } from '../utils/formatDate.js';

export const MeetingHistoryPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [meetings, setMeetings] = useState([]);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await meetingService.getMeetingHistory();
      setMeetings(res.data?.meetings || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load meeting history');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleDelete = async (meetingId) => {
    try {
      await meetingService.deleteMeeting(meetingId);
      setMeetings((prev) => prev.filter((m) => m.meetingId !== meetingId));
      toast.success('Meeting deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete meeting');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar onToggleSidebar={() => setSidebarOpen(true)} />

      <div className="flex flex-1">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <main className="flex-1 px-4 py-8 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-5xl">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Meeting History</h1>
                <p className="mt-1 text-sm text-slate-500">
                  All meetings you hosted or joined in MeetSpace.
                </p>
              </div>
            </div>

            {loading ? (
              <Loader text="Fetching meeting history..." />
            ) : meetings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <Video className="mx-auto h-10 w-10 text-slate-300" />
                <h3 className="mt-3 text-base font-semibold text-slate-800">No meetings yet</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Create or join a meeting from your dashboard to get started.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {meetings.map((mtg) => {
                  const hostId = mtg.host?._id || mtg.host;
                  const isHost = hostId === user?._id;
                  return (
                    <div
                      key={mtg._id}
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h2 className="text-base font-semibold text-slate-900">{mtg.title}</h2>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                              mtg.status === 'active'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {mtg.status}
                          </span>
                          {isHost ? (
                            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                              Host
                            </span>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(mtg.meetingId);
                              toast.success('Meeting ID copied');
                            }}
                            className="inline-flex items-center gap-1 font-mono text-slate-700 hover:text-blue-600"
                          >
                            {mtg.meetingId}
                            <Copy className="h-3 w-3" />
                          </button>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            Started: {formatDateTime(mtg.startTime || mtg.createdAt)}
                          </span>
                          {mtg.endTime ? (
                            <span>Ended: {formatDateTime(mtg.endTime)}</span>
                          ) : null}
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            {mtg.participants?.length || 1} participant(s)
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        {mtg.status !== 'ended' ? (
                          <button
                            type="button"
                            onClick={() => navigate(`/meeting/${mtg.meetingId}`)}
                            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
                          >
                            Join Room
                          </button>
                        ) : null}
                        {isHost ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(mtg.meetingId)}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default MeetingHistoryPage;
