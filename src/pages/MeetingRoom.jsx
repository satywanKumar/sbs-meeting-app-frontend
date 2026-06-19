import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useWebRTC } from '../hooks/useWebRTC';
import API from '../services/api';
import {
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  Monitor,
  MessageSquare,
  Users,
  Hand,
  Disc,
  Settings,
  PhoneOff,
  Send,
  X,
  Shield,
  VolumeX,
  Volume2,
  Trash2,
  Lock,
  ChevronRight,
  Maximize2,
  Sparkles,
  Award,
  Clock,
  Download,
} from 'lucide-react';

export default function MeetingRoom() {
  const { meetingId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const socket = useSocket();

  // Retrieve host status from lobby navigation state
  const isHostInitial = location.state?.isHost || false;
  const [meetingTitle, setMeetingTitle] = useState('Conference Room');

  // Media references
  const localStream = window.localStream;
  const {
    localStream: activeLocalStream,
    peers,
    audioMuted,
    videoDisabled,
    handRaised,
    isScreenSharing,
    toggleAudio,
    toggleVideo,
    toggleHandRaise,
    toggleScreenShare,
  } = useWebRTC(meetingId, socket, user, localStream);

  // UI Panels
  const [activePanel, setActivePanel] = useState(null); // 'chat' | 'participants' | null
  const [layoutMode, setLayoutMode] = useState('grid'); // 'grid' | 'speaker' | 'spotlight'
  const [spotlightSocketId, setSpotlightSocketId] = useState(null);

  // Chat message list
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const chatEndRef = useRef(null);

  // Host Join Requests Queue
  const [joinRequests, setJoinRequests] = useState([]);

  // Session Recording State
  const [recordingStatus, setRecordingStatus] = useState('idle'); // idle | recording | paused
  const [recordedChunks, setRecordedChunks] = useState([]);
  const mediaRecorderRef = useRef(null);
  const recordingStartTimeRef = useRef(null);
  const [recordingTime, setRecordingTime] = useState(0);

  // Exit stats
  const [isMeetingEnded, setIsMeetingEnded] = useState(false);
  const [meetingDuration, setMeetingDuration] = useState('00:00');
  const [finalParticipantCount, setFinalParticipantCount] = useState(1);
  const [downloadRecordUrl, setDownloadRecordUrl] = useState('');

  const meetingStartTimeRef = useRef(Date.now());
  const localVideoRef = useRef(null);

  // Bind local camera preview on mount
  useEffect(() => {
    if (activeLocalStream && localVideoRef.current) {
      localVideoRef.current.srcObject = activeLocalStream;
    }
  }, [activeLocalStream]);

  // Join the socket room upon mount
  useEffect(() => {
    if (!socket) return;

    socket.emit('join-room', {
      meetingId,
      userId: user._id,
      name: user.name,
      avatar: user.avatar,
      isHost: isHostInitial,
    });

    // Retrieve meeting detail info
    API.get(`/meetings/${meetingId}`).then((res) => {
      if (res.data?.success) {
        setMeetingTitle(res.data.data.title);
      }
    });

    // Socket: Join requests handler (for host)
    socket.on('join-request-received', (req) => {
      if (isHostInitial) {
        setJoinRequests((prev) => [...prev, req]);
      }
    });

    // Socket: Chat message incoming
    socket.on('receive-message', (msg) => {
      setMessages((prev) => [...prev, msg]);
    });

    // Socket: Room closed by host
    socket.on('meeting-ended', () => {
      handleExit(true); // Enforce room close state
    });

    return () => {
      socket.off('join-request-received');
      socket.off('receive-message');
      socket.off('meeting-ended');
    };
  }, [socket, meetingId, user, isHostInitial]);

  // Auto scroll chat
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activePanel]);

  // Direct chat submit
  const sendChatMessage = (e) => {
    e.preventDefault();
    if (!inputMessage.trim() || !socket) return;

    socket.emit('send-message', {
      meetingId,
      senderId: user._id,
      senderName: user.name,
      message: inputMessage.trim(),
    });
    setInputMessage('');
  };

  // Host decisions
  const handleDecideRequest = (guestSocketId, approved) => {
    if (socket) {
      socket.emit('join-request-decision', { guestSocketId, approved });
    }
    setJoinRequests((prev) => prev.filter((r) => r.socketId !== guestSocketId));
  };

  // Host Action dispatchers (mute-user, kick-user, disable-video, mute-all)
  const dispatchHostAction = (action, targetSocketId = null) => {
    if (socket) {
      socket.emit('host-action', { meetingId, action, targetSocketId });
    }
  };

  // Enforce total room close or exit
  const handleExit = (endedByHost = false) => {
    // Stop recording if active
    if (mediaRecorderRef.current && recordingStatus !== 'idle') {
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {
        console.error(e);
      }
    }

    // Stop local camera tracks
    if (activeLocalStream) {
      activeLocalStream.getTracks().forEach((track) => track.stop());
    }
    if (window.localStream) {
      window.localStream.getTracks().forEach((track) => track.stop());
      window.localStream = null;
    }

    // Calculate elapsed duration
    const diff = Date.now() - meetingStartTimeRef.current;
    const mins = Math.floor(diff / 60000).toString().padStart(2, '0');
    const secs = Math.floor((diff % 60000) / 1000).toString().padStart(2, '0');

    setMeetingDuration(`${mins}:${secs}`);
    setFinalParticipantCount(peers.length + 1);
    setIsMeetingEnded(true);

    if (endedByHost) {
      alert('The host has ended this meeting.');
    }
  };

  const handleEndForEveryone = () => {
    if (socket && isHostInitial) {
      socket.emit('end-meeting', { meetingId });
    }
  };

  // Browser MediaRecorder Recording implementations
  const startRecording = () => {
    if (!activeLocalStream) return;

    try {
      setRecordedChunks([]);
      // We record the local audio and video track combined
      const options = { mimeType: 'video/webm;codecs=vp9,opus' };
      const recorder = new MediaRecorder(activeLocalStream, options);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          setRecordedChunks((prev) => [...prev, event.data]);
        }
      };

      recorder.onstop = () => {
        setRecordingStatus('idle');
      };

      mediaRecorderRef.current = recorder;
      recorder.start(1000); // chunk slice size 1s
      setRecordingStatus('recording');
      recordingStartTimeRef.current = Date.now();
      setRecordingTime(0);
    } catch (err) {
      console.error('Failed to start recording:', err);
      alert('Recording is not supported in this browser or requires separate permissions.');
    }
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current && recordingStatus === 'recording') {
      mediaRecorderRef.current.pause();
      setRecordingStatus('paused');
    } else if (mediaRecorderRef.current && recordingStatus === 'paused') {
      mediaRecorderRef.current.resume();
      setRecordingStatus('recording');
    }
  };

  const stopRecording = async () => {
    if (mediaRecorderRef.current && recordingStatus !== 'idle') {
      mediaRecorderRef.current.stop();

      // Create blob file url download link
      setTimeout(() => {
        setRecordedChunks((currentChunks) => {
          if (currentChunks.length === 0) return currentChunks;
          const blob = new Blob(currentChunks, { type: 'video/webm' });
          const url = URL.createObjectURL(blob);
          setDownloadRecordUrl(url);

          // We can also post the log reference to Mongo
          API.post('/meetings/recordings', {
            meetingId,
            fileUrl: url,
            title: `${meetingTitle} Record - ${new Date().toLocaleDateString()}`,
          }).catch((e) => console.error(e));

          return currentChunks;
        });
      }, 500);
    }
  };

  // Recording counter
  useEffect(() => {
    let interval = null;
    if (recordingStatus === 'recording') {
      interval = setInterval(() => {
        setRecordingTime((t) => t + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [recordingStatus]);

  const formatRecordingTime = (secs) => {
    const mins = Math.floor(secs / 60).toString().padStart(2, '0');
    const rem = (secs % 60).toString().padStart(2, '0');
    return `${mins}:${rem}`;
  };

  // Render video tile for local or peers
  const renderVideoTile = (stream, name, isMe, avatarStr, socketId, activeMic, activeCam, handRaisedFlag) => {
    const isSpotlit = spotlightSocketId === socketId || (isMe && spotlightSocketId === 'local');

    return (
      <div
        key={socketId || 'local-tile'}
        onClick={() => {
          if (layoutMode === 'spotlight') {
            setSpotlightSocketId(isMe ? 'local' : socketId);
          }
        }}
        className={`relative aspect-video rounded-2xl overflow-hidden glass-panel border bg-dark-950 transition-all ${isSpotlit ? 'ring-2 ring-accent-500 border-transparent shadow-accent-500/20' : 'border-gray-800'} ${handRaisedFlag ? 'ring-2 ring-yellow-500/60' : ''}`}
      >
        {/* Stream render */}
        {activeCam && stream ? (
          <video
            ref={(el) => {
              if (el && el.srcObject !== stream) {
                el.srcObject = stream;
              }
            }}
            autoPlay
            playsInline
            muted={isMe} // Mute self
            className={`w-full h-full object-cover ${isMe ? 'scale-x-[-1]' : ''}`}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-dark-950/80">
            <div className="w-16 h-16 rounded-full border-2 border-accent-500/30 flex items-center justify-center bg-dark-900 text-lg font-bold text-accent-500 overflow-hidden shadow-lg">
              {avatarStr ? (
                <img src={avatarStr.startsWith('http') ? avatarStr : `http://localhost:5000${avatarStr}`} alt={name} className="w-full h-full object-cover" />
              ) : (
                name.slice(0, 2).toUpperCase()
              )}
            </div>
            <span className="text-xs text-gray-500">Camera Feed Offline</span>
          </div>
        )}

        {/* Floating details overlay */}
        <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-md px-3 py-1 rounded-xl text-xs flex items-center gap-2 border border-white/5">
          <span className="font-semibold text-gray-200">{name} {isMe && '(You)'}</span>
          {!activeMic ? <MicOff className="w-3.5 h-3.5 text-red-500" /> : <Mic className="w-3.5 h-3.5 text-accent-400" />}
        </div>

        {/* Floating actions (Host options) */}
        {!isMe && isHostInitial && (
          <div className="absolute top-3 right-3 flex gap-1.5 opacity-0 hover:opacity-100 focus-within:opacity-100 transition-opacity bg-black/70 p-1.5 rounded-xl backdrop-blur-md border border-white/5">
            <button
              onClick={() => dispatchHostAction('mute-user', socketId)}
              className="p-1 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors cursor-pointer"
              title="Force Mute User"
            >
              <VolumeX className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => dispatchHostAction('disable-video', socketId)}
              className="p-1 hover:bg-yellow-500/20 text-yellow-400 rounded-lg transition-colors cursor-pointer"
              title="Force Disable Video"
            >
              <VideoOff className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => dispatchHostAction('remove-user', socketId)}
              className="p-1 hover:bg-red-600/40 text-red-500 rounded-lg transition-colors cursor-pointer"
              title="Kick Participant"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Hand Raised indicator */}
        {handRaisedFlag && (
          <div className="absolute top-3 left-3 bg-yellow-500/95 text-black px-2 py-1 rounded-lg flex items-center gap-1 font-bold text-[10px] uppercase shadow-lg shadow-yellow-500/10">
            <Hand className="w-3.5 h-3.5 animate-bounce" />
            <span>Hand Raised</span>
          </div>
        )}
      </div>
    );
  };

  // Exit/End screen layout
  if (isMeetingEnded) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 relative">
        <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-accent-500/10 rounded-full blur-3xl -z-10"></div>
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl -z-10"></div>

        <div className="w-full max-w-lg glass-panel rounded-3xl p-8 md:p-10 shadow-2xl text-center space-y-6">
          <div className="w-16 h-16 bg-gradient-to-tr from-red-500 to-rose-600 rounded-2xl flex items-center justify-center shadow-lg shadow-red-500/20 mx-auto">
            <PhoneOff className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold text-white">Meeting Ended</h1>
            <p className="text-gray-400 text-sm mt-1">Thank you for using SBS conferencing.</p>
          </div>

          <div className="grid grid-cols-2 gap-4 py-4 border-y border-gray-800/80">
            <div className="text-left bg-dark-900/40 p-4 rounded-2xl border border-gray-800/50">
              <span className="block text-xs text-gray-500 uppercase font-semibold">Total Duration</span>
              <span className="text-2xl font-bold text-accent-400 font-mono mt-1 block">{meetingDuration}</span>
            </div>
            <div className="text-left bg-dark-900/40 p-4 rounded-2xl border border-gray-800/50">
              <span className="block text-xs text-gray-500 uppercase font-semibold">Total Attendees</span>
              <span className="text-2xl font-bold text-gray-200 mt-1 block">{finalParticipantCount} Users</span>
            </div>
          </div>

          {/* Local Download Link for Recorded sessions */}
          {downloadRecordUrl && (
            <div className="bg-indigo-950/20 border border-indigo-500/20 rounded-2xl p-4 flex items-center justify-between text-left">
              <div>
                <h4 className="text-sm font-bold text-indigo-200 flex items-center gap-1.5">
                  <Disc className="w-4 h-4 text-accent-400 animate-pulse" />
                  <span>Meeting Recording Ready</span>
                </h4>
                <p className="text-xs text-gray-400 mt-0.5">Click download to save file locally.</p>
              </div>
              <a
                href={downloadRecordUrl}
                download={`SBS_Meeting_${meetingId}.webm`}
                className="py-2.5 px-4 bg-accent-600 hover:bg-accent-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-accent-600/10 flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download</span>
              </a>
            </div>
          )}

          <button
            onClick={() => navigate('/')}
            className="w-full py-3.5 bg-gray-800 hover:bg-gray-700 text-gray-200 font-semibold rounded-xl transition-colors cursor-pointer"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // Calculate dynamic grid column classes based on stream counts
  const totalStreamsCount = peers.length + 1;
  const getGridLayoutClass = () => {
    if (layoutMode === 'spotlight') return 'grid-cols-1';
    if (totalStreamsCount === 1) return 'grid-cols-1 max-w-3xl mx-auto';
    if (totalStreamsCount === 2) return 'grid-cols-1 md:grid-cols-2 max-w-5xl mx-auto';
    if (totalStreamsCount <= 4) return 'grid-cols-1 sm:grid-cols-2 max-w-5xl mx-auto';
    return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
  };

  return (
    <div className="min-h-screen bg-dark-950 flex flex-col relative overflow-hidden h-screen select-none text-white">
      {/* 1. Header Bar Area */}
      <header className="h-16 px-6 glass-panel border-b border-gray-900 flex items-center justify-between shrink-0 z-10">
        <div className="flex items-center gap-3">
          <div className="px-2.5 py-1 bg-accent-500/10 text-accent-400 text-[10px] font-bold uppercase tracking-widest rounded-lg border border-accent-500/20">
            Live Room
          </div>
          <h2 className="font-bold text-gray-200 text-sm md:text-base truncate max-w-xs">{meetingTitle}</h2>
          <span className="text-gray-600 text-xs hidden md:inline">|</span>
          <span className="text-xs font-mono text-gray-500 hidden md:inline">ID: {meetingId}</span>
        </div>

        {/* Recording active timer banner */}
        {recordingStatus !== 'idle' && (
          <div className="flex items-center gap-2 bg-red-950/40 border border-red-500/30 px-3.5 py-1.5 rounded-full text-xs font-medium text-red-200 shadow-lg animate-pulse">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
            <span>Recording: {formatRecordingTime(recordingTime)}</span>
          </div>
        )}

        <div className="flex items-center gap-2 text-xs">
          {/* Switch Grid Modes */}
          <select
            value={layoutMode}
            onChange={(e) => {
              setLayoutMode(e.target.value);
              if (e.target.value !== 'spotlight') setSpotlightSocketId(null);
              else setSpotlightSocketId('local'); // Default spotlight self
            }}
            className="bg-dark-900 border border-gray-800 rounded-xl px-2.5 py-1.5 text-xs text-gray-300 font-semibold cursor-pointer outline-none hover:border-gray-700 transition-colors"
          >
            <option value="grid">Grid Layout</option>
            <option value="spotlight">Spotlight Mode</option>
          </select>
        </div>
      </header>

      {/* 2. Middle Body Grid with layout switcher */}
      <div className="flex-1 flex overflow-hidden relative">
        <div className="flex-1 p-6 overflow-y-auto flex items-center justify-center">
          {/* Grid layout */}
          {layoutMode === 'grid' && (
            <div className={`grid gap-6 w-full ${getGridLayoutClass()}`}>
              {/* Local Stream tile */}
              {renderVideoTile(
                activeLocalStream,
                user.name,
                true,
                user.avatar,
                'local',
                !audioMuted,
                !videoDisabled,
                handRaised
              )}

              {/* Peer stream tiles */}
              {peers.map((peer) =>
                renderVideoTile(
                  peer.stream,
                  peer.name,
                  false,
                  peer.avatar,
                  peer.socketId,
                  peer.audioActive,
                  peer.videoActive,
                  peer.handRaised
                )
              )}
            </div>
          )}

          {/* Spotlight Mode */}
          {layoutMode === 'spotlight' && (
            <div className="w-full h-full max-w-5xl mx-auto flex flex-col md:flex-row gap-6 items-stretch justify-center py-2">
              {/* Main Spotlight view */}
              <div className="flex-1 relative rounded-2xl overflow-hidden glass-panel border border-gray-800 bg-dark-950 flex items-center justify-center">
                {spotlightSocketId === 'local' ? (
                  activeLocalStream && !videoDisabled ? (
                    <video
                      ref={(el) => el && (el.srcObject = activeLocalStream)}
                      autoPlay
                      playsInline
                      className="w-full h-full object-cover scale-x-[-1]"
                    />
                  ) : (
                    <div className="text-gray-500">Camera Disabled</div>
                  )
                ) : (
                  (() => {
                    const peer = peers.find((p) => p.socketId === spotlightSocketId);
                    return peer && peer.stream && peer.videoActive ? (
                      <video
                        ref={(el) => el && (el.srcObject = peer.stream)}
                        autoPlay
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="text-gray-500">{peer ? peer.name : 'No User'} camera feed offline</div>
                    );
                  })()
                )}
                {/* Overlay Tag */}
                <div className="absolute bottom-4 left-4 bg-black/60 px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border border-white/5">
                  <Sparkles className="w-3.5 h-3.5 text-accent-400" />
                  <span>
                    Spotlight:{' '}
                    {spotlightSocketId === 'local'
                      ? `${user.name} (You)`
                      : peers.find((p) => p.socketId === spotlightSocketId)?.name || 'Guest'}
                  </span>
                </div>
              </div>

              {/* Side Strip listing others for selection */}
              <div className="w-full md:w-56 shrink-0 flex md:flex-col gap-4 overflow-x-auto md:overflow-y-auto pr-2">
                {/* Strip: Self */}
                <div
                  onClick={() => setSpotlightSocketId('local')}
                  className={`w-32 md:w-full aspect-video rounded-xl overflow-hidden cursor-pointer border shrink-0 transition-all ${spotlightSocketId === 'local' ? 'border-accent-500 scale-102 shadow-lg shadow-accent-500/10' : 'border-gray-800 opacity-60 hover:opacity-90'}`}
                >
                  <div className="w-full h-full bg-dark-900 flex items-center justify-center text-xs font-semibold text-gray-300">
                    {user.name.slice(0, 10)}
                  </div>
                </div>
                {/* Strip: Peers */}
                {peers.map((peer) => (
                  <div
                    key={peer.socketId}
                    onClick={() => setSpotlightSocketId(peer.socketId)}
                    className={`w-32 md:w-full aspect-video rounded-xl overflow-hidden cursor-pointer border shrink-0 transition-all ${spotlightSocketId === peer.socketId ? 'border-accent-500 scale-102 shadow-lg shadow-accent-500/10' : 'border-gray-800 opacity-60 hover:opacity-90'}`}
                  >
                    <div className="w-full h-full bg-dark-900 flex items-center justify-center text-xs font-semibold text-gray-300">
                      {peer.name.slice(0, 10)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 3. Floating notifications / Join request lists (For Host only) */}
        {isHostInitial && joinRequests.length > 0 && (
          <div className="absolute top-4 right-4 z-50 w-80 space-y-3">
            {joinRequests.map((req) => (
              <div key={req.socketId} className="glass-panel p-4 rounded-2xl border-accent-500/20 shadow-2xl flex flex-col gap-3.5 bg-dark-950/95 animate-bounce">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-dark-800 overflow-hidden flex items-center justify-center text-xs font-bold text-accent-400 border border-accent-500/20">
                    {req.avatar ? (
                      <img src={req.avatar.startsWith('http') ? req.avatar : `http://localhost:5000${req.avatar}`} alt={req.name} className="w-full h-full object-cover" />
                    ) : (
                      req.name.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-gray-200 truncate">{req.name}</h4>
                    <p className="text-[10px] text-gray-400">Wants to join the meeting</p>
                  </div>
                </div>
                <div className="flex gap-2 justify-end">
                  <button
                    onClick={() => handleDecideRequest(req.socketId, false)}
                    className="px-3.5 py-1.5 bg-red-950/20 border border-red-500/20 text-red-400 text-xs font-semibold rounded-lg hover:bg-red-950/40 cursor-pointer"
                  >
                    Reject
                  </button>
                  <button
                    onClick={() => handleDecideRequest(req.socketId, true)}
                    className="px-3.5 py-1.5 bg-accent-500 text-black text-xs font-semibold rounded-lg hover:bg-accent-400 cursor-pointer"
                  >
                    Approve
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 4. Side drawers: Chat and Participant Lists */}
        {activePanel === 'chat' && (
          <aside className="w-80 border-l border-gray-900 bg-sidebar flex flex-col shrink-0 z-10">
            <div className="p-4 border-b border-gray-900 flex items-center justify-between">
              <h3 className="font-bold text-sm text-gray-200 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-accent-400" />
                <span>Group Chat</span>
              </h3>
              <button onClick={() => setActivePanel(null)} className="text-gray-500 hover:text-gray-300 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Chat message threads */}
            <div className="flex-1 p-4 overflow-y-auto space-y-4">
              {messages.map((msg) => {
                const isMe = msg.sender === user._id;
                return (
                  <div key={msg._id || Math.random()} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                    <span className="text-[10px] text-gray-500 mb-1">{msg.senderName}</span>
                    <div className={`px-3 py-2 rounded-2xl text-xs max-w-[85%] leading-relaxed ${isMe ? 'bg-accent-600 text-white rounded-tr-none' : 'bg-dark-900 border border-gray-800 text-gray-200 rounded-tl-none'}`}>
                      {msg.message}
                    </div>
                  </div>
                );
              })}
              <div ref={chatEndRef}></div>
            </div>

            {/* Form messaging submit */}
            <form onSubmit={sendChatMessage} className="p-4 border-t border-gray-900 flex gap-2">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder="Type your message..."
                className="flex-1 px-3 py-2 rounded-xl glass-input text-xs"
              />
              <button
                type="submit"
                disabled={!inputMessage.trim()}
                className="w-8 h-8 rounded-xl bg-accent-500 hover:bg-accent-400 text-black flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50 disabled:pointer-events-none transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </aside>
        )}

        {activePanel === 'participants' && (
          <aside className="w-80 border-l border-gray-900 bg-sidebar flex flex-col shrink-0 z-10">
            <div className="p-4 border-b border-gray-900 flex items-center justify-between">
              <h3 className="font-bold text-sm text-gray-200 flex items-center gap-2">
                <Users className="w-4 h-4 text-accent-400" />
                <span>Participants ({peers.length + 1})</span>
              </h3>
              <button onClick={() => setActivePanel(null)} className="text-gray-500 hover:text-gray-300 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 p-4 overflow-y-auto space-y-3">
              {/* Host command bar actions */}
              {isHostInitial && peers.length > 0 && (
                <button
                  onClick={() => dispatchHostAction('mute-all')}
                  className="w-full py-2 bg-gray-800 hover:bg-gray-700 text-xs font-semibold rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <VolumeX className="w-3.5 h-3.5 text-red-400" />
                  <span>Mute All Participants</span>
                </button>
              )}

              {/* Local Participant row */}
              <div className="p-3 bg-dark-900/40 rounded-xl border border-gray-850 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-accent-500/10 flex items-center justify-center text-accent-500 font-bold border border-accent-500/10">
                    {user.name.slice(0, 2).toUpperCase()}
                  </div>
                  <span className="font-bold text-gray-200">{user.name} (Me)</span>
                </div>
                <div className="flex items-center gap-2">
                  {isHostInitial && <Shield className="w-3.5 h-3.5 text-accent-500" title="Meeting Host" />}
                  {handRaised && <Hand className="w-3.5 h-3.5 text-yellow-500" />}
                  {audioMuted ? <MicOff className="w-3.5 h-3.5 text-red-500" /> : <Mic className="w-3.5 h-3.5 text-accent-400" />}
                </div>
              </div>

              {/* Remote Participant rows */}
              {peers.map((peer) => (
                <div key={peer.socketId} className="p-3 bg-dark-900/40 rounded-xl border border-gray-850 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-dark-800 overflow-hidden flex items-center justify-center text-gray-400">
                      {peer.avatar ? (
                        <img src={peer.avatar.startsWith('http') ? peer.avatar : `http://localhost:5000${peer.avatar}`} alt={peer.name} className="w-full h-full object-cover" />
                      ) : (
                        peer.name.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <span className="font-bold text-gray-200">{peer.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {peer.isHost && <Shield className="w-3.5 h-3.5 text-accent-500" />}
                    {peer.handRaised && <Hand className="w-3.5 h-3.5 text-yellow-500" />}
                    {peer.audioActive ? <Mic className="w-3.5 h-3.5 text-accent-400" /> : <MicOff className="w-3.5 h-3.5 text-red-500" />}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>

      {/* 5. Bottom Control Dock Bar */}
      <footer className="h-20 shrink-0 flex items-center justify-center relative px-6 z-10 bg-dark-950/80 backdrop-blur-md border-t border-gray-900">
        <div className="flex items-center gap-4">
          {/* Audio toggle */}
          <button
            onClick={toggleAudio}
            className={`w-11 h-11 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${audioMuted ? 'bg-red-500/20 border-red-500/30 text-red-400' : 'bg-gray-900 border-gray-800 text-gray-200 hover:bg-gray-800'}`}
            title={audioMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {audioMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          {/* Camera toggle */}
          <button
            onClick={toggleVideo}
            className={`w-11 h-11 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${videoDisabled ? 'bg-red-500/20 border-red-500/30 text-red-400' : 'bg-gray-900 border-gray-800 text-gray-200 hover:bg-gray-800'}`}
            title={videoDisabled ? 'Enable Video' : 'Disable Video'}
          >
            {videoDisabled ? <VideoOff className="w-5 h-5" /> : <VideoIcon className="w-5 h-5" />}
          </button>

          {/* Screen Share */}
          <button
            onClick={toggleScreenShare}
            className={`w-11 h-11 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${isScreenSharing ? 'bg-accent-500/20 border-accent-500/30 text-accent-400' : 'bg-gray-900 border-gray-800 text-gray-200 hover:bg-gray-800'}`}
            title={isScreenSharing ? 'Stop Screen Sharing' : 'Share Screen'}
          >
            <Monitor className="w-5 h-5" />
          </button>

          {/* Hand raise toggle */}
          <button
            onClick={toggleHandRaise}
            className={`w-11 h-11 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${handRaised ? 'bg-yellow-500/20 border-yellow-500/30 text-yellow-400' : 'bg-gray-900 border-gray-800 text-gray-200 hover:bg-gray-800'}`}
            title={handRaised ? 'Lower Hand' : 'Raise Hand'}
          >
            <Hand className="w-5 h-5" />
          </button>

          {/* Panel Chat toggle */}
          <button
            onClick={() => setActivePanel((prev) => (prev === 'chat' ? null : 'chat'))}
            className={`w-11 h-11 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${activePanel === 'chat' ? 'bg-accent-500/20 border-accent-500/30 text-accent-400' : 'bg-gray-900 border-gray-800 text-gray-200 hover:bg-gray-800'}`}
            title="Chat Panel"
          >
            <MessageSquare className="w-5 h-5" />
          </button>

          {/* Panel Participants toggle */}
          <button
            onClick={() => setActivePanel((prev) => (prev === 'participants' ? null : 'participants'))}
            className={`w-11 h-11 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${activePanel === 'participants' ? 'bg-accent-500/20 border-accent-500/30 text-accent-400' : 'bg-gray-900 border-gray-800 text-gray-200 hover:bg-gray-800'}`}
            title="Participants List"
          >
            <Users className="w-5 h-5" />
          </button>

          {/* Session Recording Controls */}
          {recordingStatus === 'idle' ? (
            <button
              onClick={startRecording}
              className="w-11 h-11 rounded-xl flex items-center justify-center bg-gray-900 border border-gray-800 text-gray-200 hover:bg-gray-800 transition-all cursor-pointer"
              title="Start Recording Session"
            >
              <Disc className="w-5 h-5 text-gray-400 hover:text-red-500 transition-colors" />
            </button>
          ) : (
            <div className="flex items-center gap-1.5 bg-dark-900 border border-gray-800 p-1 rounded-xl">
              <button
                onClick={pauseRecording}
                className="w-8 h-8 rounded-lg flex items-center justify-center bg-gray-800 hover:bg-gray-700 text-gray-200 transition-colors cursor-pointer text-xs font-semibold"
                title={recordingStatus === 'paused' ? 'Resume' : 'Pause'}
              >
                {recordingStatus === 'paused' ? '▶' : '⏸'}
              </button>
              <button
                onClick={stopRecording}
                className="w-8 h-8 rounded-lg flex items-center justify-center bg-red-600 hover:bg-red-500 text-white transition-colors cursor-pointer"
                title="Stop Recording"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Separation indicator */}
          <div className="h-6 w-[1px] bg-gray-800 mx-2"></div>

          {/* Leave/End call triggers */}
          {isHostInitial ? (
            <div className="flex gap-2">
              <button
                onClick={() => handleExit(false)}
                className="py-2.5 px-4 bg-gray-850 hover:bg-gray-800 border border-gray-800 text-gray-300 font-semibold rounded-xl text-xs cursor-pointer transition-colors"
                title="Leave meeting quietly"
              >
                Leave
              </button>
              <button
                onClick={handleEndForEveryone}
                className="py-2.5 px-4 bg-red-650 hover:bg-red-650/90 text-white font-semibold rounded-xl text-xs cursor-pointer shadow-lg shadow-red-600/10 transition-all"
                title="End meeting for all attendees"
              >
                End for All
              </button>
            </div>
          ) : (
            <button
              onClick={() => handleExit(false)}
              className="py-2.5 px-6 bg-red-650 hover:bg-red-650/90 text-white font-semibold rounded-xl text-xs flex items-center gap-2 cursor-pointer shadow-lg shadow-red-600/10 transition-all"
            >
              <PhoneOff className="w-4 h-4" />
              <span>Leave Room</span>
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
