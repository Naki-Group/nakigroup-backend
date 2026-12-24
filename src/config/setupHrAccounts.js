const bcrypt = require('bcryptjs');
const db = require('./db');
const { readAccountDetails, validatePassword } = require('./accountValidation');

async function setup() {
  const account = readAccountDetails({
    username: process.env.SUPER_ADMIN_USERNAME,
    email: process.env.SUPER_ADMIN_EMAIL,
    fullName: process.env.SUPER_ADMIN_FULL_NAME,
  });
  const password = process.env.SUPER_ADMIN_PASSWORD;
  validatePassword(password);
  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32 ||
      process.env.JWT_SECRET === 'naki_group_secret_jwt_token_2026_xyz') {
    throw new Error('Configure a private JWT_SECRET of at least 32 bytes before provisioning Super Admin.');
  }

  for (const migration of [
    'ALTER TABLE users ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1',
    'ALTER TABLE users ADD COLUMN session_version INT UNSIGNED NOT NULL DEFAULT 0',
  ]) {
    try {
      await db.query(migration);
    } catch (err) {
      if (err.code !== 'ER_DUP_FIELDNAME') throw err;
    }
  }

  const hash = await bcrypt.hash(password, 12);
  try {
    await db.query(
      "INSERT INTO users (username, email, full_name, password_hash, role) VALUES (?, ?, ?, ?, 'super_admin')",
      [account.username, account.email, account.fullName, hash]
    );
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      throw new Error('The username or email already exists. No account was changed.');
    }
    throw new Error(`Could not create the Super Admin account (${err.code || 'database error'}).`);
  }
  console.log('Super Admin created. Remove SUPER_ADMIN_PASSWORD from the setup environment.');
}

setup().catch(err => {
  console.error(err.message);
  process.exitCode = 1;
}).finally(() => db.pool.end());
