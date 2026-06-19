import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import API from '../services/api';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Volume2,
  Settings,
  ArrowLeft,
  Loader2,
  AlertCircle,
  Play,
} from 'lucide-react';

export default function Lobby() {
  const { meetingId } = useParams();
  const navigate = useNavigate();
  const socket = useSocket();
  const { user } = useAuth();

  const [meetingDetails, setMeetingDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [error, setError] = useState('');

  // Media Devices States
  const [cameras, setCameras] = useState([]);
  const [microphones, setMicrophones] = useState([]);
  const [speakers, setSpeakers] = useState([]);
  const [selectedCamera, setSelectedCamera] = useState('');
  const [selectedMicrophone, setSelectedMicrophone] = useState('');
  const [selectedSpeaker, setSelectedSpeaker] = useState('');

  const [videoOn, setVideoOn] = useState(true);
  const [audioOn, setAudioOn] = useState(true);
  const [requestStatus, setRequestStatus] = useState('idle'); // idle | requesting | rejected
  const [rejectionReason, setRejectionReason] = useState('');

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // 1. Fetch meeting info & validate
  useEffect(() => {
    const fetchMeeting = async () => {
      try {
        const response = await API.get(`/meetings/${meetingId}`);
        if (response.data?.success) {
          setMeetingDetails(response.data.data);
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Meeting does not exist or has ended.');
      } finally {
        setLoadingDetails(false);
      }
    };
    fetchMeeting();
  }, [meetingId]);

  // 2. Initialize media stream
  const initMedia = async (cameraId = '', micId = '') => {
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }

      const constraints = {
        video: cameraId ? { deviceId: { exact: cameraId } } : true,
        audio: micId ? { deviceId: { exact: micId } } : true,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      // Apply initial track states
      stream.getVideoTracks().forEach((track) => (track.enabled = videoOn));
      stream.getAudioTracks().forEach((track) => (track.enabled = audioOn));

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      // Enumerate devices
      const devices = await navigator.mediaDevices.enumerateDevices();
      setCameras(devices.filter((d) => d.kind === 'videoinput'));
      setMicrophones(devices.filter((d) => d.kind === 'audioinput'));
      setSpeakers(devices.filter((d) => d.kind === 'audiooutput'));
    } catch (err) {
      console.error('Failed to access media devices:', err);
      setError('Could not access camera or microphone. Please check permissions.');
    }
  };

  useEffect(() => {
    if (meetingDetails) {
      initMedia();
    }

    return () => {
      // Clean up stream if not moving to meeting room
      if (streamRef.current && window.location.pathname.indexOf('/meeting/') === -1) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, [meetingDetails]);

  // Hot swap camera
  const handleCameraChange = (e) => {
    const devId = e.target.value;
    setSelectedCamera(devId);
    initMedia(devId, selectedMicrophone);
  };

  // Hot swap microphone
  const handleMicrophoneChange = (e) => {
    const devId = e.target.value;
    setSelectedMicrophone(devId);
    initMedia(selectedCamera, devId);
  };

  // Audio test tone
  const playAudioTest = () => {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(440, audioContext.currentTime); // A4 note
    gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.5); // Play for 500ms
  };

  const toggleVideo = () => {
    const nextVal = !videoOn;
    setVideoOn(nextVal);
    if (streamRef.current) {
      streamRef.current.getVideoTracks().forEach((track) => (track.enabled = nextVal));
    }
  };

  const toggleAudio = () => {
    const nextVal = !audioOn;
    setAudioOn(nextVal);
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((track) => (track.enabled = nextVal));
    }
  };

  // 3. Socket-based Admission Approval requests
  const handleJoinClick = () => {
    if (!socket) {
      alert('Socket connection offline. Please reload.');
      return;
    }

    setRequestStatus('requesting');

    // Emit admission request to host
    socket.emit('join-request', {
      meetingId,
      userId: user._id,
      name: user.name,
      avatar: user.avatar,
    });
  };

  useEffect(() => {
    if (!socket) return;

    // Receive response from host decision
    const handleJoinRequestResponse = ({ approved, reason, isHost }) => {
      if (approved) {
        // Share stream globally for transitions
        window.localStream = streamRef.current;
        navigate(`/meeting/${meetingId}`, { state: { isHost: !!isHost } });
      } else {
        setRequestStatus('rejected');
        setRejectionReason(reason || 'The host rejected your request to join.');
      }
    };

    socket.on('join-request-response', handleJoinRequestResponse);

    return () => {
      socket.off('join-request-response', handleJoinRequestResponse);
    };
  }, [socket, meetingId, navigate]);

  if (loadingDetails) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-10 h-10 text-accent-500 animate-spin" />
        <span className="text-sm text-gray-400 font-medium">Analyzing conference room details...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-md glass-panel rounded-2xl p-8 text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
          <h2 className="text-xl font-bold text-gray-200">Unable to Join Meeting</h2>
          <p className="text-sm text-gray-400 leading-relaxed">{error}</p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-semibold rounded-xl transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Dashboard</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6 md:p-10 flex flex-col max-w-5xl mx-auto space-y-6">
      {/* Back navigation */}
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors group self-start"
      >
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
        <span>Return to Dashboard</span>
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
        {/* Left Grid: Stream Preview Component */}
        <div className="lg:col-span-3 space-y-4">
          <div className="relative aspect-video rounded-2xl overflow-hidden glass-panel border border-gray-800 shadow-2xl flex items-center justify-center bg-black">
            {videoOn ? (
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover scale-x-[-1]"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-gray-500">
                <VideoOff className="w-12 h-12 text-gray-600" />
                <span className="text-sm">Camera preview is disabled</span>
              </div>
            )}

            {/* Float quick actions on top of preview screen */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-4">
              <button
                onClick={toggleAudio}
                className={`w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-transform hover:scale-105 cursor-pointer ${audioOn ? 'bg-gray-800 text-gray-100 hover:bg-gray-700' : 'bg-red-500 text-white hover:bg-red-600'}`}
              >
                {audioOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              </button>
              <button
                onClick={toggleVideo}
                className={`w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-transform hover:scale-105 cursor-pointer ${videoOn ? 'bg-gray-800 text-gray-100 hover:bg-gray-700' : 'bg-red-500 text-white hover:bg-red-600'}`}
              >
                {videoOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Quick diagnostic row */}
          <div className="flex items-center justify-between p-3.5 bg-dark-900/60 rounded-xl border border-gray-800/80 text-sm">
            <div className="flex items-center gap-2.5 text-gray-400">
              <Volume2 className="w-4 h-4 text-accent-400" />
              <span>Need to check your speaker volume?</span>
            </div>
            <button
              onClick={playAudioTest}
              className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 font-semibold rounded-lg text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Test Audio</span>
            </button>
          </div>
        </div>

        {/* Right Grid: Configuration Options & Join Trigger */}
        <div className="lg:col-span-2 space-y-6 glass-panel p-6 md:p-8 rounded-2xl shadow-xl">
          <div>
            <span className="text-xs font-bold text-accent-400 uppercase tracking-widest bg-accent-500/10 px-2.5 py-1 rounded-full border border-accent-500/10">
              Lobby
            </span>
            <h2 className="text-xl font-bold text-gray-200 mt-3">{meetingDetails?.title}</h2>
            <p className="text-xs text-gray-500 font-mono mt-1">ID: {meetingDetails?.meetingId}</p>
          </div>

          {/* Hardware Dropdowns */}
          <div className="space-y-4 pt-4 border-t border-gray-800/60">
            {/* Camera Select */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Select Camera</label>
              <select
                onChange={handleCameraChange}
                value={selectedCamera}
                className="w-full px-3 py-2 rounded-xl glass-input text-xs"
              >
                {cameras.length === 0 && <option value="">Default Camera</option>}
                {cameras.map((c) => (
                  <option key={c.deviceId} value={c.deviceId}>
                    {c.label || `Camera ${cameras.indexOf(c) + 1}`}
                  </option>
                ))}
              </select>
            </div>

            {/* Microphone Select */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Select Microphone</label>
              <select
                onChange={handleMicrophoneChange}
                value={selectedMicrophone}
                className="w-full px-3 py-2 rounded-xl glass-input text-xs"
              >
                {microphones.length === 0 && <option value="">Default Microphone</option>}
                {microphones.map((m) => (
                  <option key={m.deviceId} value={m.deviceId}>
                    {m.label || `Microphone ${microphones.indexOf(m) + 1}`}
                  </option>
                ))}
              </select>
            </div>

            {/* Speaker Select */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Select Speaker</label>
              <select
                value={selectedSpeaker}
                onChange={(e) => setSelectedSpeaker(e.target.value)}
                className="w-full px-3 py-2 rounded-xl glass-input text-xs"
              >
                {speakers.length === 0 && <option value="">Default Speaker</option>}
                {speakers.map((s) => (
                  <option key={s.deviceId} value={s.deviceId}>
                    {s.label || `Speaker ${speakers.indexOf(s) + 1}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Action Join Trigger states */}
          <div className="pt-4 border-t border-gray-800/60">
            {requestStatus === 'idle' && (
              <button
                onClick={handleJoinClick}
                className="w-full py-3.5 bg-gradient-to-r from-accent-600 to-accent-500 hover:from-accent-500 hover:to-accent-400 text-white font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-accent-500/10 transition-all active:scale-[0.98]"
              >
                <span>Ask to Join Meeting</span>
              </button>
            )}

            {requestStatus === 'requesting' && (
              <div className="p-4 bg-indigo-950/20 border border-indigo-500/20 rounded-xl text-center space-y-3">
                <Loader2 className="w-6 h-6 text-accent-400 animate-spin mx-auto" />
                <div>
                  <h4 className="text-sm font-bold text-gray-200">Waiting for Host...</h4>
                  <p className="text-xs text-gray-400 mt-1">
                    An approval request has been sent to the host. You will enter the room automatically upon approval.
                  </p>
                </div>
              </div>
            )}

            {requestStatus === 'rejected' && (
              <div className="p-4 bg-red-950/20 border border-red-500/20 rounded-xl text-center space-y-3">
                <AlertCircle className="w-6 h-6 text-red-400 mx-auto" />
                <div>
                  <h4 className="text-sm font-bold text-red-200">Join Request Rejected</h4>
                  <p className="text-xs text-gray-400 mt-1">{rejectionReason}</p>
                </div>
                <button
                  onClick={handleJoinClick}
                  className="px-4 py-2 bg-red-900/40 hover:bg-red-900/60 text-red-200 text-xs font-semibold rounded-xl transition-all cursor-pointer border border-red-500/30"
                >
                  Request Again
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
