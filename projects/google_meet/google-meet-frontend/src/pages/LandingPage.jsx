import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  FileUp,
  Hand,
  MonitorUp,
  Radio,
  ShieldCheck,
  Video
} from 'lucide-react';
import { toast } from 'sonner';
import Navbar from '../components/common/Navbar.jsx';
import Modal from '../components/common/Modal.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { meetingService } from '../services/meetingService.js';

const FEATURES = [
  {
    icon: Video,
    title: 'Crystal-Clear WebRTC Video',
    description: 'Low-latency peer-to-peer audio and video powered by WebRTC and Socket.IO signaling.'
  },
  {
    icon: MonitorUp,
    title: 'Instant Screen Sharing',
    description: 'Present slides, live demos, or code walkthroughs to every participant in one click.'
  },
  {
    icon: ShieldCheck,
    title: 'Granular Host Controls',
    description: 'Manage mic, camera, and screen share permissions across the room or per participant.'
  },
  {
    icon: FileUp,
    title: 'Secure File Sharing',
    description: 'Upload and share documents directly inside the meeting room with participant-only access.'
  },
  {
    icon: Radio,
    title: 'Session Recording',
    description: 'Record mixed meeting audio and video in-browser and save recordings directly to the server.'
  },
  {
    icon: Hand,
    title: 'Real-Time Hand Raise',
    description: 'Keep discussions organized with instant hand-raise queues and live host notifications.'
  }
];

export const LandingPage = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [joinOpen, setJoinOpen] = useState(false);
  const [meetingCode, setMeetingCode] = useState('');
  const [joining, setJoining] = useState(false);

  const handleJoinSubmit = async (e) => {
    e.preventDefault();
    const trimmed = meetingCode.trim().toLowerCase();
    if (!trimmed) {
      toast.error('Please enter a meeting ID');
      return;
    }

    if (!isAuthenticated) {
      toast.info('Please sign in to join a meeting');
      navigate('/login', { state: { from: { pathname: `/meeting/${trimmed}` } } });
      return;
    }

    setJoining(true);
    try {
      await meetingService.joinMeeting(trimmed);
      setJoinOpen(false);
      navigate(`/meeting/${trimmed}`);
    } catch (error) {
      toast.error(error.message || 'Unable to join meeting');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar />

      <main className="flex-1">
        <section className="relative overflow-hidden bg-gradient-to-b from-white via-blue-50/40 to-slate-50 py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-blue-700">
                Real-Time Collaboration Platform
              </div>
              <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl">
                Video meetings made simple.
              </h1>
              <p className="mt-6 text-lg leading-relaxed text-slate-600 sm:text-xl">
                Host secure, high-definition video calls with screen sharing, live file exchange,
                session recording, and real-time host moderation in MeetSpace.
              </p>

              <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
                <Link
                  to={isAuthenticated ? '/dashboard' : '/register'}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 sm:w-auto"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setJoinOpen(true)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-7 py-3.5 text-base font-semibold text-slate-800 shadow-sm transition hover:bg-slate-100 sm:w-auto"
                >
                  <Video className="h-4 w-4 text-blue-600" />
                  Join Meeting
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Everything your team needs to collaborate
              </h2>
              <p className="mt-3 text-base text-slate-600">
                Built with real WebRTC peer connections, Socket.IO signaling, and role-based room controls.
              </p>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, description }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-sm text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p className="font-medium text-slate-700">MeetSpace</p>
          <p>Built with React, WebRTC, Socket.IO, Express, and MongoDB.</p>
        </div>
      </footer>

      <Modal isOpen={joinOpen} onClose={() => setJoinOpen(false)} title="Join a Meeting">
        <form onSubmit={handleJoinSubmit} className="space-y-4">
          <div>
            <label htmlFor="landing-meeting-id" className="block text-sm font-medium text-slate-700">
              Meeting ID
            </label>
            <input
              id="landing-meeting-id"
              type="text"
              value={meetingCode}
              onChange={(e) => setMeetingCode(e.target.value)}
              placeholder="e.g. a1b-2c3d-4e5"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setJoinOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={joining}
              className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {joining ? 'Joining...' : 'Join Now'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default LandingPage;
