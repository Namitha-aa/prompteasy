import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../db.js';
import auth from '../middleware/auth.js';

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_prompteasy_key_2026';


// ==========================
// Register Local User
// ==========================
router.post('/register', async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({
      success: false,
      message: 'All fields (name, email, password) are required.'
    });
  }

  try {
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Email already registered.'
      });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      provider: 'local'
    });

    const token = jwt.sign(
      { userId: newUser._id, email: newUser.email, name: newUser.name },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    return res.status(201).json({
      success: true,
      token,
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        provider: newUser.provider
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error during registration.',
      error: error.message
    });
  }
});


// ==========================
// Login Local User
// ==========================
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      success: false,
      message: 'Email and password are required.'
    });
  }

  try {
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user || user.provider !== 'local') {
      return res.status(400).json({
        success: false,
        message: 'Invalid credentials or login provider.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Invalid credentials.'
      });
    }

    const token = jwt.sign(
      { userId: user._id, email: user.email, name: user.name },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    return res.json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        provider: user.provider
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error during login.',
      error: error.message
    });
  }
});


// ==========================
// Google Login
// ==========================
router.post('/google', async (req, res) => {
  const { credential } = req.body;

  if (!credential) {
    return res.status(400).json({
      success: false,
      message: 'Google credential token is required.'
    });
  }

  try {
    let googleUser = null;
    const isMockToken = credential.startsWith('mock-');

    if (isMockToken || !process.env.GOOGLE_CLIENT_ID) {
      console.log('Google Auth: Using simulated credentials exchange.');

      try {
        const parts = credential.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(
            Buffer.from(parts[1], 'base64').toString('utf8')
          );

          googleUser = {
            sub: payload.sub || 'mock-google-id-123',
            email: payload.email || 'mock.user@gmail.com',
            name: payload.name || 'Mock Google User'
          };
        }
      } catch {
        googleUser = {
          sub: 'mock-google-id-123',
          email: 'mock.user@gmail.com',
          name: 'Mock Google User'
        };
      }
    } else {
      const response = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${credential}`
      );
      const data = await response.json();

      if (data.error_description) {
        throw new Error(data.error_description);
      }

      if (data.aud !== process.env.GOOGLE_CLIENT_ID) {
        return res.status(400).json({
          success: false,
          message: 'Google token audience mismatch.'
        });
      }

      googleUser = {
        sub: data.sub,
        email: data.email,
        name: data.name
      };
    }

    let user = await User.findOne({ email: googleUser.email.toLowerCase() });

    if (!user) {
      user = await User.create({
        name: googleUser.name,
        email: googleUser.email.toLowerCase(),
        provider: 'google',
        providerId: googleUser.sub
      });
    }

    const token = jwt.sign(
      { userId: user._id, email: user.email, name: user.name },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    return res.json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        provider: user.provider
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error during Google authentication.',
      error: error.message
    });
  }
});


// ==========================
// Fetch Current User
// ==========================
router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    return res.json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        provider: user.provider
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server retrieving profile.',
      error: error.message
    });
  }
});


// ==========================
// Client Config
// ==========================
router.get('/config', (req, res) => {
  return res.json({
    success: true,
    googleClientId: process.env.GOOGLE_CLIENT_ID || ''
  });
});


// ✅ ONLY export
export default router;