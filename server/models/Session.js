// server/models/Session.js
const mongoose = require("mongoose");

const playerSchema = new mongoose.Schema({
  username: String,
  score: { type: Number, default: 0 },
  attempts: { type: Number, default: 3 }
});

const sessionSchema = new mongoose.Schema({
  sessionId: String,
  players: [playerSchema],
  gameMaster: String,
  question: String,
  answer: String,
  status: { type: String, default: "waiting" }
});

module.exports = mongoose.model("Session", sessionSchema);