const socket = io();
const $ = (id) => document.getElementById(id);
const localVideo = $("localVideo");
const remoteVideo = $("remoteVideo");
const remotePlaceholder = $("remotePlaceholder");
const statusEl = $("status");
let localStream = null;
let peer = null;
let active = false;
let muted = false;

const rtcConfig = {
  // Public STUN helps discover network addresses; it is not a TURN relay.
  // Many users behind restrictive networks will fail without a TURN service.
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
};

function status(message) { statusEl.textContent = message; }
function buttons({ started = false, matched = false } = {}) {
  $("startBtn").disabled = started;
  $("skipBtn").disabled = !started;
  $("stopBtn").disabled = !started;
  $("reportBtn").disabled = !matched;
  $("muteBtn").disabled = !started;
}
function closePeer() {
  if (peer) { peer.ontrack = null; peer.onicecandidate = null; peer.close(); peer = null; }
  remoteVideo.srcObject = null;
  remotePlaceholder.hidden = false;
}
function endLocalMedia() {
  if (localStream) localStream.getTracks().forEach(t => t.stop());
  localStream = null;
  localVideo.srcObject = null;
  muted = false;
  $("muteBtn").textContent = "Mute microphone";
}
async function ensureMedia() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Camera access requires HTTPS or localhost.");
  }
  if (!localStream) {
    localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    localVideo.srcObject = localStream;
  }
}
function createPeer() {
  closePeer();
  peer = new RTCPeerConnection(rtcConfig);
  localStream.getTracks().forEach(track => peer.addTrack(track, localStream));
  peer.ontrack = event => {
    remoteVideo.srcObject = event.streams[0];
    remotePlaceholder.hidden = true;
  };
  peer.onicecandidate = event => {
    if (event.candidate) socket.emit("signal", { data: { candidate: event.candidate } });
  };
  peer.onconnectionstatechange = () => {
    if (peer && ["failed", "disconnected", "closed"].includes(peer.connectionState)) {
      status("Connection ended. Select Next to find another person.");
    }
  };
}
async function start() {
  if (!$("adultConfirm").checked) {
    status("Please confirm that you are 18 or older.");
    return;
  }
  try {
    await ensureMedia();
    active = true;
    const profile = {
      gender: $("gender").value,
      preference: $("preference").value,
      acceptedAdultTerms: true
    };
    socket.emit("set-profile", profile);
    socket.emit("join-queue", profile);
    buttons({ started: true });
    status("Looking for someone...");
  } catch (err) {
    status(err.message || "Could not access your camera or microphone.");
  }
}
function stop() {
  active = false;
  socket.emit("skip");
  closePeer();
  endLocalMedia();
  buttons();
  status("You have stopped chatting.");
}
async function next() {
  closePeer();
  buttons({ started: true });
  status("Finding your next chat...");
  socket.emit("skip");
}
$("startBtn").addEventListener("click", start);
$("skipBtn").addEventListener("click", next);
$("stopBtn").addEventListener("click", stop);
$("muteBtn").addEventListener("click", () => {
  if (!localStream) return;
  muted = !muted;
  localStream.getAudioTracks().forEach(t => t.enabled = !muted);
  $("muteBtn").textContent = muted ? "Unmute microphone" : "Mute microphone";
});
$("reportBtn").addEventListener("click", () => {
  if (!confirm("Report this person and disconnect?")) return;
  socket.emit("report", "user-submitted");
  closePeer();
  buttons({ started: true });
});
socket.on("searching", () => { closePeer(); buttons({ started: true }); status("Waiting for a match..."); });
socket.on("matched", async ({ initiator }) => {
  try {
    buttons({ started: true, matched: true });
    status("Match found. Connecting...");
    createPeer();
    if (initiator) {
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      socket.emit("signal", { data: { description: peer.localDescription } });
    }
  } catch {
    status("Could not establish the call. Select Next to try again.");
  }
});
socket.on("signal", async data => {
  if (!peer) return;
  try {
    if (data.description) {
      await peer.setRemoteDescription(data.description);
      if (data.description.type === "offer") {
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);
        socket.emit("signal", { data: { description: peer.localDescription } });
      }
    } else if (data.candidate) {
      await peer.addIceCandidate(data.candidate);
    }
  } catch {
    status("Connection error. Select Next to try again.");
  }
});
socket.on("partner-left", () => {
  closePeer();
  buttons({ started: active });
  status("The other person left. Select Next to continue.");
});
socket.on("partner-reported", () => {
  closePeer();
  status("This chat has ended.");
});
socket.on("report-received", data => status(data.message));
socket.on("app-error", message => status(message));
socket.on("disconnect", () => status("Server connection lost. Refresh the page to reconnect."));

$("donateLink").addEventListener("click", event => {
  if ($("donateLink").getAttribute("href") === "#") {
    event.preventDefault();
    status("Donation link not configured yet.");
  }
});
