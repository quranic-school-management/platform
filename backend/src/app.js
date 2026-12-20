const express = require("express");
const cors = require("cors");
const errorHandler = require("./middleware/errorHandler");
const authMiddleware = require("./middleware/authMiddleware");
const requirePasswordChanged = require("./middleware/requirePasswordChanged");
const authorize = require("./middleware/authorize");
const { ROLES } = require("./config/constants");
const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const halaqatRoutes = require("./routes/halaqat");
const sessionRoutes = require("./routes/sessions");
const attendanceRoutes = require("./routes/attendance");
const recitationRoutes = require("./routes/recitations");
const app = express();
app.use(cors());
app.use(express.json());
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use(
  "/api/users",
  authMiddleware,
  requirePasswordChanged,
  authorize(ROLES.MUSHRIF),
  userRoutes,
);
app.use("/api/halaqat", authMiddleware, requirePasswordChanged, halaqatRoutes);
app.use("/api/sessions", authMiddleware, requirePasswordChanged, sessionRoutes);
app.use(
  "/api/attendance",
  authMiddleware,
  requirePasswordChanged,
  attendanceRoutes,
);
app.use(
  "/api/recitations",
  authMiddleware,
  requirePasswordChanged,
  recitationRoutes,
);
app.use((_req, res) => res.status(404).json({ error: "Route not found" }));
app.use(errorHandler);
module.exports = app;
