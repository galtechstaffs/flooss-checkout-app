import {
  reactExtension,
  useSettings,
  Banner,
  BlockStack,
  Text,
  Button,
} from "@shopify/ui-extensions-react/checkout";

export default reactExtension("purchase.thank-you.block.render", () => <FloossPayment />);

function FloossPayment() {
  const { backend_url } = useSettings();
  const base = (backend_url || "").trim();
  const verifyUrl = `${base}/flooss/verify`;

  return (
    <Banner status="warning">
      <BlockStack spacing="base">
        <Text size="large" emphasis="bold">Complete Your FLOOSS Payment</Text>
        <Text>
          Your order is reserved for 30 minutes. Complete your FLOOSS installment payment to confirm your order.
        </Text>
        <Button to={verifyUrl}>Pay with FLOOSS</Button>
      </BlockStack>
    </Banner>
  );
}
