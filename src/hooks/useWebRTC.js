import { useEffect, useRef, useState, useCallback } from 'react';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

export const useWebRTC = (meetingId, socket, user, initialLocalStream) => {
  const [localStream, setLocalStream] = useState(initialLocalStream);
  const [peers, setPeers] = useState([]); // Array of { socketId, userId, name, avatar, isHost, audioActive, videoActive, handRaised, stream }
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [audioMuted, setAudioMuted] = useState(false);
  const [videoDisabled, setVideoDisabled] = useState(false);
  const [handRaised, setHandRaised] = useState(false);

  const peerConnectionsRef = useRef({}); // Format: { [socketId]: RTCPeerConnection }
  const screenTrackRef = useRef(null);
  const socketRef = useRef(socket);
  const localStreamRef = useRef(initialLocalStream);

  // Keep references updated to avoid closures issue in callbacks
  useEffect(() => {
    socketRef.current = socket;
  }, [socket]);

  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  // Create a peer connection
  const createPeerConnection = useCallback((targetSocketId, targetUser, offerNeeded) => {
    if (peerConnectionsRef.current[targetSocketId]) {
      return peerConnectionsRef.current[targetSocketId];
    }

    console.log(`Creating PeerConnection for ${targetSocketId}, offerNeeded: ${offerNeeded}`);
    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnectionsRef.current[targetSocketId] = pc;

    // Send local tracks to this peer
    const currentStream = localStreamRef.current;
    if (currentStream) {
      currentStream.getTracks().forEach((track) => {
        pc.addTrack(track, currentStream);
      });
    }

    // ICE Candidate handler
    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        socketRef.current.emit('signal', {
          to: targetSocketId,
          signal: { type: 'ice', candidate: event.candidate },
        });
      }
    };

    // Remote stream arrival handler
    pc.ontrack = (event) => {
      console.log(`OnTrack received from ${targetSocketId}`);
      const remoteStream = event.streams[0];
      setPeers((prev) =>
        prev.map((p) => (p.socketId === targetSocketId ? { ...p, stream: remoteStream } : p))
      );
    };

    // Connection state changes logging
    pc.onconnectionstatechange = () => {
      console.log(`PeerConnection state for ${targetSocketId}: ${pc.connectionState}`);
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
        removePeer(targetSocketId);
      }
    };

    // If this side is the "caller", create the offer
    if (offerNeeded && socketRef.current) {
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .then(() => {
          socketRef.current.emit('signal', {
            to: targetSocketId,
            signal: { type: 'sdp', sdp: pc.localDescription },
          });
        })
        .catch((err) => console.error('Error creating offer:', err));
    }

    return pc;
  }, []);

  // Safely clean up a peer
  const removePeer = useCallback((targetSocketId) => {
    console.log(`Removing peer: ${targetSocketId}`);
    if (peerConnectionsRef.current[targetSocketId]) {
      peerConnectionsRef.current[targetSocketId].close();
      delete peerConnectionsRef.current[targetSocketId];
    }
    setPeers((prev) => prev.filter((p) => p.socketId !== targetSocketId));
  }, []);

  // Toggle local audio track
  const toggleAudio = useCallback(() => {
    const stream = localStreamRef.current;
    if (stream) {
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        const nextMuted = !audioTrack.enabled;
        audioTrack.enabled = nextMuted;
        setAudioMuted(!nextMuted);

        if (socketRef.current) {
          socketRef.current.emit('toggle-track', {
            meetingId,
            type: 'audio',
            enabled: nextMuted,
          });
        }
      }
    }
  }, [meetingId]);

  // Toggle local video track
  const toggleVideo = useCallback(() => {
    const stream = localStreamRef.current;
    if (stream) {
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        const nextEnabled = !videoTrack.enabled;
        videoTrack.enabled = nextEnabled;
        setVideoDisabled(!nextEnabled);

        if (socketRef.current) {
          socketRef.current.emit('toggle-track', {
            meetingId,
            type: 'video',
            enabled: nextEnabled,
          });
        }
      }
    }
  }, [meetingId]);

  // Toggle Hand Raise status
  const toggleHandRaise = useCallback(() => {
    const nextHandState = !handRaised;
    setHandRaised(nextHandState);
    if (socketRef.current) {
      socketRef.current.emit('raise-hand', {
        meetingId,
        raised: nextHandState,
      });
    }
  }, [meetingId, handRaised]);

  // Start Screen Sharing
  const toggleScreenShare = useCallback(async () => {
    if (isScreenSharing) {
      // Stop screen share
      if (screenTrackRef.current) {
        screenTrackRef.current.stop();
        screenTrackRef.current = null;
      }
      setIsScreenSharing(false);

      // Re-enable local camera track
      try {
        const userMediaStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });

        const newVideoTrack = userMediaStream.getVideoTracks()[0];
        // Replace video track in peers
        Object.values(peerConnectionsRef.current).forEach((pc) => {
          const sender = pc.getSenders().find((s) => s.track && s.track.kind === 'video');
          if (sender) sender.replaceTrack(newVideoTrack);
        });

        // Replace track in localStream
        const currentStream = localStreamRef.current;
        if (currentStream) {
          const oldVideoTrack = currentStream.getVideoTracks()[0];
          if (oldVideoTrack) {
            oldVideoTrack.stop();
            currentStream.removeTrack(oldVideoTrack);
          }
          currentStream.addTrack(newVideoTrack);
          setLocalStream(new MediaStream(currentStream.getTracks()));
        }
        setVideoDisabled(false);
      } catch (err) {
        console.error('Failed to restore camera stream:', err);
      }
    } else {
      // Start Screen sharing display query
      try {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: { cursor: 'always' },
          audio: false,
        });

        const screenTrack = displayStream.getVideoTracks()[0];
        screenTrackRef.current = screenTrack;
        setIsScreenSharing(true);

        // Replace video track in peers
        Object.values(peerConnectionsRef.current).forEach((pc) => {
          const sender = pc.getSenders().find((s) => s.track && s.track.kind === 'video');
          if (sender) sender.replaceTrack(screenTrack);
        });

        // Replace track in localStream
        const currentStream = localStreamRef.current;
        if (currentStream) {
          const oldVideoTrack = currentStream.getVideoTracks()[0];
          if (oldVideoTrack) {
            oldVideoTrack.stop();
            currentStream.removeTrack(oldVideoTrack);
          }
          currentStream.addTrack(screenTrack);
          setLocalStream(new MediaStream(currentStream.getTracks()));
        }

        // Auto restore when sharing stops (e.g. from browser stop sharing overlay)
        screenTrack.onended = () => {
          toggleScreenShare(); // Trigger fallback
        };
      } catch (err) {
        console.error('Display capture failed:', err);
      }
    }
  }, [isScreenSharing]);

  // Main peer exchange logic
  useEffect(() => {
    const currentSocket = socketRef.current;
    if (!currentSocket || !meetingId) return;

    // Receive list of users in the room
    const handleRoomUsers = (usersList) => {
      console.log('Room users list received:', usersList.length);
      const peersWithStream = usersList.map((u) => ({ ...u, stream: null }));
      setPeers(peersWithStream);

      // We are the joiner, we will wait for them to send us offers!
      // But we can also proactively call them if needed. In mesh, the joiner creates peer objects,
      // and wait for user-joined event to signal, or initiate connection here.
      // Standard: The users already inside the room initiate connection to the new joiner.
    };

    // A new participant joins
    const handleUserJoined = (newUser) => {
      console.log('New user joined socket room:', newUser.name);
      setPeers((prev) => {
        // Prevent duplicate profiles
        if (prev.some((p) => p.socketId === newUser.socketId)) return prev;
        return [...prev, { ...newUser, stream: null }];
      });

      // We were already in the room, so we initiate the peer connection and create an offer
      createPeerConnection(newUser.socketId, newUser, true);
    };

    // Receive ICE/SDP signal
    const handleSignal = async ({ from, signal }) => {
      let pc = peerConnectionsRef.current[from];
      if (!pc) {
        // Find corresponding user details
        const peerDetail = peers.find((p) => p.socketId === from) || { name: 'Guest' };
        pc = createPeerConnection(from, peerDetail, false);
      }

      try {
        if (signal.type === 'sdp') {
          const desc = new RTCSessionDescription(signal.sdp);
          await pc.setRemoteDescription(desc);

          if (desc.type === 'offer') {
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            currentSocket.emit('signal', {
              to: from,
              signal: { type: 'sdp', sdp: pc.localDescription },
            });
          }
        } else if (signal.type === 'ice') {
          if (pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
          }
        }
      } catch (err) {
        console.error('Signaling error:', err);
      }
    };

    // Track state toggled by another user
    const handleUserTrackToggled = ({ socketId, type, enabled }) => {
      setPeers((prev) =>
        prev.map((p) => {
          if (p.socketId === socketId) {
            return type === 'audio'
              ? { ...p, audioActive: enabled }
              : { ...p, videoActive: enabled };
          }
          return p;
        })
      );
    };

    // Raise hand toggled by another user
    const handleUserHandToggled = ({ socketId, raised }) => {
      setPeers((prev) =>
        prev.map((p) => (p.socketId === socketId ? { ...p, handRaised: raised } : p))
      );
    };

    // A user left the room
    const handleUserLeft = (socketId) => {
      removePeer(socketId);
    };

    // Listen to host-commands targeting us
    const handleHostCommand = ({ action }) => {
      if (action === 'mute') {
        // Enforce local audio track disable
        const stream = localStreamRef.current;
        if (stream) {
          const audioTrack = stream.getAudioTracks()[0];
          if (audioTrack && audioTrack.enabled) {
            audioTrack.enabled = false;
            setAudioMuted(true);
            currentSocket.emit('toggle-track', { meetingId, type: 'audio', enabled: false });
          }
        }
      } else if (action === 'disable-video') {
        // Enforce local video track disable
        const stream = localStreamRef.current;
        if (stream) {
          const videoTrack = stream.getVideoTracks()[0];
          if (videoTrack && videoTrack.enabled) {
            videoTrack.enabled = false;
            setVideoDisabled(true);
            currentSocket.emit('toggle-track', { meetingId, type: 'video', enabled: false });
          }
        }
      } else if (action === 'remove') {
        // Host kicked us! Let's force redirect
        window.location.reload();
      }
    };

    currentSocket.on('room-users', handleRoomUsers);
    currentSocket.on('user-joined', handleUserJoined);
    currentSocket.on('signal', handleSignal);
    currentSocket.on('user-track-toggled', handleUserTrackToggled);
    currentSocket.on('user-hand-toggled', handleUserHandToggled);
    currentSocket.on('user-left', handleUserLeft);
    currentSocket.on('host-command', handleHostCommand);

    return () => {
      currentSocket.off('room-users', handleRoomUsers);
      currentSocket.off('user-joined', handleUserJoined);
      currentSocket.off('signal', handleSignal);
      currentSocket.off('user-track-toggled', handleUserTrackToggled);
      currentSocket.off('user-hand-toggled', handleUserHandToggled);
      currentSocket.off('user-left', handleUserLeft);
      currentSocket.off('host-command', handleHostCommand);

      // Clean up all peers on unmount
      Object.keys(peerConnectionsRef.current).forEach((sid) => removePeer(sid));
    };
  }, [meetingId, peers, removePeer, createPeerConnection]);

  // Clean up display/display track if screen-share active
  useEffect(() => {
    return () => {
      if (screenTrackRef.current) {
        screenTrackRef.current.stop();
      }
    };
  }, []);

  return {
    localStream,
    setLocalStream,
    peers,
    audioMuted,
    videoDisabled,
    handRaised,
    isScreenSharing,
    toggleAudio,
    toggleVideo,
    toggleHandRaise,
    toggleScreenShare,
  };
};
