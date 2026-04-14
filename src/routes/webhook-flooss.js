const express = require('express');
const router = express.Router();
const shopifyApi = require('../services/shopify-api');
const shopifyWebhook = require('./webhook-shopify');

// POST /webhook/flooss
// Step 7: FLOOSS sends payment confirmation webhook
router.post('/', async (req, res) => {
  try {
    const { status, transactionNumber, merchantOrderId } = req.body;

    console.log(`[FLOOSS Webhook] Received: status=${status}, txn=${transactionNumber}, order=${merchantOrderId}`);

    if (!merchantOrderId) {
      return res.status(400).json({ error: 'Missing merchantOrderId' });
    }

    if (status === 'Success' || status === 'SUCCEED') {
      // Look up the Shopify order and mark as paid
      const order = await shopifyApi.getOrderByName(merchantOrderId);

      if (!order) {
        console.error(`[FLOOSS Webhook] Order not found: ${merchantOrderId}`);
        return res.status(404).json({ error: 'Order not found in Shopify' });
      }

      const result = await shopifyApi.markOrderAsPaid(order.id);

      if (result.userErrors?.length > 0) {
        console.error('[FLOOSS Webhook] Mark as paid errors:', result.userErrors);
        return res.status(500).json({ error: 'Failed to mark order as paid', details: result.userErrors });
      }

      shopifyWebhook.clearCancelTimer(merchantOrderId);
      console.log(`[FLOOSS Webhook] Order ${merchantOrderId} marked as paid`);
      return res.json({ success: true, message: 'Order marked as paid' });
    }

    console.log(`[FLOOSS Webhook] Non-success status: ${status}`);
    res.json({ success: false, message: `Status: ${status}` });
  } catch (err) {
    console.error('[FLOOSS Webhook] Error:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
