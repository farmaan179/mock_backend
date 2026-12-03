const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');

const cleanEnv = (val) =>
  String(val || '')
    .trim()
    .replace(/^['"]|['"]$/g, '');

const getGoogleCallbackUrl = () => {
  const explicit = cleanEnv(process.env.GOOGLE_CALLBACK_URL);
  if (explicit) return explicit;

  const renderUrl = cleanEnv(process.env.RENDER_EXTERNAL_URL).replace(/\/+$/, '');
  if (renderUrl) {
    return `${renderUrl}/api/auth/google/callback`;
  }

  return 'http://localhost:5000/api/auth/google/callback';
};

const isGoogleOAuthConfigured = () => {
  const clientId = cleanEnv(process.env.GOOGLE_CLIENT_ID);
  const clientSecret = cleanEnv(process.env.GOOGLE_CLIENT_SECRET);
  return (
    Boolean(clientId) &&
    Boolean(clientSecret) &&
    !clientId.includes('your_google_client_id') &&
    !clientSecret.includes('your_google_client_secret')
  );
};

const configurePassport = () => {
  passport.serializeUser((user, done) => {
    done(null, String(user._id));
  });

  passport.deserializeUser(async (id, done) => {
    try {
      const user = await User.findById(id).select('-password -refreshTokens');
      done(null, user || null);
    } catch (err) {
      done(err, null);
    }
  });

  if (isGoogleOAuthConfigured()) {
    const callbackURL = getGoogleCallbackUrl();

    passport.use(
      new GoogleStrategy(
        {
          clientID: cleanEnv(process.env.GOOGLE_CLIENT_ID),
          clientSecret: cleanEnv(process.env.GOOGLE_CLIENT_SECRET),
          callbackURL,
          proxy: true,
        },
        async (_accessToken, _refreshToken, profile, done) => {
          try {
            const googleId = profile.id;
            const email = profile.emails?.[0]?.value?.toLowerCase().trim();
            const name =
              profile.displayName ||
              [profile.name?.givenName, profile.name?.familyName]
                .filter(Boolean)
                .join(' ') ||
              'NEET Student';
            const avatar = profile.photos?.[0]?.value || '';

            if (!email) {
              return done(
                new Error('Google account did not provide an email address.'),
                null
              );
            }

            let user = await User.findOne({
              $or: [{ googleId }, { email }],
            });

            if (user) {
              let updated = false;
              if (!user.googleId) {
                user.googleId = googleId;
                updated = true;
              }
              if (avatar && !user.avatar) {
                user.avatar = avatar;
                updated = true;
              }
              if (updated) {
                await user.save({ validateBeforeSave: false });
              }
              return done(null, user);
            }

            user = await User.create({
              name,
              email,
              googleId,
              provider: 'google',
              avatar,
            });

            return done(null, user);
          } catch (err) {
            return done(err, null);
          }
        }
      )
    );

    console.log(`Google OAuth callback URL configured: ${callbackURL}`);
  }
};

module.exports = {
  configurePassport,
  isGoogleOAuthConfigured,
  getGoogleCallbackUrl,
};
