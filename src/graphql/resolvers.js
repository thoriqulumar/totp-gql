const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { generateToken, getUserFromToken } = require('../utils/jwt');
const {
  generateTotpSecret,
  generateQRCode,
  verifyTotpToken,
} = require('../utils/totp');

const resolvers = {
  // Query resolvers
  me: async (args, context) => {
    const userId = getUserFromToken(context);
    if (!userId) {
      throw new Error('Not authenticated');
    }

    const user = await User.findByPk(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Require TOTP to be enabled for full access
    if (!user.totpEnabled) {
      throw new Error('Two-factor authentication is required. Please setup TOTP first.');
    }

    return {
      id: user.id,
      email: user.email,
      totpEnabled: user.totpEnabled,
    };
  },

  // Mutation resolvers
  register: async ({ email, password }) => {
    // Check if user already exists
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      throw new Error('User already exists');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = await User.create({
      email,
      password: hashedPassword,
      totpEnabled: false,
    });

    // Generate token
    const token = generateToken(user.id);

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        totpEnabled: user.totpEnabled,
      },
      requireTotp: false,
    };
  },

  login: async ({ email, password }) => {
    // Find user
    const user = await User.findOne({ where: { email } });
    if (!user) {
      throw new Error('Invalid credentials');
    }

    // Verify password
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      throw new Error('Invalid credentials');
    }

    // If TOTP is enabled, don't return token yet
    if (user.totpEnabled) {
      return {
        token: '',
        user: {
          id: user.id,
          email: user.email,
          totpEnabled: user.totpEnabled,
        },
        requireTotp: true,
      };
    }

    // Generate token for users without TOTP
    const token = generateToken(user.id);

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        totpEnabled: user.totpEnabled,
      },
      requireTotp: false,
    };
  },

  setupTotp: async (args, context) => {
    const userId = getUserFromToken(context);
    if (!userId) {
      throw new Error('Not authenticated');
    }

    const user = await User.findByPk(userId);
    if (!user) {
      throw new Error('User not found');
    }

    if (user.totpEnabled) {
      throw new Error('TOTP already enabled');
    }

    // Generate TOTP secret
    const secret = generateTotpSecret(user.email);

    // Save the secret (but don't enable yet)
    user.totpSecret = secret.base32;
    await user.save();

    // Generate QR code
    const qrCode = await generateQRCode(secret.otpauth_url);
    console.log('Generated QR Code URL:', qrCode);
    return {
      qrCode,
      secret: secret.base32,
    };
  },

  verifyTotp: async ({ token }, context) => {
    const userId = getUserFromToken(context);
    if (!userId) {
      throw new Error('Not authenticated');
    }

    const user = await User.findByPk(userId);
    if (!user) {
      throw new Error('User not found');
    }

    if (!user.totpSecret) {
      throw new Error('TOTP not setup');
    }

    // Verify the token
    const isValid = verifyTotpToken(user.totpSecret, token);

    if (isValid) {
      // Enable TOTP for the user
      user.totpEnabled = true;
      await user.save();

      return {
        success: true,
        message: 'TOTP successfully enabled',
      };
    }

    return {
      success: false,
      message: 'Invalid TOTP token',
    };
  },

  verifyTotpLogin: async ({ email, token }) => {
    // Find user
    const user = await User.findOne({ where: { email } });
    if (!user) {
      throw new Error('Invalid credentials');
    }

    if (!user.totpEnabled || !user.totpSecret) {
      throw new Error('TOTP not enabled for this user');
    }

    // Verify the TOTP token
    const isValid = verifyTotpToken(user.totpSecret, token);

    if (!isValid) {
      throw new Error('Invalid TOTP token');
    }

    // Generate token after successful TOTP verification
    const authToken = generateToken(user.id);

    return {
      token: authToken,
      user: {
        id: user.id,
        email: user.email,
        totpEnabled: user.totpEnabled,
      },
      requireTotp: false,
    };
  },
};

module.exports = resolvers;
