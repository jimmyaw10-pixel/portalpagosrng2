import { CheckoutForm } from "@/components/CheckoutForm";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <main className="checkout-page">
      <header className="page-title">
        <p className="kicker">Ragnar</p>
        <h1>Portal de pagos Ragnar</h1>
        <p className="lede" style={{ margin: "0 auto" }}>
          Cobra con tarjeta en un solo formulario. El pago se procesa con Wompi, sin otra ventana.
        </p>
      </header>
      <CheckoutForm />
    </main>
  );
}
