const crypto = require('crypto');
const config = require('../config/env');

// Middleware to verify Shopify webhook HMAC signature
function verifyShopifyWebhook(req, res, next) {
  const hmac = req.get('X-Shopify-Hmac-Sha256');
  if (!hmac) {
    return res.status(401).json({ error: 'Missing HMAC header' });
  }

  const hash = crypto
    .createHmac('sha256', config.shopify.webhookSecret)
    .update(req.rawBody, 'utf8')
    .digest('base64');

  const valid = crypto.timingSafeEqual(
    Buffer.from(hash),
    Buffer.from(hmac)
  );

  if (!valid) {
    return res.status(401).json({ error: 'Invalid HMAC' });
  }

  next();
}

module.exports = { verifyShopifyWebhook };
