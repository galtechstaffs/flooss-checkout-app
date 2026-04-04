const crypto = require('crypto');

const ALGORITHM = 'aes-128-cbc';

/**
 * Encrypt a string using AES-128-CBC.
 * Returns base64 string of IV + ciphertext (matching FLOOSS expected format).
 */
function encryptAES(plainText, keyHex) {
  const key = Buffer.from(keyHex, 'hex');
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(plainText, 'utf8');
  encrypted = Buffer.concat([encrypted, cipher.final()]);

  // FLOOSS expects: 16-byte IV + encrypted data, base64 encoded
  const combined = Buffer.concat([iv, encrypted]);
  return combined.toString('base64');
}

module.exports = { encryptAES };
