const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { validatePassword } = require('../config/accountValidation');

// POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (typeof username !== 'string' || !username.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required',
      });
    }

    const result = await db.query(
      'SELECT id, username, email, full_name, role, password_hash, is_active, session_version FROM users WHERE username = ? OR email = ?',
      [username.trim(), username.trim()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password',
      });
    }

    const user = result.rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch || !user.is_active) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password',
      });
    }

    // Generate JWT
    const token = jwt.sign(
      {
        id: user.id,
        sessionVersion: user.session_version,
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('Error in login:', err);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

exports.changeOwnPassword = async (req, res, next) => {
  const { currentPassword, newPassword } = req.body;
  if (typeof currentPassword !== 'string' || !currentPassword) {
    return res.status(400).json({ success: false, message: 'Enter your current password.' });
  }
  try {
    validatePassword(newPassword);
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }

  try {
    const { rows: [account] } = await db.query(
      "SELECT password_hash FROM users WHERE id = ? AND session_version = ? AND role = 'super_admin' AND is_active = 1",
      [req.user.id, req.user.session_version]
    );
    if (!account || !await bcrypt.compare(currentPassword, account.password_hash)) {
      return res.status(400).json({ success: false, message: 'The current password is incorrect or the session has ended.' });
    }
    if (await bcrypt.compare(newPassword, account.password_hash)) {
      return res.status(400).json({ success: false, message: 'Choose a different password.' });
    }
    const hash = await bcrypt.hash(newPassword, 12);
    const { rows } = await db.query(
      "UPDATE users SET password_hash = ?, session_version = session_version + 1 WHERE id = ? AND session_version = ? AND role = 'super_admin' AND is_active = 1",
      [hash, req.user.id, req.user.session_version]
    );
    if (!rows.affectedRows) {
      return res.status(401).json({ success: false, message: 'Session ended. Please sign in again.' });
    }
    res.json({ success: true, message: 'Password changed. Sign in with your new password.' });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/me
exports.getMe = async (req, res) => {
  try {
    const result = await db.query(
      'SELECT id, username, email, full_name, role, created_at FROM users WHERE id = ?',
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.json({
      success: true,
      user: result.rows[0],
    });
  } catch (err) {
    console.error('Error in getMe:', err);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};
