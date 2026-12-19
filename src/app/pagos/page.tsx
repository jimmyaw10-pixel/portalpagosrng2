import { PaymentsList } from "@/components/PaymentsList";

export default function PagosPage() {
  return (
    <main>
      <section style={{ paddingTop: 18 }}>
        <p className="kicker">Panel</p>
        <h1 style={{ fontSize: "2.4rem" }}>Historial de cobros</h1>
      </section>
      <PaymentsList />
    </main>
  );
}
