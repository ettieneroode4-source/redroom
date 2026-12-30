const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.ALLOWED_ORIGIN || false }
});

app.use(express.static("public"));
app.get("/health", (_req, res) => res.json({ ok: true }));

// In-memory prototype queue only. Restarting the server clears it.
// Do not treat self-declared age as age verification.
const waiting = new Map();
const partnerOf = new Map();
const blockedPairs = new Set();

function pairKey(a, b) {
  return [a, b].sort().join(":");
}
function compatible(a, b) {
  if (a.id === b.id) return false;
  if (a.preference !== "everyone" && a.preference !== b.gender) return false;
  if (b.preference !== "everyone" && b.preference !== a.gender) return false;
  return !blockedPairs.has(pairKey(a.id, b.id));
}
function removeFromQueue(id) {
  waiting.delete(id);
}
function disconnectPair(id, reason = "partner-left") {
  const partnerId = partnerOf.get(id);
  partnerOf.delete(id);
  if (partnerId) {
    partnerOf.delete(partnerId);
    io.to(partnerId).emit("partner-left", { reason });
  }
}
function findMatch(socket, profile) {
  for (const [candidateId, candidate] of waiting.entries()) {
    if (compatible(profile, candidate)) {
      waiting.delete(candidateId);
      partnerOf.set(socket.id, candidateId);
      partnerOf.set(candidateId, socket.id);
      socket.emit("matched", { initiator: true });
      io.to(candidateId).emit("matched", { initiator: false });
      return true;
    }
  }
  waiting.set(socket.id, profile);
  socket.emit("searching");
  return false;
}

io.on("connection", (socket) => {
  socket.on("join-queue", (profile = {}) => {
    // Prototype validation only. Production must use robust age assurance.
    const gender = ["male", "female", "other"].includes(profile.gender) ? profile.gender : "other";
    const preference = ["male", "female", "everyone"].includes(profile.preference) ? profile.preference : "everyone";
    const accepted = profile.acceptedAdultTerms === true;
    if (!accepted) {
      socket.emit("app-error", "You must confirm that you are 18 or older.");
      return;
    }
    removeFromQueue(socket.id);
    disconnectPair(socket.id);
    findMatch(socket, { id: socket.id, gender, preference });
  });

  socket.on("signal", (payload = {}) => {
    const partnerId = partnerOf.get(socket.id);
    if (!partnerId || !payload.data) return;
    io.to(partnerId).emit("signal", payload.data);
  });

  socket.on("skip", () => {
    removeFromQueue(socket.id);
    disconnectPair(socket.id, "skipped");
    socket.emit("searching");
    const currentProfile = socket.data.profile;
    if (currentProfile) findMatch(socket, currentProfile);
  });

  socket.on("set-profile", (profile) => {
    socket.data.profile = profile;
  });

  socket.on("report", (reason = "unspecified") => {
    const partnerId = partnerOf.get(socket.id);
    if (!partnerId) return;
    blockedPairs.add(pairKey(socket.id, partnerId));
    io.to(partnerId).emit("partner-reported");
    disconnectPair(socket.id, "reported");
    socket.emit("report-received", { message: "Report received. You have been disconnected." });
    // A production service must persist reports securely and review them.
    console.log("Report received", { reporter: socket.id, reportedUser: partnerId, reason: String(reason).slice(0, 120) });
  });

  socket.on("disconnect", () => {
    removeFromQueue(socket.id);
    disconnectPair(socket.id);
  });
});

const port = process.env.PORT || 3000;
server.listen(port, () => console.log(`RedRoom running on port ${port}`));
