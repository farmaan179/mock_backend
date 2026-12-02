const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getAccessSecret } = require('../utils/tokenHelpers');

const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.split(' ')[1]
      : null;
  const token = bearerToken || req.cookies?.accessToken || null;

  if (token) {
    try {
      const decoded = jwt.verify(token, getAccessSecret());
      const user = await User.findById(decoded.id).select(
        '-password -refreshTokens'
      );

      if (!user) {
        return res
          .status(401)
          .json({ message: 'Not authorized, user not found' });
      }

      req.user = user;
      req.authMethod = bearerToken ? 'bearer' : 'cookie';
      return next();
    } catch {
      return res
        .status(401)
        .json({ message: 'Not authorized, invalid or expired access token' });
    }
  }

  // Fallback to Passport / express-session authentication when no JWT is provided
  if (req.isAuthenticated && req.isAuthenticated() && req.user) {
    req.authMethod = 'passport-session';
    return next();
  }

  if (req.session && req.session.userId) {
    try {
      const user = await User.findById(req.session.userId).select(
        '-password -refreshTokens'
      );
      if (user) {
        req.user = user;
        req.authMethod = 'session';
        return next();
      }
    } catch {
      // Ignore lookup error and reject below
    }
  }

  return res
    .status(401)
    .json({ message: 'Not authorized, token or active session missing' });
};

module.exports = protect;
