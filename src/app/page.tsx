import { CheckoutForm } from "@/components/CheckoutForm";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <main className="checkout-page">
      <header className="page-title">
        <p className="kicker">Ragnar</p>
        <h1>Portal de pagos Ragnar</h1>
        <p className="lede" style={{ margin: "0 auto" }}>
          Añade la tarjeta y el monto. Al continuar se cobra solo y verás si pasó o no.
        </p>
      </header>
      <CheckoutForm />
    </main>
  );
}
