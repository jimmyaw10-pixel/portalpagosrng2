"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { deviceDeclineHint } from "@/lib/decline";
import { formatCopFromCents, statusLabel } from "@/lib/format";
import type { PaymentRecord } from "@/types/wompi";

export function PaymentsList() {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [health, setHealth] = useState("Cargando historial…");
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
      <h2>Operaciones</h2>
      <p className="hint">
        Se guarda lo aprobado y lo fallido. Si el cobro se abrió con <code>?id=</code>, aparece en
        Realizado por.
      </p>
      <p className="health">{health}</p>
      {error ? <p className="error">{error}</p> : null}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Operación</th>
              <th>Resultado</th>
              <th>Realizado por</th>
              <th>Dispositivo</th>
              <th>Pagador</th>
              <th>Monto</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ color: "var(--muted)" }}>
                  Aún no hay cobros.
                </td>
              </tr>
            ) : (
              payments.map((payment) => (
                <tr key={`${payment.reference}-${payment.createdAt}`}>
                  <td>{new Date(payment.createdAt).toLocaleString("es-CO")}</td>
                  <td>
                    {payment.operation || "Cobro con tarjeta"}
                    <div style={{ color: "var(--muted)", fontSize: "0.78rem" }}>
                      {payment.reference}
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${payment.status}`}>
                      {statusLabel(payment.status)}
                    </span>
                    <div style={{ color: "var(--muted)", fontSize: "0.78rem", marginTop: 4 }}>
                      {payment.status === "APPROVED"
                        ? payment.declineTitle || "Pago aprobado"
                        : payment.declineTitle || payment.statusMessage || "—"}
                    </div>
                  </td>
                  <td>{payment.performedBy?.trim() ? payment.performedBy : ""}</td>
                  <td>
                    {payment.deviceLabel || ""}
                    {payment.ip ? (
                      <div style={{ color: "var(--muted)", fontSize: "0.78rem" }}>{payment.ip}</div>
                    ) : null}
                    {payment.status !== "APPROVED" ? (
                      <div style={{ color: "var(--muted)", fontSize: "0.78rem", marginTop: 4 }}>
                        {deviceDeclineHint(payment.declineCode, payment.declineCategory)}
                      </div>
                    ) : null}
                  </td>
                  <td>
                    {payment.customer.fullName}
                    <div style={{ color: "var(--muted)", fontSize: "0.8rem" }}>
                      {payment.customer.email}
                    </div>
                  </td>
                  <td>{formatCopFromCents(payment.amountInCents)}</td>
                  <td>
                    {payment.transactionId ? (
                      <Link
                        href={`/resultado?id=${encodeURIComponent(payment.transactionId)}&ref=${encodeURIComponent(payment.reference)}`}
                      >
                        Ver
                      </Link>
                    ) : (
                      ""
                    )}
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
