import { CheckoutForm } from "@/components/CheckoutForm";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <main className="checkout-page">
      <CheckoutForm />
    </main>
  );
}
