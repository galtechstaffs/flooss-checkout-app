const axios = require('axios');
const crypto = require('crypto');
const config = require('../config/env');

function getAdminClient() {
  return axios.create({
    baseURL: `https://${config.shopify.storeUrl}/admin/api/${config.shopify.apiVersion}`,
    headers: {
      'X-Shopify-Access-Token': config.shopify.adminApiToken,
      'Content-Type': 'application/json',
    },
  });
}

// GraphQL endpoint for Admin API
async function graphql(query, variables = {}) {
  const res = await axios.post(
    `https://${config.shopify.storeUrl}/admin/api/${config.shopify.apiVersion}/graphql.json`,
    { query, variables },
    {
      headers: {
        'X-Shopify-Access-Token': config.shopify.adminApiToken,
        'Content-Type': 'application/json',
      },
    }
  );
  return res.data;
}

// Mark order as paid
async function markOrderAsPaid(orderId) {
  const gid = orderId.startsWith('gid://') ? orderId : `gid://shopify/Order/${orderId}`;
  const result = await graphql(`
    mutation orderMarkAsPaid($input: OrderMarkAsPaidInput!) {
      orderMarkAsPaid(input: $input) {
        order {
          id
          displayFinancialStatus
        }
        userErrors {
          field
          message
        }
      }
    }
  `, {
    input: { id: gid },
  });

  return result.data.orderMarkAsPaid;
}

// Cancel an unpaid order
async function cancelOrder(orderId, reason = 'OTHER') {
  const gid = orderId.startsWith('gid://') ? orderId : `gid://shopify/Order/${orderId}`;
  const result = await graphql(`
    mutation orderCancel($orderId: ID!, $reason: OrderCancelReason!, $notifyCustomer: Boolean) {
      orderCancel(orderId: $orderId, reason: $reason, notifyCustomer: $notifyCustomer) {
        orderCancelUserErrors {
          field
          message
        }
      }
    }
  `, {
    orderId: gid,
    reason,
    notifyCustomer: true,
  });

  return result.data.orderCancel;
}

// Get order by order number
async function getOrderByName(orderName) {
  const result = await graphql(`
    query getOrder($query: String!) {
      orders(first: 1, query: $query) {
        edges {
          node {
            id
            name
            displayFinancialStatus
            totalPriceSet {
              shopMoney {
                amount
                currencyCode
              }
            }
            customAttributes {
              key
              value
            }
          }
        }
      }
    }
  `, {
    query: `name:${orderName}`,
  });

  const edges = result.data.orders.edges;
  return edges.length > 0 ? edges[0].node : null;
}

// Get order by numeric ID
async function getOrderById(numericId) {
  const gid = `gid://shopify/Order/${numericId}`;
  const result = await graphql(`
    query getOrderById($id: ID!) {
      order(id: $id) {
        id
        name
        displayFinancialStatus
        paymentGatewayNames
        totalPriceSet {
          shopMoney {
            amount
            currencyCode
          }
        }
      }
    }
  `, { id: gid });

  return result.data.order || null;
}

// Register webhook programmatically
async function registerWebhook(topic, callbackUrl) {
  const client = getAdminClient();
  const res = await client.post('/webhooks.json', {
    webhook: {
      topic,
      address: callbackUrl,
      format: 'json',
    },
  });
  return res.data;
}

// Verify Shopify webhook HMAC
function verifyWebhookHmac(rawBody, hmacHeader) {
  const hash = crypto
    .createHmac('sha256', config.shopify.webhookSecret)
    .update(rawBody, 'utf8')
    .digest('base64');
  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(hmacHeader));
}

module.exports = {
  markOrderAsPaid,
  cancelOrder,
  getOrderByName,
  getOrderById,
  registerWebhook,
  verifyWebhookHmac,
  graphql,
};
