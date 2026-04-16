// client/main.js

//  Dynamic backend URL
const socket = io(
  window.location.hostname === "localhost"
    ? "http://localhost:5000"
    : "https://guessing-game-5epp.onrender.com/" // replace later when deployed
);

let username = "";
let sessionId = "";

// JOIN GAME
function join() {
  username = document.getElementById("username").value.trim();
  sessionId = document.getElementById("sessionId").value.trim();

  if (!username || !sessionId) {
    return alert("Please enter username and session ID");
  }

  socket.username = username;

  socket.emit("joinSession", { username, sessionId });

  document.getElementById("game").style.display = "block";

  addMessage(`You joined session: ${sessionId}`);
}

// START GAME
function startGame() {
  const question = document.getElementById("question").value.trim();
  const answer = document.getElementById("answer").value.trim();

  if (!question || !answer) {
    return alert("Enter question and answer");
  }

  socket.emit("startGame", {
    sessionId,
    username,
    question,
    answer
  });
}

// SEND GUESS
function sendGuess() {
  const guessInput = document.getElementById("guess");
  const guess = guessInput.value.trim();

  if (!guess) return;

  socket.emit("submitGuess", {
    sessionId,
    username,
    guess
  });

  addMessage(`You guessed: ${guess}`);
  guessInput.value = "";
}

// ================= SOCKET EVENTS =================

// PLAYER UPDATE
socket.on("updatePlayers", ({ players, count, gameMaster }) => {
  document.getElementById("players").innerText =
    `Players (${count}): ${players.map(p => p.username).join(", ")}`;

  addMessage(`Game Master: ${gameMaster}`);
});

// GAME STARTED
socket.on("gameStarted", ({ question }) => {
  document.getElementById("questionDisplay").innerText =
    `Question: ${question}`;

  addMessage("Game has started! You have 3 attempts.");
});

// WRONG GUESS
socket.on("wrongGuess", ({ attemptsLeft }) => {
  addMessage(`Wrong guess! Attempts left: ${attemptsLeft}`);
});

// GAME ENDED
socket.on("gameEnded", ({ winner, answer, players }) => {

  if (winner) {
    if (winner === username) {
      addMessage(`🎉 You have won! Answer: ${answer}`);
    } else {
      addMessage(`${winner} won! Answer: ${answer}`);
    }
  } else {
    addMessage(`⏰ Time up! Answer was: ${answer}`);
  }

  if (players) {
    addMessage("📊 Scores:");
    players.forEach(p => {
      addMessage(`${p.username}: ${p.score}`);
    });
  }

  document.getElementById("questionDisplay").innerText = "";
});

// NEW GAME MASTER
socket.on("newGameMaster", ({ gameMaster }) => {
  addMessage(`👑 New Game Master: ${gameMaster}`);
});

// ERROR HANDLING
socket.on("errorMsg", (msg) => {
  alert(msg);
});

// ================= CHAT UI =================

function addMessage(message) {
  const messagesDiv = document.getElementById("messages");

  const p = document.createElement("p");
  p.textContent = message;

  messagesDiv.appendChild(p);

  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}