const jwt = require("jsonwebtoken");

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not set");
  }
  return secret;
}

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header) return null;
  const [scheme, token] = header.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) return null;
  return token;
}

function requireAuth(options = {}) {
  const { allowStages } = options;

  return (req, res, next) => {
    const token = extractBearerToken(req);
    if (!token) return res.status(401).json({ message: "Missing Authorization token" });

    try {
      const decoded = jwt.verify(token, getJwtSecret());
      if (allowStages && decoded?.stage && !allowStages.includes(decoded.stage)) {
        return res.status(401).json({ message: "Invalid token stage" });
      }
      req.user = decoded;
      return next();
    } catch {
      return res.status(401).json({ message: "Invalid or expired token" });
    }
  };
}

function requireRole(allowedRoles) {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

  return (req, res, next) => {
    const role = req.user?.role;
    if (!role || !roles.includes(role)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole };
