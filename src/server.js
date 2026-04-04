const express = require('express');
const cors = require('cors');
const path = require('path');
const config = require('./config/env');

const app = express();

// CORS
app.use(cors());

// Raw body for Shopify webhook HMAC verification
app.use('/webhook/shopify', express.json({
  verify: (req, _res, buf) => {
    req.rawBody = buf.toString('utf8');
  },
}));

// JSON parsing for all other routes
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Cookie parser for OAuth nonce
const cookieParser = require('cookie-parser');
app.use(cookieParser());

// Static files (verification page)
app.use(express.static(path.join(__dirname, 'public')));

// Routes
const floossRoutes = require('./routes/flooss');
const webhookFlooss = require('./routes/webhook-flooss');
const webhookShopify = require('./routes/webhook-shopify');
const shopifyOauth = require('./routes/shopify-oauth');

app.use('/api/flooss', floossRoutes);
app.use('/webhook/flooss', webhookFlooss);
app.use('/webhook/shopify', webhookShopify);
app.use('/shopify', shopifyOauth);

// Verification page route
app.get('/flooss/verify', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'verify.html'));
});

// Root route
app.get('/', (_req, res) => {
  res.json({ app: 'FLOOSS Pay', status: 'running', verify: `${config.server.baseUrl}/flooss/verify` });
});

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Start server
app.listen(config.server.port, () => {
  console.log(`FLOOSS-Shopify server running on port ${config.server.port}`);
  console.log(`Verification page: ${config.server.baseUrl}/flooss/verify`);
  console.log(`Health check: http://localhost:${config.server.port}/health`);
});
