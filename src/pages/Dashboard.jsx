import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import API from '../services/api';
import {
  Video,
  Plus,
  Keyboard,
  Calendar,
  History,
  Settings,
  User,
  LogOut,
  Copy,
  Check,
  ArrowRight,
  ExternalLink,
  Clock,
  Clock3,
} from 'lucide-react';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [meetingHistory, setMeetingHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [joinId, setJoinId] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Update clock every minute
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Fetch meeting history
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const response = await API.get('/meetings/history');
        if (response.data?.success) {
          setMeetingHistory(response.data.data);
        }
      } catch (err) {
        console.error('Failed to load meeting history:', err);
      } finally {
        setLoadingHistory(false);
      }
    };
    fetchHistory();
  }, []);

  // Create a new quick meeting
  const handleCreateMeeting = async () => {
    try {
      const response = await API.post('/meetings', { title: `${user.name}'s Meeting` });
      if (response.data?.success) {
        const { meetingId } = response.data.data;
        // Direct route to lobby
        navigate(`/lobby/${meetingId}`);
      }
    } catch (err) {
      console.error('Error creating meeting:', err);
      alert('Failed to initialize meeting. Please try again.');
    }
  };

  // Join an existing meeting
  const handleJoinMeeting = (e) => {
    e.preventDefault();
    if (!joinId.trim()) return;

    // Extract meetingId if full URL is entered
    let id = joinId.trim();
    if (id.includes('/lobby/')) {
      id = id.split('/lobby/')[1];
    } else if (id.includes('/meeting/')) {
      id = id.split('/meeting/')[1];
    } else if (id.startsWith('http')) {
      // Parse last segment
      id = id.split('/').pop();
    }

    // Standardize ID format (strip whitespace)
    id = id.replace(/\s+/g, '');
    if (id) {
      navigate(`/lobby/${id}`);
    }
  };

  const copyToClipboard = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedId(idx);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formattedDate = currentTime.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const formattedTime = currentTime.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  // Calculate some stats for modern cards
  const totalMeetings = meetingHistory.length;
  const hostedMeetings = meetingHistory.filter((m) => m.host._id === user._id).length;

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Sidebar navigation */}
      <aside className="w-full md:w-64 bg-sidebar border-r border-gray-800 flex flex-col justify-between p-6 md:sticky md:top-0 md:h-screen">
        <div className="space-y-8">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-tr from-accent-500 to-indigo-500 rounded-xl flex items-center justify-center shadow-lg shadow-accent-500/20">
              <Video className="w-6 h-6 text-white" />
            </div>
            <span className="font-bold text-lg bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">
              SBS Meeting
            </span>
          </div>

          {/* User profile brief card */}
          <div className="flex items-center gap-3 p-3 bg-dark-900/50 rounded-xl border border-gray-800/60">
            <div className="w-10 h-10 rounded-full border border-accent-500/30 overflow-hidden bg-dark-800 shrink-0">
              {user.avatar ? (
                <img
                  src={user.avatar.startsWith('http') ? user.avatar : `http://localhost:5000${user.avatar}`}
                  alt={user.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-bold text-accent-500 bg-dark-800 uppercase">
                  {user.name.slice(0, 2)}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-semibold truncate text-gray-200">{user.name}</h4>
              <p className="text-xs text-gray-500 truncate">{user.email}</p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1">
            <Link
              to="/"
              className="flex items-center gap-3 px-4 py-3 rounded-xl bg-accent-500/10 text-accent-400 font-medium transition-colors"
            >
              <Video className="w-5 h-5" />
              <span>Conferences</span>
            </Link>
            <Link
              to="/profile"
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-gray-400 hover:text-gray-200 hover:bg-gray-800/40 font-medium transition-all"
            >
              <User className="w-5 h-5" />
              <span>My Profile</span>
            </Link>
            <Link
              to="/settings"
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-gray-400 hover:text-gray-200 hover:bg-gray-800/40 font-medium transition-all"
            >
              <Settings className="w-5 h-5" />
              <span>Settings</span>
            </Link>
          </nav>
        </div>

        {/* Logout bottom */}
        <button
          onClick={logout}
          className="flex items-center gap-3 px-4 py-3 rounded-xl text-red-400 hover:text-red-300 hover:bg-red-950/20 font-medium transition-all cursor-pointer w-full mt-8"
        >
          <LogOut className="w-5 h-5" />
          <span>Sign Out</span>
        </button>
      </aside>

      {/* Main Dashboard body */}
      <main className="flex-1 p-6 md:p-10 space-y-8 overflow-y-auto">
        {/* Banner with welcome header and clock */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 glass-panel rounded-3xl p-8 flex flex-col justify-between relative overflow-hidden bg-gradient-to-br from-indigo-950/30 to-dark-900 border-accent-500/10">
            <div className="absolute top-0 right-0 w-64 h-64 bg-accent-500/5 rounded-full blur-3xl"></div>
            <div>
              <span className="text-xs font-bold text-accent-400 uppercase tracking-widest bg-accent-500/10 px-3 py-1.5 rounded-full border border-accent-500/10">
                Workspace Active
              </span>
              <h2 className="text-3xl font-extrabold text-white mt-4 tracking-tight">
                Hello, {user.name.split(' ')[0]}!
              </h2>
              <p className="text-gray-400 text-sm mt-2 max-w-md leading-relaxed">
                Start or join a high-definition meeting instantly. Experience crystal clear WebRTC connections and encrypted real-time chat.
              </p>
            </div>
            <div className="flex gap-4 mt-6">
              <div className="px-4 py-2 bg-dark-900/60 border border-gray-800 rounded-2xl">
                <span className="block text-xs text-gray-500 uppercase">Meetings Joined</span>
                <span className="text-xl font-bold text-gray-200">{totalMeetings}</span>
              </div>
              <div className="px-4 py-2 bg-dark-900/60 border border-gray-800 rounded-2xl">
                <span className="block text-xs text-gray-500 uppercase">Meetings Hosted</span>
                <span className="text-xl font-bold text-gray-200">{hostedMeetings}</span>
              </div>
            </div>
          </div>

          {/* Time widget */}
          <div className="glass-panel rounded-3xl p-8 flex flex-col justify-between bg-gradient-to-tr from-dark-900 to-indigo-950/20 border-accent-500/10">
            <div className="flex justify-between items-start">
              <Clock3 className="w-8 h-8 text-accent-400" />
              <span className="text-xs text-gray-500 font-medium">Local Time</span>
            </div>
            <div className="my-4">
              <span className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">
                {formattedTime}
              </span>
              <span className="block text-sm text-gray-400 font-medium mt-1">{formattedDate}</span>
            </div>
          </div>
        </div>

        {/* Meeting controls panel */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Create Button Container */}
          <div className="glass-card rounded-2xl p-6 flex flex-col justify-between group">
            <div className="space-y-4">
              <div className="w-12 h-12 bg-accent-500/10 rounded-xl border border-accent-500/20 flex items-center justify-center text-accent-400 group-hover:scale-110 transition-transform">
                <Plus className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-200">Start a New Meeting</h3>
                <p className="text-sm text-gray-400 mt-1">Host an instant conference room and share links with friends.</p>
              </div>
            </div>
            <button
              onClick={handleCreateMeeting}
              className="mt-6 w-full py-3 bg-gradient-to-r from-accent-600 to-accent-500 hover:from-accent-500 hover:to-accent-400 text-white font-medium rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-accent-500/5 group-hover:shadow-accent-500/15 transition-all"
            >
              <span>Create Room</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Join Form Container */}
          <div className="glass-card rounded-2xl p-6 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="w-12 h-12 bg-indigo-500/10 rounded-xl border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                <Keyboard className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-200">Join via Code or Link</h3>
                <p className="text-sm text-gray-400 mt-1">Enter a meeting ID (e.g. abc-defg-hij) or shared link to enter lobby.</p>
              </div>
            </div>
            <form onSubmit={handleJoinMeeting} className="mt-6 flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={joinId}
                onChange={(e) => setJoinId(e.target.value)}
                placeholder="abc-defg-hij"
                className="flex-1 px-4 py-3 rounded-xl glass-input text-sm"
              />
              <button
                type="submit"
                disabled={!joinId.trim()}
                className="py-3 px-6 bg-gray-800 hover:bg-gray-700 text-gray-200 font-medium rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50 disabled:pointer-events-none"
              >
                <span>Join</span>
              </button>
            </form>
          </div>
        </div>

        {/* History & Recents */}
        <div className="glass-panel rounded-2xl p-6 md:p-8 space-y-6">
          <div className="flex items-center gap-3 border-b border-gray-800/80 pb-4 justify-between">
            <div className="flex items-center gap-3">
              <History className="w-5 h-5 text-accent-400" />
              <h3 className="text-lg font-bold text-gray-200">Recent & Historical Meetings</h3>
            </div>
            <span className="text-xs text-gray-500">Persisted in MongoDB</span>
          </div>

          {loadingHistory ? (
            <div className="py-12 flex flex-col items-center gap-2">
              <div className="w-8 h-8 border-2 border-accent-500 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-xs text-gray-500">Loading meeting history...</span>
            </div>
          ) : meetingHistory.length === 0 ? (
            <div className="py-16 text-center text-gray-500 border border-dashed border-gray-800 rounded-xl space-y-2">
              <Video className="w-10 h-10 mx-auto opacity-30" />
              <p className="text-sm">No meeting history found</p>
              <p className="text-xs">Create or join a meeting to populate logs here.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-gray-800 text-gray-400 font-medium text-xs uppercase tracking-wider">
                    <th className="py-3 px-4">Meeting Title</th>
                    <th className="py-3 px-4">Meeting ID</th>
                    <th className="py-3 px-4">Host</th>
                    <th className="py-3 px-4">Date & Time</th>
                    <th className="py-3 px-4">Participants</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/40">
                  {meetingHistory.map((meeting, index) => {
                    const isUserHost = meeting.host._id === user._id;
                    const dateObj = new Date(meeting.createdAt);
                    const localDateTime = dateObj.toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                    return (
                      <tr key={meeting._id} className="hover:bg-dark-900/30 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-gray-200">
                          {meeting.title}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-accent-400">
                          {meeting.meetingId}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`px-2 py-0.5 rounded-md text-xs font-semibold ${isUserHost ? 'bg-accent-500/10 text-accent-400 border border-accent-500/20' : 'bg-gray-800 text-gray-400'}`}>
                            {isUserHost ? 'Hosted by Me' : meeting.host.name}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-gray-400">
                          {localDateTime}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-gray-400">
                          {meeting.participants.length} users
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2">
                          <button
                            onClick={() => copyToClipboard(meeting.meetingId, index)}
                            className="p-1.5 hover:bg-gray-800 rounded-lg text-gray-400 hover:text-gray-200 transition-colors cursor-pointer inline-flex items-center justify-center"
                            title="Copy Meeting ID"
                          >
                            {copiedId === index ? (
                              <Check className="w-4 h-4 text-green-400" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                          <Link
                            to={`/lobby/${meeting.meetingId}`}
                            className="p-1.5 hover:bg-accent-500/20 rounded-lg text-accent-400 hover:text-accent-300 transition-colors inline-flex items-center justify-center"
                            title="Re-join Room"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
