const express = require('express');
const router = express.Router();
const { verifyShopifyWebhook } = require('../middleware/auth');
const shopifyApi = require('../services/shopify-api');
const config = require('../config/env');

// Auto-cancel timeout: 30 minutes
const CANCEL_TIMEOUT_MS = 30 * 60 * 1000;

// Track pending FLOOSS orders (orderName -> order data)
const pendingOrders = new Map();

// POST /webhook/shopify/orders-create
router.post('/orders-create', verifyShopifyWebhook, async (req, res) => {
  // Respond immediately to Shopify (must reply within 5 seconds)
  res.status(200).send('OK');

  try {
    const order = req.body;
    const paymentMethod = order.payment_gateway_names?.[0] || '';
    const gateway = order.gateway || '';
    const isFlooss = paymentMethod.toLowerCase().includes('flooss') ||
                     gateway.toLowerCase().includes('flooss');

    if (!isFlooss) {
      console.log(`[Shopify Webhook] Order ${order.name} is not FLOOSS (gateway: ${gateway}) — skipping`);
      return;
    }

    console.log(`[Shopify Webhook] FLOOSS order received: ${order.name}, total: ${order.total_price} ${order.currency}`);

    // Store order for verification page lookup
    pendingOrders.set(order.name, {
      orderId: order.id,
      orderName: order.name,
      totalPrice: order.total_price,
      currency: order.currency,
      createdAt: Date.now(),
    });

    // Also store by order ID (numeric)
    pendingOrders.set(String(order.id), pendingOrders.get(order.name));

    // Set auto-cancel timer
    const timer = setTimeout(async () => {
      try {
        console.log(`[Auto-Cancel] Cancelling unpaid order ${order.name} after 30 min timeout`);
        const shopifyOrder = await shopifyApi.getOrderByName(order.name);
        if (shopifyOrder && shopifyOrder.displayFinancialStatus === 'PENDING') {
          await shopifyApi.cancelOrder(shopifyOrder.id);
          console.log(`[Auto-Cancel] Order ${order.name} cancelled`);
        }
      } catch (err) {
        console.error(`[Auto-Cancel] Failed to cancel ${order.name}:`, err.message);
      } finally {
        pendingOrders.delete(order.name);
      }
    }, CANCEL_TIMEOUT_MS);

    pendingOrders.get(order.name).timer = timer;
  } catch (err) {
    console.error('[Shopify Webhook] Error processing order:', err.message);
  }
});

// GET /webhook/shopify/order-status/:orderName — check if order is a FLOOSS order
router.get('/order-status/:orderName', async (req, res) => {
  const orderName = req.params.orderName;

  // Check in-memory first
  const order = pendingOrders.get(orderName) || pendingOrders.get('#' + orderName);
  if (order) {
    return res.json({
      isFlooss: true,
      orderName: order.orderName,
      totalPrice: order.totalPrice,
      currency: order.currency,
      verifyUrl: `${config.server.baseUrl}/flooss/verify?order=${encodeURIComponent(order.orderName)}&amount=${order.totalPrice}`,
    });
  }

  // Fall back to Shopify API (handles server restarts / missed webhooks)
  try {
    const shopifyOrder = await shopifyApi.getOrderById(orderName);
    if (!shopifyOrder) return res.json({ isFlooss: false });

    const isFlooss = shopifyOrder.paymentGatewayNames?.some(
      (g) => g.toLowerCase().includes('floos')
    );
    if (!isFlooss) return res.json({ isFlooss: false });

    const totalPrice = shopifyOrder.totalPriceSet?.shopMoney?.amount || '0';
    const name = shopifyOrder.name;

    return res.json({
      isFlooss: true,
      orderName: name,
      totalPrice,
      currency: shopifyOrder.totalPriceSet?.shopMoney?.currencyCode || '',
      verifyUrl: `${config.server.baseUrl}/flooss/verify?order=${encodeURIComponent(name)}&amount=${totalPrice}`,
    });
  } catch (err) {
    console.error('[order-status] Shopify lookup failed:', err.message);
    return res.json({ isFlooss: false });
  }
});

// Clear cancel timer when payment succeeds
function clearCancelTimer(orderName) {
  const pending = pendingOrders.get(orderName);
  if (pending) {
    if (pending.timer) clearTimeout(pending.timer);
    pendingOrders.delete(orderName);
    console.log(`[Auto-Cancel] Timer cleared for order ${orderName}`);
  }
}

router.clearCancelTimer = clearCancelTimer;
router.pendingOrders = pendingOrders;

module.exports = router;
