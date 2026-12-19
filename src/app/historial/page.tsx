import { PaymentsList } from "@/components/PaymentsList";

export default function HistorialPage() {
  return (
    <main>
      <section style={{ paddingTop: 18 }}>
        <p className="kicker">Portal de pagos Ragnar</p>
        <h1 style={{ fontSize: "2.4rem" }}>Historial</h1>
        <p className="lede">
          Cada cobro aprobado o fallido queda guardado, con el resultado y quién lo realizó según{" "}
          <code>?id=</code>.
        </p>
      </section>
      <PaymentsList />
    </main>
  );
}
