// Authentication Routes
// This file handles admin registration and login

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');

const router = express.Router();
const prisma = new PrismaClient();

// Secret key for JWT tokens (in real app, put this in .env file!)
const JWT_SECRET = process.env.JWT_SECRET || 'my-quickmart-super-secret-2025';
console.log('🔑 Auth JWT_SECRET:', JWT_SECRET);

// ========== REGISTER ADMIN ==========
// POST /api/auth/register
// Creates a new admin account
router.post('/register', async (req, res) => {
  try {
    const { username, password } = req.body;

    // Check if username is provided
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required'
      });
    }

    // Check if admin already exists
    const existingAdmin = await prisma.admin.findUnique({
      where: { username }
    });

    if (existingAdmin) {
      return res.status(400).json({
        success: false,
        message: 'Username already exists'
      });
    }

    // Hash (encrypt) the password
    // bcrypt converts "mypassword123" into something like "$2a$10$xyz..."
    // This way, even if database is hacked, passwords are safe!
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create admin in database with encrypted password
    const admin = await prisma.admin.create({
      data: {
        username,
        password: hashedPassword
      }
    });

    // Don't send password back in response!
    res.status(201).json({
      success: true,
      message: 'Admin registered successfully',
      data: {
        id: admin.id,
        username: admin.username
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error registering admin',
      error: error.message
    });
  }
});

// ========== LOGIN ADMIN ==========
// POST /api/auth/login
// Logs in admin and returns a token
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    // Check if credentials provided
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required'
      });
    }

    // Find admin by username
    const admin = await prisma.admin.findUnique({
      where: { username }
    });

    // If admin doesn't exist
    if (!admin) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password'
      });
    }

    // Compare provided password with hashed password in database
    // bcrypt.compare checks if "mypassword123" matches the encrypted version
    const isPasswordValid = await bcrypt.compare(password, admin.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password'
      });
    }

    // Password is correct! Create JWT token
    // Token contains admin ID and username
    // Token expires in 7 days
    const token = jwt.sign(
      { 
        adminId: admin.id,
        username: admin.username 
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Send token back to admin
    // Admin will include this token in future requests to prove they're logged in
    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        admin: {
          id: admin.id,
          username: admin.username
        }
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error logging in',
      error: error.message
    });
  }
});

// ========== VERIFY TOKEN ==========
// GET /api/auth/verify
// Checks if token is still valid (optional route, for checking login status)
router.get('/verify', async (req, res) => {
  try {
    // Get token from request header
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No token provided'
      });
    }

    // Verify token
    const decoded = jwt.verify(token, JWT_SECRET);

    // Find admin
    const admin = await prisma.admin.findUnique({
      where: { id: decoded.adminId }
    });

    if (!admin) {
      return res.status(401).json({
        success: false,
        message: 'Admin not found'
      });
    }

    res.json({
      success: true,
      data: {
        id: admin.id,
        username: admin.username
      }
    });

  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Invalid or expired token'
    });
  }
});

module.exports = router;