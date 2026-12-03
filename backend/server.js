
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

// Existing routes
const authRoutes = require("./routes/auth");
const habitRoutes = require("./routes/habits");
const mlRoutes = require("./routes/ml");
const aiRoutes = require("./routes/ai");
const dailyAnalysisRoutes = require("./routes/dailyAnalysis");

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// ======================================
// ENVIRONMENT CHECK
// ======================================

console.log("=================================");
console.log("HABIT TRACKER BACKEND");
console.log("=================================");

console.log("PORT:", PORT);
console.log(
  "MONGODB_URI:",
  process.env.MONGODB_URI ? "FOUND" : "MISSING"
);
console.log(
  "JWT_SECRET:",
  process.env.JWT_SECRET ? "FOUND" : "MISSING"
);
console.log(
  "GROQ_API_KEY:",
  process.env.GROQ_API_KEY ? "FOUND" : "MISSING"
);

console.log("=================================");

// ======================================
// MIDDLEWARE
// ======================================

app.use(cors({
  origin: true,
  credentials: true
}));

app.use(express.json({ limit: "1mb" }));

app.use(express.urlencoded({
  extended: true,
  limit: "1mb"
}));

// ======================================
// REQUEST LOGGER
// ======================================

app.use((req, res, next) => {
  console.log(
    `${new Date().toISOString()} ${req.method} ${req.originalUrl}`
  );
  next();
});

// ======================================
// DATABASE EVENTS
// ======================================

mongoose.connection.on("connected", () => {
  console.log("MongoDB connected successfully");
});

mongoose.connection.on("disconnected", () => {
  console.log("MongoDB disconnected");
});

mongoose.connection.on("error", error => {
  console.error("MongoDB error:", error.message);
});

// ======================================
// ROUTES
// ======================================

app.use("/api/auth", authRoutes);

app.use("/api/habits", habitRoutes);

app.use("/api/ml", mlRoutes);

app.use("/api/daily-analysis", dailyAnalysisRoutes);

// Only ONE chatbot route registration
app.use("/api/ai", aiRoutes);

// ======================================
// HOME ROUTE
// ======================================

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Habit Tracker Backend is running"
  });
});

// ======================================
// HEALTH CHECK
// ======================================

app.get("/api/health", (req, res) => {
  const state = mongoose.connection.readyState;

  const stateNames = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting"
  };

  res.status(state === 1 ? 200 : 503).json({
    success: state === 1,
    server: "running",
    mongodb: stateNames[state] || "unknown",
    database: state === 1
      ? mongoose.connection.name
      : null,
    groqConfigured: Boolean(process.env.GROQ_API_KEY)
  });
});

// ======================================
// POST TEST
// ======================================

app.post("/test-post", (req, res) => {
  res.json({
    success: true,
    message: "POST is working",
    body: req.body
  });
});

// ======================================
// 404 HANDLER
// ======================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
    path: req.originalUrl
  });
});

// ======================================
// GLOBAL ERROR HANDLER
// ======================================

app.use((error, req, res, next) => {
  console.error("GLOBAL ERROR:", error.message);

  if (res.headersSent) {
    return next(error);
  }

  res.status(500).json({
    success: false,
    message: "Internal server error"
  });
});

// ======================================
// MONGODB CONNECTION
// ======================================

async function connectDB() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing");
  }

  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing");
  }

  console.log("Connecting to MongoDB Atlas...");

  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 20000,
    connectTimeoutMS: 10000
  });

  console.log("MongoDB connected");
  console.log("Database:", mongoose.connection.name);
}

// ======================================
// START SERVER
// ======================================

async function startServer() {
  try {
    await connectDB();

    app.listen(PORT, "0.0.0.0", () => {
      console.log("=================================");
      console.log("Habit Tracker Backend Started");
      console.log(`Port: ${PORT}`);
      console.log(`Health: /api/health`);
      console.log(`AI Chat: /api/ai/chat`);
      console.log("=================================");
    });

  } catch (error) {
    console.error("SERVER START FAILED:", error.message);
    process.exit(1);
  }
}

startServer();
