const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const passport = require('passport');
const User = require('../models/User');
const protect = require('../middleware/authMiddleware');
const { isGoogleOAuthConfigured } = require('../config/passport');
const {
  clearAuthCookies,
  formatUser,
  getRefreshSecret,
  hashToken,
  issueTokensAndSession,
} = require('../utils/tokenHelpers');

const router = express.Router();

const getFrontendUrl = () => {
  const firstOrigin = (process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',')[0]
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .replace(/\/+$/, '');
  return firstOrigin || 'http://localhost:5173';
};

const isNetworkTimeoutError = (err) => {
  const code = String(err?.code || '').toUpperCase();
  const msg = String(err?.message || '').toLowerCase();
  return (
    ['ETIMEDOUT', 'ECONNREFUSED', 'ESOCKET', 'ENETUNREACH', 'EHOSTUNREACH', 'ECONNRESET'].includes(code) ||
    msg.includes('timeout') ||
    msg.includes('timed out')
  );
};

const sendMailWithTimeout = (transportOptions, mailOptions, timeoutMs = 10000) => {
  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    family: 4,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
    ...transportOptions,
  });

  return Promise.race([
    transporter.sendMail(mailOptions),
    new Promise((_, reject) => {
      const timer = setTimeout(() => {
        const err = new Error('SMTP connection timed out');
        err.code = 'ETIMEDOUT';
        transporter.close();
        reject(err);
      }, timeoutMs);
      if (typeof timer.unref === 'function') timer.unref();
    }),
  ]);
};

const sendViaHttpsEmailApi = async ({ to, name, resetUrl, smtpUser }) => {
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const brevoKey = (process.env.BREVO_API_KEY || '').trim();
  const fromEmail =
    (process.env.EMAIL_FROM || '').trim() || smtpUser || 'onboarding@resend.dev';

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
      <h2 style="color: #0d7377;">NEET Mock Portal Password Reset</h2>
      <p>Hi ${name},</p>
      <p>You requested a password reset for your NEET Mock Portal account. Click the link below to set a new password (valid for 1 hour):</p>
      <p>
        <a href="${resetUrl}" style="display:inline-block;padding:10px 18px;background:#0d7377;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold;">
          Reset Password
        </a>
      </p>
      <p>Or copy this URL into your browser:<br />${resetUrl}</p>
      <p>If you did not request this, please ignore this email.</p>
    </div>
  `;

  if (brevoKey) {
    if (brevoKey.startsWith('xsmtpsib-')) {
      throw new Error(
        'BREVO_API_KEY is an SMTP key (xsmtpsib-...). Please use an API key (xkeysib-...) from Brevo -> Settings -> SMTP & API -> API Keys.'
      );
    }
    const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: 'NEET Mock Portal', email: fromEmail },
        to: [{ email: to, name }],
        subject: 'Password Reset Request - NEET Mock Portal',
        htmlContent: html,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Brevo API error (${resp.status}): ${errText}`);
    }
    return true;
  }

  if (resendKey) {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `NEET Mock Portal <${fromEmail}>`,
        to: [to],
        subject: 'Password Reset Request - NEET Mock Portal',
        html,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Resend API error (${resp.status}): ${errText}`);
    }
    return true;
  }

  return false;
};

const sendPasswordResetEmail = async ({ smtpUser, smtpPass, to, name, resetUrl }) => {
  const sentViaApi = await sendViaHttpsEmailApi({ to, name, resetUrl, smtpUser });
  if (sentViaApi) return;

  const mailOptions = {
    from: `"NEET Mock Portal" <${smtpUser}>`,
    to,
    subject: 'Password Reset Request - NEET Mock Portal',
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
        <h2 style="color: #0d7377;">NEET Mock Portal Password Reset</h2>
        <p>Hi ${name},</p>
        <p>You requested a password reset for your NEET Mock Portal account. Click the link below to set a new password (valid for 1 hour):</p>
        <p>
          <a href="${resetUrl}" style="display:inline-block;padding:10px 18px;background:#0d7377;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold;">
            Reset Password
          </a>
        </p>
        <p>Or copy this URL into your browser:<br />${resetUrl}</p>
        <p>If you did not request this, please ignore this email.</p>
      </div>
    `,
  };

  try {
    await sendMailWithTimeout(
      {
        port: 465,
        secure: true,
        auth: { user: smtpUser, pass: smtpPass },
      },
      mailOptions,
      10000
    );
  } catch (primaryErr) {
    if (!isNetworkTimeoutError(primaryErr)) {
      throw primaryErr;
    }

    // Fallback to port 587 STARTTLS if port 465 is blocked/throttled by cloud host
    await sendMailWithTimeout(
      {
        port: 587,
        secure: false,
        requireTLS: true,
        auth: { user: smtpUser, pass: smtpPass },
      },
      mailOptions,
      10000
    );
  }
};

// Shared handler for /signup and /register
const handleRegister = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ message: 'Name, email, and password are required.' });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: 'Password must be at least 6 characters long.' });
    }

    const existingUser = await User.findOne({
      email: String(email).toLowerCase().trim(),
    });
    if (existingUser) {
      return res
        .status(409)
        .json({ message: 'An account with this email already exists.' });
    }

    const user = await User.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      password,
      provider: 'local',
    });

    const authPayload = await issueTokensAndSession(req, res, user);

    return res.status(201).json({
      message: 'Account created successfully.',
      ...authPayload,
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || 'Failed to register user.' });
  }
};

// POST /api/auth/signup & POST /api/auth/register
router.post('/signup', handleRegister);
router.post('/register', handleRegister);

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({
      email: String(email).toLowerCase().trim(),
    });

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (!user.password && user.provider === 'google') {
      return res.status(400).json({
        message:
          'This account was created with Google Sign-In. Please click "Continue with Google".',
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const authPayload = await issueTokensAndSession(req, res, user);

    return res.status(200).json(authPayload);
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || 'Failed to log in.' });
  }
});

// POST /api/auth/refresh
router.post('/refresh', async (req, res) => {
  try {
    const incomingRefreshToken =
      req.body?.refreshToken || req.cookies?.refreshToken;

    if (!incomingRefreshToken) {
      return res.status(401).json({ message: 'Refresh token is missing.' });
    }

    let decoded;
    try {
      decoded = jwt.verify(incomingRefreshToken, getRefreshSecret());
    } catch {
      return res
        .status(401)
        .json({ message: 'Invalid or expired refresh token.' });
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'User no longer exists.' });
    }

    const incomingHash = hashToken(incomingRefreshToken);
    const now = new Date();
    const validEntry = (user.refreshTokens || []).find(
      (entry) => entry.tokenHash === incomingHash && entry.expiresAt > now
    );

    if (!validEntry) {
      return res
        .status(401)
        .json({ message: 'Refresh token has been revoked or expired.' });
    }

    const authPayload = await issueTokensAndSession(
      req,
      res,
      user,
      incomingRefreshToken
    );

    return res.status(200).json(authPayload);
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || 'Failed to refresh token.' });
  }
});

// POST /api/auth/logout
router.post('/logout', async (req, res) => {
  try {
    const incomingRefreshToken =
      req.body?.refreshToken || req.cookies?.refreshToken;

    let targetUserId = req.user?._id || req.session?.userId || null;

    if (!targetUserId && incomingRefreshToken) {
      try {
        const decoded = jwt.verify(incomingRefreshToken, getRefreshSecret());
        targetUserId = decoded.id;
      } catch {
        // Ignore expired/invalid refresh token during logout
      }
    }

    if (targetUserId) {
      const user = await User.findById(targetUserId);
      if (user) {
        if (incomingRefreshToken) {
          const targetHash = hashToken(incomingRefreshToken);
          user.refreshTokens = (user.refreshTokens || []).filter(
            (entry) => entry.tokenHash !== targetHash
          );
        } else {
          user.refreshTokens = [];
        }
        await user.save({ validateBeforeSave: false });
      }
    }

    clearAuthCookies(res);

    if (typeof req.logout === 'function') {
      await new Promise((resolve) => {
        req.logout(() => resolve());
      });
    }

    if (req.session) {
      await new Promise((resolve) => {
        req.session.destroy(() => resolve());
      });
    }

    return res.status(200).json({ message: 'Logged out successfully.' });
  } catch (error) {
    clearAuthCookies(res);
    return res
      .status(500)
      .json({ message: error.message || 'Failed to log out cleanly.' });
  }
});

// GET /api/auth/me - Return current authenticated user (Bearer or Session)
router.get('/me', protect, (req, res) => {
  return res.status(200).json({
    user: formatUser(req.user),
    authMethod: req.authMethod,
  });
});

// GET /api/auth/google - Start Google OAuth 2.0 flow
router.get('/google', (req, res, next) => {
  if (!isGoogleOAuthConfigured()) {
    const errMsg = encodeURIComponent(
      'Google OAuth is not configured on the server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend .env.'
    );
    return res.redirect(`${getFrontendUrl()}/login?error=${errMsg}`);
  }

  return passport.authenticate('google', {
    scope: ['profile', 'email'],
    prompt: 'select_account',
  })(req, res, next);
});

// GET /api/auth/google/callback - Handle Google OAuth 2.0 callback
router.get('/google/callback', (req, res, next) => {
  const frontendUrl = getFrontendUrl();

  if (!isGoogleOAuthConfigured()) {
    return res.redirect(
      `${frontendUrl}/login?error=${encodeURIComponent('Google OAuth is not configured.')}`
    );
  }

  return passport.authenticate(
    'google',
    {
      failureRedirect: `${frontendUrl}/login?error=${encodeURIComponent('Google authentication failed. Please try again.')}`,
    },
    async (err, user) => {
      if (err || !user) {
        const msg = encodeURIComponent(
          err?.message || 'Google authentication failed.'
        );
        return res.redirect(`${frontendUrl}/login?error=${msg}`);
      }

      try {
        await new Promise((resolve, reject) => {
          req.login(user, (loginErr) => {
            if (loginErr) return reject(loginErr);
            return resolve();
          });
        });

        const { accessToken, refreshToken } = await issueTokensAndSession(
          req,
          res,
          user
        );

        if (req.session) {
          await new Promise((resolve) => {
            req.session.save(() => resolve());
          });
        }

        const redirectUrl = `${frontendUrl}/oauth-success?accessToken=${encodeURIComponent(
          accessToken
        )}&refreshToken=${encodeURIComponent(refreshToken)}`;

        return res.redirect(redirectUrl);
      } catch (tokenErr) {
        const msg = encodeURIComponent(
          tokenErr?.message || 'Could not finalize Google sign-in.'
        );
        return res.redirect(`${frontendUrl}/login?error=${msg}`);
      }
    }
  )(req, res, next);
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  let user = null;
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Email is required.' });
    }

    user = await User.findOne({
      email: String(email).toLowerCase().trim(),
    });

    if (!user) {
      return res
        .status(404)
        .json({ message: 'No account found with that email address.' });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save({ validateBeforeSave: false });

    const frontendUrl = getFrontendUrl();
    const resetUrl = `${frontendUrl}/reset-password/${resetToken}`;

    const smtpUser = (process.env.SMTP_USER || '').trim().replace(/^['"]|['"]$/g, '');
    const smtpPass = (process.env.SMTP_PASS || '')
      .trim()
      .replace(/^['"]|['"]$/g, '')
      .replace(/\s+/g, '');
    const hasHttpsEmailApi = Boolean(
      (process.env.BREVO_API_KEY || '').trim() ||
        (process.env.RESEND_API_KEY || '').trim()
    );

    const missingKeys = [];
    if (!hasHttpsEmailApi) {
      if (!smtpUser || smtpUser.includes('your_gmail_address')) {
        missingKeys.push('SMTP_USER');
      }
      if (!smtpPass || smtpPass.includes('your_gmail_app_password')) {
        missingKeys.push('SMTP_PASS');
      }
    }

    if (missingKeys.length > 0) {
      console.warn(
        `[Forgot Password - Dev Fallback] Missing/placeholder .env key(s): ${missingKeys.join(', ')}. Reset link: ${resetUrl}`
      );
      return res.status(200).json({
        message: `SMTP key(s) not configured in .env (${missingKeys.join(', ')}). Use the dev reset link below for local testing.`,
        missingKeys,
        devResetUrl: resetUrl,
      });
    }

    await sendPasswordResetEmail({
      smtpUser,
      smtpPass,
      to: user.email,
      name: user.name,
      resetUrl,
    });

    return res.status(200).json({
      message: 'Password reset link has been sent to your email address.',
    });
  } catch (error) {
    if (user) {
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      await user.save({ validateBeforeSave: false }).catch(() => {});
    }
    console.error('[Forgot Password SMTP Error]', error.code || 'ERR', error.message);

    if (isNetworkTimeoutError(error)) {
      return res.status(504).json({
        message:
          'Email server connection timed out on the backend host. Outbound Gmail SMTP (ports 465/587) may be blocked or unreachable from this server.',
      });
    }

    return res.status(500).json({
      message: error.message || 'Failed to send password reset email.',
    });
  }
});

// POST /api/auth/reset-password/:token
router.post('/reset-password/:token', async (req, res) => {
  try {
    const { password, confirmPassword } = req.body;

    if (!password) {
      return res.status(400).json({ message: 'New password is required.' });
    }
    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: 'Password must be at least 6 characters long.' });
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    const hashedToken = crypto
      .createHash('sha256')
      .update(req.params.token)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      return res
        .status(400)
        .json({ message: 'Password reset token is invalid or has expired.' });
    }

    user.password = password;
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    await user.save();

    return res.status(200).json({
      message: 'Password reset successful! You can now log in.',
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || 'Failed to reset password.' });
  }
});

module.exports = router;
