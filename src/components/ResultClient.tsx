"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { categoryLabel, codeLabel, type DeclineExplanation } from "@/lib/decline";
import { formatCopFromCents, statusLabel } from "@/lib/format";

type TxView = {
  id: string;
  reference: string;
  status: string;
  statusMessage: string | null;
  amountInCents: number;
  currency: string;
  paymentMethodType: string | null;
  brand: string | null;
  lastFour: string | null;
  reason?: DeclineExplanation | null;
};

export function ResultClient({
  id,
  reference,
}: {
  id?: string;
  reference?: string;
}) {
  const [tx, setTx] = useState<TxView | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function poll() {
      try {
        if (id) {
          const response = await fetch(`/api/transactions/${encodeURIComponent(id)}`);
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || "No se encontró el pago.");
          if (!cancelled) setTx(payload);
          if (payload.status === "PENDING") {
            timer = setTimeout(poll, 2500);
          }
          return;
        }

        if (reference) {
          const response = await fetch(`/api/payments/${encodeURIComponent(reference)}`);
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || "No se encontró el pago.");
          const payment = payload.payment;
          if (!cancelled) {
            setTx({
              id: payment.transactionId ?? "",
              reference: payment.reference,
              status: payment.status,
              statusMessage: payment.statusMessage ?? null,
              amountInCents: payment.amountInCents,
              currency: payment.currency,
              paymentMethodType: payment.paymentMethodType ?? null,
              brand: null,
              lastFour: null,
              reason: {
                title: payment.declineTitle ?? statusLabel(payment.status),
                detail: payment.declineDetail ?? payment.statusMessage ?? "",
                category: payment.declineCategory ?? "otro",
                code: payment.declineCode ?? null,
                rawMessage: payment.statusMessage ?? null,
              },
            });
          }
          if (payment.status === "PENDING") {
            timer = setTimeout(poll, 2500);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "No se pudo consultar el pago.");
        }
      }
    }

    void poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [id, reference]);

  const kind = useMemo(() => {
    if (!tx || tx.status === "PENDING") return "wait";
    return tx.status === "APPROVED" ? "ok" : "bad";
  }, [tx]);

  const reason = tx?.reason;

  if (!id && !reference) {
    return (
      <div className="panel status-card">
        <h2>No hay un pago para mostrar</h2>
        <p className="hint">Vuelve a la caja para crear un cobro.</p>
        <Link className="ghost" href="/">
          Nuevo cobro
        </Link>
      </div>
    );
  }

  return (
    <div className="panel status-card">
      <div className={`orb ${kind}`}>
        {kind === "wait" ? <span className="spinner" /> : kind === "ok" ? "✓" : "!"}
      </div>
      <h2>{tx ? statusLabel(tx.status) : "Consultando Wompi"}</h2>
      <p className="hint">
        {reason?.title ||
          tx?.statusMessage ||
          (kind === "wait"
            ? "Wompi está confirmando la transacción con el banco."
            : "Este resultado se valida en el servidor.")}
      </p>
      {error ? <p className="error">{error}</p> : null}

      {tx && kind === "bad" && reason ? (
        <div className="reason-box">
          <span className={`reason-tag ${reason.category}`}>
            {categoryLabel(reason.category)}
          </span>
          <strong>{reason.title}</strong>
          <p>{reason.detail}</p>
          {reason.rawMessage && reason.rawMessage !== reason.title ? (
            <p className="reason-raw">Wompi: {reason.rawMessage}</p>
          ) : null}
        </div>
      ) : null}

      {tx ? (
        <div className="meta">
          <div>
            <span>Monto</span>
            <b>{formatCopFromCents(tx.amountInCents)}</b>
          </div>
          <div>
            <span>Referencia</span>
            <b>{tx.reference}</b>
          </div>
          <div>
            <span>ID Wompi</span>
            <b>{tx.id || "—"}</b>
          </div>
          <div>
            <span>Medio</span>
            <b>
              {tx.brand || tx.paymentMethodType || "Tarjeta"}
              {tx.lastFour ? ` •••• ${tx.lastFour}` : ""}
            </b>
          </div>
          {reason?.code ? (
            <div>
              <span>{codeLabel(reason.code)}</span>
              <b>{reason.code}</b>
            </div>
          ) : null}
        </div>
      ) : null}
      <div style={{ marginTop: 22, display: "flex", gap: 8, justifyContent: "center" }}>
        <Link className="ghost" href="/">
          Nuevo cobro
        </Link>
        <Link className="ghost" href="/pagos">
          Ver pagos
        </Link>
      </div>
    </div>
  );
}
