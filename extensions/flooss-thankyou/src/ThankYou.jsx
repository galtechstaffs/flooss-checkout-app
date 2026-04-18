import {
  reactExtension,
  useApi,
  useSubscription,
  useSettings,
  useSelectedPaymentOptions,
  Banner,
  BlockStack,
  Text,
  Button,
} from "@shopify/ui-extensions-react/checkout";

// Fixed hash Shopify generates for the "flooss" manual payment method
const FLOOSS_HANDLE = "custom-manual-payment-eb2d93f3f0115515d7f8260905702f3e";

export default reactExtension("purchase.thank-you.block.render", () => <FloossPayment />);

function FloossPayment() {
  const api = useApi();
  const { backend_url, store_url } = useSettings();
  const paymentOptions = useSelectedPaymentOptions();
  const orderConfirmation = useSubscription(api.orderConfirmation);

  const isFlooss = paymentOptions?.some((p) => p.handle === FLOOSS_HANDLE) || false;

  console.log("Payment options:", JSON.stringify(paymentOptions));

  if (!isFlooss) return null;

  const gid = orderConfirmation?.order?.id || "";
  const numericId = gid.split("/").pop() || "";
  const base = (backend_url || "").trim();
  const returnUrl = (store_url || '').trim();
  const finalVerifyUrl = `${base}/flooss/verify${numericId ? `?orderId=${numericId}` : ""}${returnUrl ? `&return=${encodeURIComponent(returnUrl)}` : ""}`;

  return (
    <Banner status="warning">
      <BlockStack spacing="base">
        <Text size="large" emphasis="bold">Complete Your FLOOSS Payment</Text>
        <Text>
          Your order is reserved for 30 minutes. Complete your FLOOSS installment payment to confirm your order.
        </Text>
        <Button to={finalVerifyUrl}>Pay with FLOOSS</Button>
      </BlockStack>
    </Banner>
  );
}
