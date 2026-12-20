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

type SavedCard = {
  id: string;
  brand: string;
  lastFour: string;
  holder: string;
  number: string;
  cvc: string;
  expiry: string;
};

type Step = "card" | "amount" | "result";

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

const emptyPayer = {
  amount: 50000,
  fullName: "",
  email: "",
  phone: "",
  legalIdType: "CC" as LegalIdType,
  legalId: "",
  installments: 1,
};

function readOperatorId() {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("id")?.trim() ?? "";
}

export function CheckoutForm() {
  const [form, setForm] = useState(emptyPayer);
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [acceptance, setAcceptance] = useState<Acceptance | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PayResult | null>(null);
  const [operatorId, setOperatorId] = useState("");
  const [cards, setCards] = useState<SavedCard[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [step, setStep] = useState<Step>("card");

  const prettyAmount = useMemo(() => formatCop(form.amount), [form.amount]);
  const selected = cards.find((card) => card.id === selectedId) ?? null;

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

  function startAddCard() {
    setError("");
    setResult(null);
    setCardNumber("");
    setExpiry("");
    setCvc("");
    setStep("card");
  }

  function anotherPayment() {
    setError("");
    setResult(null);
    setStep(cards.length ? "amount" : "card");
  }

  async function verifyCard(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (form.fullName.length < 3) throw new Error("Ingresa el nombre del pagador.");
      const [month, year] = expiry.split("/");
      if (!month || !year || year.length !== 2) {
        throw new Error("Revisa la fecha de la tarjeta (MM/AA).");
      }
      const response = await fetch("/api/cards/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardNumber,
          cvc,
          expMonth: month,
          expYear: year,
          cardHolder: form.fullName,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error((payload && payload.error) || "Wompi no aceptó la tarjeta.");
      }
      const saved: SavedCard = {
        id: `card-${Date.now()}`,
        brand: payload.brand || "Tarjeta",
        lastFour: payload.lastFour || cardNumber.replace(/\D/g, "").slice(-4),
        holder: payload.cardHolder || form.fullName,
        number: cardNumber,
        cvc,
        expiry,
      };
      setCards((current) => [...current, saved]);
      setSelectedId(saved.id);
      setCardNumber("");
      setExpiry("");
      setCvc("");
      setStep("amount");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo verificar la tarjeta.");
    } finally {
      setLoading(false);
    }
  }

  async function onPay(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (!selected) throw new Error("Elige o añade una tarjeta.");
      if (!accepted) throw new Error("Acepta los términos para continuar.");
      const [month, year] = selected.expiry.split("/");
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
          cardNumber: selected.number,
          cvc: selected.cvc,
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
      setStep("result");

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

  const terms = (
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
        <a href={acceptance?.personalDataUrl || "https://wompi.com"} target="_blank" rel="noreferrer">
          tratamiento de datos
        </a>
        .
      </span>
    </label>
  );

  if (step === "result" && result && result.status !== "PENDING") {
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
              {result.brand || selected?.brand || "Tarjeta"}
              {result.lastFour || selected?.lastFour
                ? ` •••• ${result.lastFour || selected?.lastFour}`
                : ""}
            </b>
          </div>
        </div>
        <button className="pay" type="button" onClick={anotherPayment}>
          Realizar otro pago
        </button>
        <button className="ghost-block" type="button" onClick={startAddCard}>
          Añadir otra tarjeta
        </button>
      </div>
    );
  }

  if (step === "amount" && selected) {
    return (
      <form className="panel" onSubmit={onPay}>
        <p className="kicker">Paso 2 · cobro</p>
        <h2>Elige el monto</h2>
        <p className="hint">La tarjeta ya fue verificada con Wompi. El cobro queda en el historial, aprobado o rechazado.</p>

        <div className="saved-cards">
          {cards.map((card) => (
            <button
              key={card.id}
              type="button"
              className={`saved-card ${card.id === selectedId ? "selected" : ""}`}
              onClick={() => setSelectedId(card.id)}
            >
              <b>
                {card.brand} •••• {card.lastFour}
              </b>
              <span>{card.holder}</span>
            </button>
          ))}
        </div>

        <div className="card-visual">
          <small>
            {selected.brand} •••• {selected.lastFour}
          </small>
          <div className="amount-display">{prettyAmount}</div>
          <div>{selected.holder}</div>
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
              Wompi suele bloquear cobros de $1.000.000 o más en comercios de persona natural.
            </p>
          ) : null}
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

        {terms}

        <button className="pay" type="submit" disabled={loading}>
          {loading ? "Procesando con Wompi…" : `Pagar ${prettyAmount}`}
        </button>
        {error ? <p className="error">{error}</p> : null}
        <button className="ghost-block" type="button" onClick={startAddCard}>
          Añadir otra tarjeta
        </button>
      </form>
    );
  }

  return (
    <form className="panel" onSubmit={verifyCard}>
      <p className="kicker">Paso 1 · tarjeta</p>
      <h2>{cards.length ? "Añadir otra tarjeta" : "Verificar tarjeta"}</h2>
      <p className="hint">
        Wompi comprueba número, fecha y CVC. Si está bien, después eliges el monto y cobras.
      </p>

      {cards.length ? (
        <div className="saved-cards">
          {cards.map((card) => (
            <div key={card.id} className="saved-card">
              <b>
                {card.brand} •••• {card.lastFour}
              </b>
              <span>{card.holder}</span>
            </div>
          ))}
        </div>
      ) : null}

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
            value={cardNumber}
            onChange={(event) => setCardNumber(formatCardNumber(event.target.value))}
            placeholder="ACCT-000003"
            required
          />
        </div>
        <div className="row">
          <div className="field">
            <label htmlFor="expiry">Vence</label>
            <input
              id="expiry"
              inputMode="numeric"
              autoComplete="cc-exp"
              value={expiry}
              onChange={(event) => setExpiry(formatExpiry(event.target.value))}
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
              value={cvc}
              onChange={(event) => setCvc(event.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="123"
              required
            />
          </div>
        </div>
      </div>

      <button className="pay" type="submit" disabled={loading}>
        {loading ? "Verificando con Wompi…" : "Verificar tarjeta"}
      </button>
      {error ? <p className="error">{error}</p> : null}
      {cards.length ? (
        <button className="ghost-block" type="button" onClick={anotherPayment}>
          Volver al cobro
        </button>
      ) : null}
    </form>
  );
}
