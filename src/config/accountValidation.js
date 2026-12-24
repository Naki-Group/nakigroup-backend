function readAccountDetails({ username, email, fullName, password }) {
  const details = {
    username: typeof username === 'string' ? username.trim() : '',
    email: typeof email === 'string' ? email.trim().toLowerCase() : '',
    fullName: typeof fullName === 'string' ? fullName.trim() : '',
    password,
  };
  if (!/^[a-zA-Z0-9._-]{3,50}$/.test(details.username)) {
    throw new Error('Use 3 to 50 letters, digits, periods, underscores or hyphens for the username.');
  }
  if (details.email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email)) {
    throw new Error('Enter a valid email address of up to 100 characters.');
  }
  if (!details.fullName || details.fullName.length > 100) {
    throw new Error('Enter a name of up to 100 characters.');
  }
  validatePassword(password);
  return details;
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Use a password with at least 12 characters and at most 72 UTF-8 bytes.');
  }
}

module.exports = { readAccountDetails, validatePassword };
