// server/sockets/gameSocket.js
const Session = require("../models/Session");

module.exports = (io) => {

  io.on("connection", (socket) => {

    // JOIN SESSION
    socket.on("joinSession", async ({ sessionId, username }) => {

      let session = await Session.findOne({ sessionId });

      if (!session) {
        session = new Session({
          sessionId,
          players: [{ username }],
          gameMaster: username
        });
      } else {
        // ❌ Block join if game active
        if (session.status === "active") {
          return socket.emit("errorMsg", "Game already in progress");
        }

        const exists = session.players.find(p => p.username === username);
        if (!exists) {
          session.players.push({ username });
        }
      }

      await session.save();

      socket.join(sessionId);

      io.to(sessionId).emit("updatePlayers", {
        players: session.players,
        count: session.players.length,
        gameMaster: session.gameMaster
      });
    });

    // START GAME
    socket.on("startGame", async ({ sessionId, username, question, answer }) => {

      const session = await Session.findOne({ sessionId});
      if (!session) return;

      // ✅ Validate
      if (session.gameMaster !== username) return;
      if (session.players.length < 3) {
        return socket.emit("errorMsg", "Minimum 3 players required");
      }

      session.question = question;
      session.answer = answer.toLowerCase();
      session.status = "active";

      session.players.forEach(p => p.attempts = 3);

      await session.save();

      io.to(sessionId).emit("gameStarted", {
        question
      });

      // ⏱️ TIMER
      setTimeout(async () => {
        const updated = await Session.findOne({ sessionId });

        if (updated.status === "active") {
          updated.status = "ended";
          await updated.save();

          io.to(sessionId).emit("gameEnded", {
            winner: null,
            answer: updated.answer
          });

          rotateGameMaster(updated, io, sessionId);
        }
      }, 60000);
    });

    // GUESS
    socket.on("submitGuess", async ({ sessionId, username, guess }) => {

      const session = await Session.findOne({ sessionId });
      if (!session || session.status !== "active") return;

      const player = session.players.find(p => p.username === username);
      if (!player || player.attempts <= 0) return;

      player.attempts--;

      if (guess.toLowerCase() === session.answer) {

        player.score += 10;
        session.status = "ended";

        await session.save();

        io.to(sessionId).emit("gameEnded", {
          winner: username,
          answer: session.answer,
          players: session.players
        });

        rotateGameMaster(session, io, sessionId);

      } else {
        await session.save();

        socket.emit("wrongGuess", {
          attemptsLeft: player.attempts
        });
      }
    });

    // DISCONNECT (SESSION CLEANUP)
    socket.on("disconnecting", async () => {

      const rooms = [...socket.rooms];

      for (let room of rooms) {
        if (room === socket.id) continue;

        const session = await Session.findOne({ sessionId: room });
        if (!session) continue;

        session.players = session.players.filter(p => p.username !== socket.username);

        // 🧹 Delete session if empty
        if (session.players.length === 0) {
          await Session.deleteOne({ sessionId: room });
        } else {
          await session.save();

          io.to(room).emit("updatePlayers", {
            players: session.players,
            count: session.players.length,
            gameMaster: session.gameMaster
          });
        }
      }
    });

  });

};

// 🔁 GAME MASTER ROTATION
function rotateGameMaster(session, io, sessionId) {

  if (session.players.length === 0) return;

  const currentIndex = session.players.findIndex(
    p => p.username === session.gameMaster
  );

  const nextIndex = (currentIndex + 1) % session.players.length;

  session.gameMaster = session.players[nextIndex].username;
  session.status = "waiting";
  session.question = "";
  session.answer = "";

  session.save();

  io.to(sessionId).emit("newGameMaster", {
    gameMaster: session.gameMaster
  });
}