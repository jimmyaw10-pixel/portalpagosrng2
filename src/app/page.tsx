import { CheckoutForm } from "@/components/CheckoutForm";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <main className="checkout-page">
      <header className="page-title">
        <p className="kicker">Ragnar</p>
        <h1>Portal de pagos Ragnar</h1>
        <p className="lede" style={{ margin: "0 auto" }}>
          Primero se verifica la tarjeta. Si Wompi la acepta, eliges el monto y cobras. Puedes dejarla y añadir otra.
        </p>
      </header>
      <CheckoutForm />
    </main>
  );
}
