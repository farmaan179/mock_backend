const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const getAccessSecret = () =>
  (process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET || '').trim();

const getRefreshSecret = () =>
  (process.env.REFRESH_TOKEN_SECRET || process.env.JWT_SECRET || '').trim();

const parseDurationMs = (durationStr, fallbackMs) => {
  if (!durationStr) return fallbackMs;
  const match = /^(\d+)([smhd])$/i.exec(String(durationStr).trim());
  if (!match) return fallbackMs;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return value * (multipliers[unit] || 1000);
};

const hashToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

const formatUser = (user) => ({
  id: user._id,
  _id: user._id,
  name: user.name,
  email: user.email,
  provider: user.provider || 'local',
  avatar: user.avatar || '',
});

const generateAccessToken = (user) => {
  return jwt.sign(
    { id: user._id, email: user.email },
    getAccessSecret(),
    { expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || '15m' }
  );
};

const generateRefreshToken = (user) => {
  return jwt.sign(
    { id: user._id, jti: crypto.randomUUID() },
    getRefreshSecret(),
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d' }
  );
};

const getCookieOptions = (maxAgeMs) => {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    maxAge: maxAgeMs,
  };
};

const setAuthCookies = (res, accessToken, refreshToken) => {
  const accessMaxAge = parseDurationMs(
    process.env.ACCESS_TOKEN_EXPIRES_IN,
    15 * 60 * 1000
  );
  const refreshMaxAge = parseDurationMs(
    process.env.REFRESH_TOKEN_EXPIRES_IN,
    7 * 24 * 60 * 60 * 1000
  );

  res.cookie('accessToken', accessToken, getCookieOptions(accessMaxAge));
  res.cookie('refreshToken', refreshToken, getCookieOptions(refreshMaxAge));
};

const clearAuthCookies = (res) => {
  const isProd = process.env.NODE_ENV === 'production';
  const baseOpts = {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
  };
  res.clearCookie('accessToken', baseOpts);
  res.clearCookie('refreshToken', baseOpts);
  res.clearCookie('connect.sid', baseOpts);
};

const issueTokensAndSession = async (req, res, user, oldRefreshToken = null) => {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  const refreshDurationMs = parseDurationMs(
    process.env.REFRESH_TOKEN_EXPIRES_IN,
    7 * 24 * 60 * 60 * 1000
  );
  const now = new Date();
  const oldHash = oldRefreshToken ? hashToken(oldRefreshToken) : null;

  const activeTokens = (user.refreshTokens || []).filter(
    (entry) => entry.expiresAt > now && entry.tokenHash !== oldHash
  );

  activeTokens.push({
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + refreshDurationMs),
  });

  // Keep at most the 10 most recent active refresh tokens per user
  user.refreshTokens = activeTokens.slice(-10);
  await user.save({ validateBeforeSave: false });

  if (req.session) {
    req.session.userId = String(user._id);
  }

  setAuthCookies(res, accessToken, refreshToken);

  return {
    user: formatUser(user),
    accessToken,
    refreshToken,
    token: accessToken,
  };
};

module.exports = {
  getAccessSecret,
  getRefreshSecret,
  hashToken,
  formatUser,
  generateAccessToken,
  generateRefreshToken,
  setAuthCookies,
  clearAuthCookies,
  issueTokensAndSession,
};
