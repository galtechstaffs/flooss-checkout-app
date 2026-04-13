const axios = require('axios');
const config = require('../config/env');

let cachedToken = null;
let tokenExpiresAt = 0;

// Step 1: Get Merchant Token
async function getMerchantToken() {
  const now = Date.now();
  if (cachedToken && now < tokenExpiresAt) {
    return cachedToken;
  }

  const formData = new FormData();
  formData.append('client_id', config.flooss.clientId);
  formData.append('client_secret', config.flooss.clientSecret);

  const res = await axios.post(
    `${config.flooss.baseUrl}/api/v1/oauth/token?grant_type=client_credentials`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );

  cachedToken = res.data.access_token;
  // Token expires in 75s, refresh at 60s to be safe
  tokenExpiresAt = now + 60 * 1000;

  return cachedToken;
}

// Step 2: Verify Customer Existence (Send OTP)
async function sendOtp(phoneNumber) {
  const token = await getMerchantToken();

  const res = await axios.post(
    `${config.flooss.baseUrl}/api/v1/bo/merchants/verify-flooss-account-with-otp`,
    { phoneNumber },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    }
  );

  return res.data;
}

// Step 3: Encrypt OTP
async function encryptOtp(otp) {
  const token = await getMerchantToken();

  const res = await axios.post(
    `${config.flooss.baseUrl}/api/v1/bo/merchants/encrypt-string`,
    {
      stringToBeEncrypted: otp,
      key: config.flooss.encryptionKey,
    },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    }
  );

  return res.data;
}

// Step 4: Verify Customer OTP
async function verifyOtp(phoneNumber, encryptedOtp) {
  const token = await getMerchantToken();

  const res = await axios.post(
    `${config.flooss.baseUrl}/api/v1/bo/merchants/verify-customer-otp`,
    { phoneNumber, encryptedOtp },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    }
  );

  return res.data;
}

// Step 5: Send Payment Request
async function sendPaymentRequest(phoneNumber, transactionAmount, merchantOrderId) {
  const token = await getMerchantToken();

  const payload = {
    merchantId: config.flooss.merchantId,
    transactionAmount,
    phoneNumber,
    merchantTransactionType: 'ONLINE_CHECKOUT',
    merchantOrderId,
  };
  console.log('[FLOOSS] Payment request payload:', JSON.stringify(payload));

  const res = await axios.post(
    `${config.flooss.baseUrl}/api/v1/bo/merchants/payment-request`,
    payload,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    }
  );

  return res.data;
}

// Step 6: Check Payment Status
async function checkPaymentStatus(phoneNumber, transactionAmount, referenceId, merchantOrderId) {
  const token = await getMerchantToken();

  const res = await axios.get(
    `${config.flooss.baseUrl}/api/v1/bo/merchants/online-checkout/status`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      data: {
        phoneNumber,
        transactionAmount,
        referenceId,
        merchantOrderId,
      },
    }
  );

  return res.data;
}

module.exports = {
  getMerchantToken,
  sendOtp,
  encryptOtp,
  verifyOtp,
  sendPaymentRequest,
  checkPaymentStatus,
};
