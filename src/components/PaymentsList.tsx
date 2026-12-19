"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatCopFromCents, statusLabel } from "@/lib/format";
import type { PaymentRecord } from "@/types/wompi";

export function PaymentsList() {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [health, setHealth] = useState("Conectando con Wompi…");
  const [error, setError] = useState("");

  async function load() {
    try {
      const [listRes, healthRes] = await Promise.all([
        fetch("/api/payments"),
        fetch("/api/health"),
      ]);
      const list = await listRes.json();
      const info = await healthRes.json();
      setPayments(list.payments ?? []);
      if (info.ok) {
        setHealth(
          `Comercio activo en ${info.environment === "production" ? "producción" : "sandbox"}${
            info.merchant?.name ? ` · ${info.merchant.name}` : ""
          }`,
        );
      } else {
        setHealth(info.error || "No se pudo validar el comercio.");
      }
    } catch {
      setError("No se pudieron cargar los pagos.");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <section className="panel" style={{ margin: "28px 0 64px" }}>
      <h2>Pagos recibidos</h2>
      <p className="hint">El estado final llega por webhook o por consulta a la API privada de Wompi.</p>
      <p className="health">{health}</p>
      {error ? <p className="error">{error}</p> : null}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Referencia</th>
              <th>Pagador</th>
              <th>Monto</th>
              <th>Estado</th>
              <th>Motivo</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ color: "var(--muted)" }}>
                  Aún no hay cobros.
                </td>
              </tr>
            ) : (
              payments.map((payment) => (
                <tr key={payment.reference}>
                  <td>{new Date(payment.createdAt).toLocaleString("es-CO")}</td>
                  <td>{payment.reference}</td>
                  <td>
                    {payment.customer.fullName}
                    <div style={{ color: "var(--muted)", fontSize: "0.8rem" }}>
                      {payment.customer.email}
                    </div>
                  </td>
                  <td>{formatCopFromCents(payment.amountInCents)}</td>
                  <td>
                    <span className={`badge ${payment.status}`}>
                      {statusLabel(payment.status)}
                    </span>
                  </td>
                  <td style={{ maxWidth: 260 }}>
                    {payment.status === "APPROVED"
                      ? "—"
                      : payment.declineTitle || payment.statusMessage || "—"}
                    {payment.declineCode ? (
                      <div style={{ color: "var(--muted)", fontSize: "0.78rem" }}>
                        Código {payment.declineCode}
                      </div>
                    ) : null}
                  </td>
                  <td>
                    <Link
                      href={
                        payment.transactionId
                          ? `/resultado?id=${encodeURIComponent(payment.transactionId)}&ref=${encodeURIComponent(payment.reference)}`
                          : `/resultado?ref=${encodeURIComponent(payment.reference)}`
                      }
                    >
                      Ver
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
