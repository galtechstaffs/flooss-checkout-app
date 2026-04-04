const express = require('express');
const axios = require('axios');
const crypto = require('crypto');
const config = require('../config/env');
const shopifyApi = require('../services/shopify-api');

const router = express.Router();

// Store nonce in memory (works for single-server setup)
let storedNonce = null;

// GET /shopify/install — Redirect store owner to Shopify OAuth
router.get('/install', (req, res) => {
  const scopes = 'read_orders,write_orders';
  const redirectUri = `${config.server.baseUrl}/shopify/callback`;
  storedNonce = crypto.randomBytes(16).toString('hex');

  const installUrl = `https://${config.shopify.storeUrl}/admin/oauth/authorize` +
    `?client_id=${config.shopify.apiKey}` +
    `&scope=${scopes}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&state=${storedNonce}`;

  res.redirect(installUrl);
});

// GET /shopify/callback — Exchange code for permanent access token
router.get('/callback', async (req, res) => {
  try {
    const { code, shop, state, hmac } = req.query;

    console.log('[OAuth Callback] Received:', { shop, code: code?.substring(0, 8) + '...', state, hmac });

    // Verify nonce
    if (!storedNonce || state !== storedNonce) {
      console.error('[OAuth Callback] Nonce mismatch:', { expected: storedNonce, got: state });
      return res.status(403).send('Invalid state parameter. Please try installing again from /shopify/install');
    }
    storedNonce = null; // Clear after use

    // Verify HMAC
    const queryParams = { ...req.query };
    delete queryParams.hmac;
    const sortedParams = Object.keys(queryParams)
      .sort()
      .map((key) => `${key}=${queryParams[key]}`)
      .join('&');
    const digest = crypto
      .createHmac('sha256', config.shopify.apiSecret)
      .update(sortedParams)
      .digest('hex');

    if (digest !== hmac) {
      console.error('[OAuth Callback] HMAC mismatch');
      return res.status(403).send('Invalid HMAC signature. Please try installing again from /shopify/install');
    }

    // Exchange code for access token
    const tokenRes = await axios.post(
      `https://${shop}/admin/oauth/access_token`,
      {
        client_id: config.shopify.apiKey,
        client_secret: config.shopify.apiSecret,
        code,
      }
    );

    const accessToken = tokenRes.data.access_token;

    console.log('=== SHOPIFY ACCESS TOKEN ===');
    console.log(`Store: ${shop}`);
    console.log(`Token: ${accessToken}`);
    console.log('Save this token to your .env file as SHOPIFY_ADMIN_API_TOKEN');
    console.log('============================');

    // Register webhooks
    try {
      await shopifyApi.registerWebhook(
        'orders/create',
        `${config.server.baseUrl}/webhook/shopify/orders-create`
      );
      console.log('Webhook orders/create registered');
    } catch (err) {
      console.error('Failed to register webhook:', err.response?.data || err.message);
    }

    res.send(`
      <html>
        <body style="font-family: sans-serif; text-align: center; padding: 50px;">
          <h1>App Installed Successfully!</h1>
          <p>FLOOSS payment integration is now connected to <strong>${shop}</strong></p>
          <p style="background: #f0f0f0; padding: 15px; border-radius: 8px; word-break: break-all;">
            Access Token: <code>${accessToken}</code>
          </p>
          <p><strong>Save this token in your .env file as SHOPIFY_ADMIN_API_TOKEN, then restart the server.</strong></p>
        </body>
      </html>
    `);
  } catch (err) {
    console.error('[OAuth Callback] Error:', err.response?.data || err.message);
    res.status(500).send(`
      <html>
        <body style="font-family: sans-serif; text-align: center; padding: 50px;">
          <h1>Installation Failed</h1>
          <p style="color: red;">${err.response?.data?.error_description || err.message}</p>
          <a href="/shopify/install">Try again</a>
        </body>
      </html>
    `);
  }
});

module.exports = router;
