const express = require('express');
const router = express.Router();
const floossApi = require('../services/flooss-api');
const encryption = require('../services/encryption');
const config = require('../config/env');

// In-memory store for active payment sessions
// In production, use Redis or a database
const sessions = new Map();

// POST /api/flooss/send-otp
router.post('/send-otp', async (req, res) => {
  try {
    const { phoneNumber, orderId, orderAmount } = req.body;

    if (!phoneNumber || !orderId || orderAmount === undefined || orderAmount === null || orderAmount === '') {
      return res.status(400).json({ error: 'phoneNumber, orderId, and orderAmount are required' });
    }

    if (!/^\d{8}$/.test(phoneNumber)) {
      return res.status(400).json({ error: 'Phone number must be 8 digits' });
    }

    const amount = parseFloat(orderAmount);
    if (amount < 10 || amount > 1000) {
      return res.status(400).json({ error: 'Amount must be between BHD 10 and BHD 1,000' });
    }

    const result = await floossApi.sendOtp(phoneNumber);

    // Store session data
    sessions.set(orderId, {
      phoneNumber,
      orderAmount: amount,
      orderId,
      otpSentAt: Date.now(),
      status: 'otp_sent',
    });

    res.json({ success: true, message: result.message || result });
  } catch (err) {
    console.error('Send OTP error:', err.response?.data || err.message);
    res.status(500).json({
      error: 'Failed to send OTP',
      details: err.response?.data?.message || err.message,
    });
  }
});

// POST /api/flooss/verify-otp
router.post('/verify-otp', async (req, res) => {
  try {
    const { phoneNumber, otp, orderId } = req.body;

    if (!phoneNumber || !otp || !orderId) {
      return res.status(400).json({ error: 'phoneNumber, otp, and orderId are required' });
    }

    // Step 3: Encrypt OTP via FLOOSS API
    const encryptResult = await floossApi.encryptOtp(otp);
    const encryptedOtp = encryptResult.data || encryptResult;

    // Step 4: Verify OTP
    const verifyResult = await floossApi.verifyOtp(phoneNumber, encryptedOtp);

    const session = sessions.get(orderId);
    if (session) {
      session.status = 'otp_verified';
    }

    res.json({ success: true, message: verifyResult.message || verifyResult });
  } catch (err) {
    console.error('Verify OTP error:', err.response?.data || err.message);
    res.status(500).json({
      error: 'Failed to verify OTP',
      details: err.response?.data?.message || err.message,
    });
  }
});

// POST /api/flooss/payment-request
router.post('/payment-request', async (req, res) => {
  try {
    const { orderId } = req.body;

    const session = sessions.get(orderId);
    if (!session) {
      return res.status(400).json({ error: 'No active session for this order' });
    }

    if (session.status !== 'otp_verified') {
      return res.status(400).json({ error: 'OTP not yet verified' });
    }

    // Step 5: Send payment request
    const result = await floossApi.sendPaymentRequest(
      session.phoneNumber,
      session.orderAmount,
      session.orderId
    );
    console.log('test');
    
    if (result.code === 0) {
      session.status = 'payment_requested';
      session.referenceId = result.data?.referenceId;

      res.json({
        success: true,
        referenceId: result.data?.referenceId,
        message: result.message,
      });
    } else {
      res.json({
        success: false,
        code: result.code,
        message: result.message,
      });
    }
  } catch (err) {
    console.error('Payment request error:', err.response?.data || err.message);
    res.status(500).json({
      error: 'Failed to send payment request',
      details: err.response?.data?.message || err.message,
    });
  }
});

// POST /api/flooss/check-status
router.post('/check-status', async (req, res) => {
  try {
    const { orderId } = req.body;

    const session = sessions.get(orderId);
    if (!session || !session.referenceId) {
      return res.status(400).json({ error: 'No active payment session for this order' });
    }

    // Step 6: Check payment status
    const result = await floossApi.checkPaymentStatus(
      session.phoneNumber,
      session.orderAmount,
      session.referenceId,
      session.orderId
    );

    const code = result.code?.toString();

    if (code === '0') {
      session.status = 'payment_success';
      return res.json({ success: true, status: 'SUCCESS', message: result.message });
    }

    if (code === '5006') {
      return res.json({ success: true, status: 'PENDING', message: 'Payment in progress' });
    }

    // Payment failed
    session.status = 'payment_failed';
    return res.json({ success: false, status: 'FAILED', code, message: result.message });
  } catch (err) {
    console.error('Check status error:', err.response?.data || err.message);
    res.status(500).json({
      error: 'Failed to check payment status',
      details: err.response?.data?.message || err.message,
    });
  }
});

// Export sessions for use in webhook handlers
router.sessions = sessions;

module.exports = router;
