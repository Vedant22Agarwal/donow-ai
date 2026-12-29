import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import connectDB from "./config/database.js";
import apiRoutes from "./routes/index.js";

// Stop at startup if required settings are missing
for (const key of ["JWT_SECRET", "MONGODB_URI"]) {
  if (!process.env[key]) {
    console.error(`Missing ${key} in backend/.env`);
    process.exit(1);
  }
}

const app = express();

// CORS configuration
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  credentials: true,
}));

app.use(express.json());
app.use(cookieParser());

// Centralized API routes
app.use("/api", apiRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "DoNow AI backend is running!",
    timestamp: new Date(),
  });
});

const PORT = process.env.PORT || 4000;

const startServer = async () => {
  await connectDB();

  app.listen(PORT,"0.0.0.0" ,() => {
    console.log(`DoNow AI server running on port ${PORT}`);
  });
};

startServer();