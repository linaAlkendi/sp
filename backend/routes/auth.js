
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();
const USERS_FILE = path.join(__dirname, "../data/users.json");

require("dotenv").config();
const JWT_SECRET = process.env.JWT_SECRET;
const FLASK_HOST_NAME = process.env.FLASK_HOST_NAME;

function getJwtSecret() {
  if (!JWT_SECRET) throw new Error("JWT_SECRET is not set");
  return JWT_SECRET;
}

// Wake up the Flask API silently (best-effort)
if (FLASK_HOST_NAME) {
  fetch(`${FLASK_HOST_NAME}/ping`)
    .then(() => console.log("Flask server warmed up."))
    .catch((err) => console.warn("Flask wake-up failed", err));
}

function getAllUsers() {
  const data = fs.readFileSync(USERS_FILE, "utf-8");
  return JSON.parse(data);
}

// OTP storage (hashed) with short expiry
const otpByUsername = new Map(); // username -> { otpHash, expiresAtMs, attemptsLeft }

function generateOtp() {
  return crypto.randomInt(0, 1000000).toString().padStart(6, "0");
}

function hashOtp(otp) {
  return crypto.createHash("sha256").update(otp).digest("hex");
}

// تسجيل الدخول (username+password) -> returns short-lived OTP token
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: "username and password are required" });
    }

    // البحث عن المستخدم
    const users = getAllUsers();
    const user = users.find((u) => u.username === username);
    if (!user) {
      return res.status(401).json({ message: "اسم المستخدم غير موجود" });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ message: "كلمة المرور غير صحيحة" });
    }

    const otp = generateOtp();
    otpByUsername.set(user.username, {
      otpHash: hashOtp(otp),
      expiresAtMs: Date.now() + 5 * 60 * 1000,
      attemptsLeft: 5
    });

    // NOTE: still printed to console because there is no delivery channel configured.
    console.log(`OTP for ${username}: ${otp}`);

    const otpToken = jwt.sign(
      { id: user.id, username: user.username, role: user.role, stage: "otp" },
      getJwtSecret(),
      { expiresIn: "10m" }
    );

    res.json({
      message: "تم تسجيل الدخول بنجاح. يرجى إدخال رمز التحقق.",
      otpToken,
      role: user.role,
      username: user.username
    });
  } catch (err) {
    console.error("خطأ أثناء تسجيل الدخول:", err);
    res.status(500).json({ message: "حدث خطأ في الخادم" });
  }
});

// التحقق من OTP
router.post("/verify-otp", (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ message: "مفقود توكن التفويض" });
    }

    const token = authHeader.split(" ")[1];
    if (!token) {
      return res.status(401).json({ message: "مفقود توكن التفويض" });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch {
      return res.status(401).json({ message: "توكن غير صالح أو منتهي" });
    }

    const { username } = decoded;
    if (decoded.stage !== "otp") {
      return res.status(401).json({ message: "توكن غير صالح" });
    }
    const sentOtp = req.body.otp;

    if (!sentOtp) {
      return res.status(400).json({ message: "يرجى إرسال رمز التحقق" });
    }

    const otpEntry = otpByUsername.get(username);
    if (!otpEntry) {
      return res.status(400).json({ message: "رمز التحقق غير موجود أو منتهي" });
    }
    if (Date.now() > otpEntry.expiresAtMs) {
      otpByUsername.delete(username);
      return res.status(400).json({ message: "رمز التحقق غير موجود أو منتهي" });
    }
    if (otpEntry.attemptsLeft <= 0) {
      otpByUsername.delete(username);
      return res.status(429).json({ message: "محاولات كثيرة. حاول لاحقاً" });
    }

    const sentHash = hashOtp(String(sentOtp));
    if (sentHash !== otpEntry.otpHash) {
      otpEntry.attemptsLeft -= 1;
      return res.status(401).json({ message: "رمز التحقق غير صحيح" });
    }

    otpByUsername.delete(username);

    const accessToken = jwt.sign(
      { id: decoded.id, username: decoded.username, role: decoded.role, stage: "access" },
      getJwtSecret(),
      { expiresIn: "1h" }
    );

    res.json({ message: "تم التحقق من رمز التحقق بنجاح", token: accessToken });
  } catch (err) {
    console.error("خطأ أثناء التحقق من OTP:", err);
    res.status(500).json({ message: "حدث خطأ في الخادم" });
  }
});

// GET users by role
router.get(
  "/by-role/:role",
  requireAuth({ allowStages: ["access"] }),
  requireRole(["مشرف صيانة", "مدير عمليات"]),
  (req, res) => {
  const roleName = req.params.role;
  const users = getAllUsers();
  const filtered = users
    .filter((u) => u.role === roleName)
    .map((u) => ({ id: u.id, username: u.username, role: u.role }));
  res.json(filtered);
});

module.exports = router;
