const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { readAccountDetails, validatePassword } = require('../config/accountValidation');

const hrRoles = "role IN ('hr', 'admin')";

exports.list = async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT id, username, email, full_name, is_active FROM users WHERE ${hrRoles} ORDER BY username`
    );
    res.json({ success: true, accounts: rows });
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  let account;
  try {
    account = readAccountDetails(req.body);
    validatePassword(req.body.password);
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }

  try {
    const hash = await bcrypt.hash(req.body.password, 12);
    await db.query(
      "INSERT INTO users (username, email, full_name, password_hash, role) VALUES (?, ?, ?, ?, 'hr')",
      [account.username, account.email, account.fullName, hash]
    );
    res.status(201).json({ success: true, message: 'HR account created.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Username or email already exists.' });
    }
    next(err);
  }
};

exports.updateDetails = async (req, res, next) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid account.' });
  }
  let account;
  try {
    account = readAccountDetails(req.body);
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }

  try {
    const { rows } = await db.query(
      `UPDATE users SET username = ?, email = ?, full_name = ? WHERE id = ? AND ${hrRoles}`,
      [account.username, account.email, account.fullName, Number(req.params.id)]
    );
    if (!rows.affectedRows) return accountNotFound(res);
    res.json({ success: true, message: 'HR account updated.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Username or email already exists.' });
    }
    next(err);
  }
};

exports.setStatus = async (req, res, next) => {
  const { active } = req.body;
  if (typeof active !== 'boolean' || !validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid account or status.' });
  }

  try {
    const { rows } = await db.query(
      `UPDATE users SET session_version = session_version + (is_active <> ?), is_active = ?
       WHERE id = ? AND ${hrRoles}`,
      [Number(active), Number(active), Number(req.params.id)]
    );
    if (!rows.affectedRows) return accountNotFound(res);
    res.json({ success: true, message: active ? 'HR account enabled.' : 'HR account disabled.' });
  } catch (err) {
    next(err);
  }
};

exports.resetPassword = async (req, res, next) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid account.' });
  }
  try {
    validatePassword(req.body.password);
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }

  try {
    const hash = await bcrypt.hash(req.body.password, 12);
    const { rows } = await db.query(
      `UPDATE users SET password_hash = ?, session_version = session_version + 1 WHERE id = ? AND ${hrRoles}`,
      [hash, Number(req.params.id)]
    );
    if (!rows.affectedRows) return accountNotFound(res);
    res.json({ success: true, message: 'Password reset. Existing sessions have ended.' });
  } catch (err) {
    next(err);
  }
};

function validId(id) {
  return /^[1-9]\d{0,9}$/.test(id) && Number(id) <= 2147483647;
}

function accountNotFound(res) {
  return res.status(404).json({ success: false, message: 'HR account not found.' });
}
