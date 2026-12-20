"use client";

import { useEffect, useMemo, useState } from "react";
import { categoryLabel, codeLabel, type DeclineExplanation } from "@/lib/decline";
import { formatCop, formatCopFromCents, parsePesosInput, statusLabel } from "@/lib/format";
import type { LegalIdType } from "@/types/wompi";

const PRESETS = [20000, 50000, 100000, 200000];
const INSTALLMENTS = [1, 2, 3, 6, 12, 18, 24, 36];

type Acceptance = {
  termsUrl?: string;
  personalDataUrl?: string;
};

type PayResult = {
  id: string;
  reference: string;
  status: string;
  amountInCents: number;
  brand: string | null;
  lastFour: string | null;
  reason: DeclineExplanation;
};

function formatCardNumber(value: string) {
  return value
    .replace(/\D/g, "")
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, "$1 ");
}

function formatExpiry(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

const emptyForm = {
  amount: 50000,
  fullName: "",
  email: "",
  phone: "",
  legalIdType: "CC" as LegalIdType,
  legalId: "",
  cardNumber: "",
  expiry: "",
  cvc: "",
  installments: 1,
};

function readOperatorId() {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("id")?.trim() ?? "";
}

export function CheckoutForm() {
  const [form, setForm] = useState(emptyForm);
  const [accepted, setAccepted] = useState(false);
  const [acceptance, setAcceptance] = useState<Acceptance | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PayResult | null>(null);
  const [operatorId, setOperatorId] = useState("");

  const prettyAmount = useMemo(() => formatCop(form.amount), [form.amount]);

  useEffect(() => {
    setOperatorId(readOperatorId());
    void fetch("/api/acceptance")
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error);
        setAcceptance(payload);
      })
      .catch(() => {
        setError("No se pudieron cargar los términos de Wompi.");
      });
  }, []);

  function patch<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setResult(null);
    setLoading(true);

    try {
      if (!accepted) {
        throw new Error("Acepta los términos para continuar.");
      }

      const [month, year] = form.expiry.split("/");
      if (!month || !year || year.length !== 2) {
        throw new Error("Revisa la fecha de la tarjeta (MM/AA).");
      }

      const response = await fetch("/api/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountPesos: form.amount,
          fullName: form.fullName,
          email: form.email,
          phone: form.phone,
          legalId: form.legalId,
          legalIdType: form.legalIdType,
          cardNumber: form.cardNumber,
          cvc: form.cvc,
          expMonth: month,
          expYear: year,
          installments: form.installments,
          acceptedTerms: true,
          performedBy: operatorId,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const fallback =
          response.status === 502
            ? "Railway devolvió 502. Revisa Variables y vuelve a desplegar."
            : "No se pudo cobrar la tarjeta.";
        throw new Error((payload && payload.error) || fallback);
      }

      let current = payload as PayResult;
      setResult(current);

      if (current.status === "PENDING" && current.id) {
        for (let attempt = 0; attempt < 12; attempt += 1) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
          const poll = await fetch(`/api/transactions/${encodeURIComponent(current.id)}`);
          const latest = await poll.json();
          if (poll.ok) {
            current = {
              id: latest.id,
              reference: latest.reference,
              status: latest.status,
              amountInCents: latest.amountInCents,
              brand: latest.brand,
              lastFour: latest.lastFour,
              reason: latest.reason,
            };
            setResult(current);
            if (latest.status !== "PENDING") break;
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo procesar el pago.");
    } finally {
      setLoading(false);
    }
  }

  if (result && result.status !== "PENDING") {
    const ok = result.status === "APPROVED";
    return (
      <div className="panel">
        <div className={`orb ${ok ? "ok" : "bad"}`}>{ok ? "✓" : "!"}</div>
        <h2>{statusLabel(result.status)}</h2>
        <p className="hint">{result.reason?.title}</p>
        {!ok && result.reason ? (
          <div className="reason-box">
            <span className={`reason-tag ${result.reason.category}`}>
              {categoryLabel(result.reason.category)}
            </span>
            <strong>{result.reason.title}</strong>
            <p>{result.reason.detail}</p>
            {result.reason.rawMessage ? (
              <p className="reason-raw">Wompi: {result.reason.rawMessage}</p>
            ) : null}
            {result.reason.code ? (
              <p className="reason-raw">
                {codeLabel(result.reason.code)}: {result.reason.code}
              </p>
            ) : null}
          </div>
        ) : null}
        <div className="meta">
          <div>
            <span>Monto</span>
            <b>{formatCopFromCents(result.amountInCents)}</b>
          </div>
          <div>
            <span>Referencia</span>
            <b>{result.reference}</b>
          </div>
          <div>
            <span>Tarjeta</span>
            <b>
              {result.brand || "Tarjeta"}
              {result.lastFour ? ` •••• ${result.lastFour}` : ""}
            </b>
          </div>
        </div>
        <button
          className="pay"
          type="button"
          onClick={() => {
            setResult(null);
            setError("");
            setForm(emptyForm);
            setAccepted(false);
          }}
        >
          Hacer otro cobro
        </button>
      </div>
    );
  }

  return (
    <form className="panel" onSubmit={onSubmit}>
      <p className="kicker">Cobro con tarjeta</p>
      <h2>Pagar ahora</h2>
      <p className="hint">
        Nombre, correo, documento, número, fecha y CVC van en este formulario. Al dar Pagar no se abre el checkout de Wompi.
      </p>

      <div className="card-visual">
        <small>Monto a cobrar</small>
        <div className="amount-display">{prettyAmount}</div>
        <div>{form.fullName || "Nombre del tarjetahabiente"}</div>
      </div>

      <div className="quick">
        {PRESETS.map((value) => (
          <button key={value} type="button" onClick={() => patch("amount", value)}>
            {formatCop(value)}
          </button>
        ))}
      </div>

      <div className="field">
        <label htmlFor="amount">Valor en pesos colombianos</label>
        <input
          id="amount"
          inputMode="numeric"
          value={form.amount ? form.amount.toLocaleString("es-CO") : ""}
          onChange={(event) => patch("amount", parsePesosInput(event.target.value))}
          required
        />
        {form.amount >= 1_000_000 ? (
          <p className="hint" style={{ margin: "6px 0 0" }}>
            Wompi suele bloquear cobros de $1.000.000 o más en comercios de persona natural (WS01 / tope). Los montos bajos sí pasan. Pide a Wompi subir el tope o cobra menos hasta que lo autoricen.
          </p>
        ) : null}
      </div>

      <div className="block">
        <h3>Datos del pagador</h3>
        <div className="field">
          <label htmlFor="fullName">Nombre completo</label>
          <input
            id="fullName"
            value={form.fullName}
            onChange={(event) => patch("fullName", event.target.value)}
            placeholder="Ana Restrepo"
            autoComplete="name"
            required
          />
        </div>
        <div className="row">
          <div className="field">
            <label htmlFor="email">Correo</label>
            <input
              id="email"
              type="email"
              value={form.email}
              onChange={(event) => patch("email", event.target.value)}
              placeholder="ana@correo.com"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="phone">Celular</label>
            <input
              id="phone"
              inputMode="tel"
              value={form.phone}
              onChange={(event) => patch("phone", event.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="3001234567"
              required
            />
          </div>
        </div>
        <div className="row">
          <div className="field">
            <label htmlFor="legalIdType">Documento</label>
            <select
              id="legalIdType"
              value={form.legalIdType}
              onChange={(event) => patch("legalIdType", event.target.value as LegalIdType)}
            >
              <option value="CC">Cédula de ciudadanía</option>
              <option value="CE">Cédula de extranjería</option>
              <option value="NIT">NIT</option>
              <option value="PP">Pasaporte</option>
              <option value="TI">Tarjeta de identidad</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="legalId">Número de documento</label>
            <input
              id="legalId"
              value={form.legalId}
              onChange={(event) => patch("legalId", event.target.value.replace(/\D/g, ""))}
              placeholder="1234567890"
              required
            />
          </div>
        </div>
      </div>

      <div className="block">
        <h3>Datos de la tarjeta</h3>
        <div className="field">
          <label htmlFor="cardNumber">Número de tarjeta</label>
          <input
            id="cardNumber"
            inputMode="numeric"
            autoComplete="cc-number"
            value={form.cardNumber}
            onChange={(event) => patch("cardNumber", formatCardNumber(event.target.value))}
            placeholder="ACCT-000003"
            required
          />
        </div>
        <div className="row three">
          <div className="field">
            <label htmlFor="expiry">Vence</label>
            <input
              id="expiry"
              inputMode="numeric"
              autoComplete="cc-exp"
              value={form.expiry}
              onChange={(event) => patch("expiry", formatExpiry(event.target.value))}
              placeholder="MM/AA"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="cvc">CVC</label>
            <input
              id="cvc"
              inputMode="numeric"
              autoComplete="cc-csc"
              value={form.cvc}
              onChange={(event) => patch("cvc", event.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="123"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="installments">Cuotas</label>
            <select
              id="installments"
              value={form.installments}
              onChange={(event) => patch("installments", Number(event.target.value))}
            >
              {INSTALLMENTS.map((value) => (
                <option key={value} value={value}>
                  {value === 1 ? "1 cuota" : `${value} cuotas`}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <label className="terms">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(event) => setAccepted(event.target.checked)}
          required
        />
        <span>
          Acepto los{" "}
          <a href={acceptance?.termsUrl || "https://wompi.com"} target="_blank" rel="noreferrer">
            términos de Wompi
          </a>{" "}
          y el{" "}
          <a
            href={acceptance?.personalDataUrl || "https://wompi.com"}
            target="_blank"
            rel="noreferrer"
          >
            tratamiento de datos
          </a>
          .
        </span>
      </label>

      <button className="pay" type="submit" disabled={loading}>
        {loading ? "Procesando con Wompi…" : `Pagar ${prettyAmount}`}
      </button>
      {loading ? (
        <p className="hint" style={{ marginTop: 10 }}>
          No se abre otra página. El cobro va directo a Wompi.
        </p>
      ) : null}
      {error ? (
        <p className="error">
          {error}
          {/firma|integridad/i.test(error) ? (
            <>
              {" "}
              Abre tu servicio en Railway → Variables y pega de nuevo Integridad copiada con Ctrl+A.
            </>
          ) : null}
        </p>
      ) : null}
    </form>
  );
}
