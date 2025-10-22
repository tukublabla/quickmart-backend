const jwt = require('jsonwebtoken');

// Middleware to verify JWT token
const verifyToken = (req, res, next) => {
     console.log('🔒 Middleware called!');
  // Get token from header
  const token = req.headers.authorization?.split(' ')[1];
  // Format: "Bearer TOKEN_HERE"

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'No token provided. Please login first.'
    });
  }

  try {
    // Verify token
    const secret = process.env.JWT_SECRET || 'your-secret-key';
console.log('🔒 Middleware JWT_SECRET:', secret);
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
    req.admin = decoded; // Save admin info in request
    next(); // Continue to next route
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token'
    });
  }
};

module.exports = { verifyToken };