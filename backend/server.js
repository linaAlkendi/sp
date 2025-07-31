require('dotenv').config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { requireAuth } = require("./middleware/auth");
const app = express();
const PORT = 3000;

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is required (set it in your environment)");
}

const incidentRoutes = require("./routes/incidents");
const facilityRoutes = require("./routes/facilities");
const notificationsRoutes = require("./routes/notifications");
const predictRoute = require("./routes/predict");
const authRoutes = require("./routes/auth");
const dataRoutes = require("./routes/detailed-log"); 
const tasksRouter = require("./routes/tasks");

app.set("trust proxy", 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
  })
);

const corsOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true); // same-origin / curl / mobile apps
      if (corsOrigins.length === 0) return cb(null, true);
      return cb(null, corsOrigins.includes(origin));
    },
    credentials: true
  })
);

app.use(
  rateLimit({
    windowMs: 60 * 1000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false
  })
);

app.use(express.json({ limit: "200kb" }));

// Route bindings
app.use(
  "/auth",
  rateLimit({
    windowMs: 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false
  }),
  authRoutes
);

// Everything below requires a fully verified access token
app.use(requireAuth({ allowStages: ["access"] }));

app.use("/incidents", incidentRoutes);
app.use("/facilities", facilityRoutes);
app.use("/notifications", notificationsRoutes);
app.use("/api/predict", predictRoute);
app.use("/api/detailed-log", dataRoutes);
app.use("/api/tasks", tasksRouter);

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
