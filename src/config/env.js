require('dotenv').config();

module.exports = {
  flooss: {
    baseUrl: process.env.FLOOSS_BASE_URL,
    merchantId: parseInt(process.env.FLOOSS_MERCHANT_ID, 10),
    clientId: process.env.FLOOSS_CLIENT_ID,
    clientSecret: process.env.FLOOSS_CLIENT_SECRET,
    merchantEmail: process.env.FLOOSS_MERCHANT_EMAIL,
    merchantPassword: process.env.FLOOSS_MERCHANT_PASSWORD,
    encryptionKey: process.env.FLOOSS_ENCRYPTION_KEY,
  },
  shopify: {
    storeUrl: process.env.SHOPIFY_STORE_URL,
    apiKey: process.env.SHOPIFY_API_KEY,
    apiSecret: process.env.SHOPIFY_API_SECRET,
    adminApiToken: process.env.SHOPIFY_ADMIN_API_TOKEN,
    webhookSecret: process.env.SHOPIFY_WEBHOOK_SECRET,
    apiVersion: process.env.SHOPIFY_API_VERSION || '2026-04',
  },
  server: {
    port: parseInt(process.env.PORT, 10) || 3000,
    baseUrl: process.env.BASE_URL,
  },
};
