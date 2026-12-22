import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { EncryptJWT, importSPKI, type JWTPayload } from "jose";
import { explainTransaction } from "@/lib/decline";
import type { PaymentRecord, WompiEvent, WompiTransaction } from "@/types/wompi";

function vercelHost(value?: string) {
  if (!value) return "";
  return value.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

function resolveAppUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const railway = vercelHost(process.env.RAILWAY_PUBLIC_DOMAIN);
  if (railway) return `https://${railway}`;
  const production = vercelHost(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  if (production) return `https://${production}`;
  const current = vercelHost(process.env.VERCEL_URL);
  if (current) return `https://${current}`;
  return "http://localhost:3000";
}

function env(name: string) {
  let raw = process.env[name];
  if (!raw) return "";
  raw = raw.replace(/^\uFEFF/, "").trim().replace(/^["']|["']$/g, "").trim();
  const prefix = `${name}=`;
  if (raw.toUpperCase().startsWith(prefix.toUpperCase())) {
    raw = raw.slice(prefix.length).trim().replace(/^["']|["']$/g, "").trim();
  }
  return raw.replace(/[\s\u200B-\u200D\uFEFF]/g, "");
}

export function getWompiConfig() {
  const publicKey = env("WOMPI_PUBLIC_KEY");
  const privateKey = env("WOMPI_PRIVATE_KEY");
  const eventsSecret = env("WOMPI_EVENTS_SECRET");
  const integritySecret =
    env("WOMPI_INTEGRITY_SECRET") || env("WOMPI_INTEGRITY_KEY");
  const apiBase = env("WOMPI_API_BASE") || "https://production.wompi.co/v1";
  const appUrl = resolveAppUrl();

  const missing = [
    !publicKey && "WOMPI_PUBLIC_KEY",
    !privateKey && "WOMPI_PRIVATE_KEY",
    !eventsSecret && "WOMPI_EVENTS_SECRET",
    !integritySecret && "WOMPI_INTEGRITY_SECRET",
  ].filter(Boolean) as string[];

  if (missing.length) {
    throw new Error(
      `Faltan variables en Railway: ${missing.join(", ")}. Cópialas de .env.local al servicio (Variables) y vuelve a desplegar.`,
    );
  }

  return { publicKey, privateKey, eventsSecret, integritySecret, apiBase, appUrl };
}

export function createReference() {
  return `PAY-${Date.now()}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

export function createIntegritySignature(
  reference: string,
  amountInCents: number,
  currency: string,
  integritySecret: string,
  expirationTime?: string,
) {
  const amount = Math.trunc(Number(amountInCents));
  const payload = expirationTime
    ? `${reference}${amount}${currency}${expirationTime}${integritySecret}`
    : `${reference}${amount}${currency}${integritySecret}`;

  return createHash("sha256").update(payload, "utf8").digest("hex");
}

export const FIRMA_HELP =
  "Wompi rechazó la firma de integridad. En el dashboard abre Integridad, Ctrl+A y copia el valor COMPLETO (esa casilla tiene scroll y se corta). Pégalo en Railway → Variables → WOMPI_INTEGRITY_SECRET, sin comillas, y haz Redeploy.";

function getByPath(source: unknown, path: string) {
  return path.split(".").reduce<unknown>((acc, key) => {
    if (acc && typeof acc === "object" && key in acc) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, source);
}

export function verifyEventChecksum(event: WompiEvent, eventsSecret: string) {
  const properties = event.signature?.properties ?? [];
  const values = properties
    .map((property) => {
      const value = getByPath(event.data, property);
      return value == null ? "" : String(value);
    })
    .join("");

  const concatenated = `${values}${event.timestamp}${eventsSecret}`;
  const digest = createHash("sha256").update(concatenated).digest("hex");
  const incoming = (event.signature?.checksum ?? "").trim();

  if (!incoming || digest.length !== incoming.length) return false;

  return timingSafeEqual(
    Buffer.from(digest.toLowerCase()),
    Buffer.from(incoming.toLowerCase()),
  );
}

function extractWompiError(body: unknown, fallback: string) {
  if (!body || typeof body !== "object") return fallback;
  const error = (body as {
    error?: { reason?: string; type?: string; messages?: unknown };
  }).error;
  if (!error) return fallback;
  const messages = error.messages;
  if (Array.isArray(messages)) return messages.map(String).join(" ");
  if (messages && typeof messages === "object") {
    return Object.values(messages as Record<string, unknown>)
      .flat()
      .map(String)
      .join(" ");
  }
  return error.reason || error.type || fallback;
}

async function wompiFetch<T>(path: string, init?: RequestInit) {
  const { privateKey, apiBase } = getWompiConfig();
  const response = await fetch(`${apiBase}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${privateKey}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const body = (await response.json().catch(() => null)) as T | null;
  if (!response.ok) {
    throw new Error(extractWompiError(body, `Wompi ${response.status} en ${path}`));
  }
  return body;
}

export async function getTransaction(id: string) {
  const body = await wompiFetch<{ data: WompiTransaction }>(
    `/transactions/${encodeURIComponent(id)}`,
  );
  return body?.data ?? null;
}

export async function listTransactions() {
  const body = await wompiFetch<{ data: WompiTransaction[] | WompiTransaction }>(
    "/transactions?page=1&page_size=50",
  );
  const data = body?.data;
  if (Array.isArray(data)) return data;
  if (data) return [data];
  return [];
}

export async function findTransactionByReference(reference: string) {
  const body = await wompiFetch<{ data: WompiTransaction[] | WompiTransaction }>(
    `/transactions?reference=${encodeURIComponent(reference)}`,
  );
  const data = body?.data;
  if (Array.isArray(data)) return data[0] ?? null;
  return data ?? null;
}

export function toPayment(tx: WompiTransaction): PaymentRecord {
  const reason = explainTransaction(tx);
  return {
    reference: tx.reference,
    amountInCents: tx.amount_in_cents,
    currency: "COP",
    description: "Pago Wompi",
    customer: {
      fullName: tx.payment_method?.extra?.card_holder || "Cliente",
      email: tx.customer_email ?? "",
    },
    status: tx.status,
    transactionId: tx.id,
    paymentMethodType: tx.payment_method_type,
    statusMessage: tx.status_message,
    declineTitle: reason.title,
    declineDetail: reason.detail,
    declineCategory: reason.category,
    declineCode: reason.code,
    createdAt: tx.created_at ?? new Date().toISOString(),
    updatedAt: tx.finalized_at ?? tx.created_at ?? new Date().toISOString(),
  };
}

export async function getMerchantInfo() {
  const { publicKey, apiBase } = getWompiConfig();
  let response = await fetch(`${apiBase}/merchants/info`, {
    headers: { "x-merchant-public-key": publicKey },
    cache: "no-store",
  });
  if (!response.ok) {
    response = await fetch(`${apiBase}/merchants/${encodeURIComponent(publicKey)}`, {
      cache: "no-store",
    });
  }
  if (!response.ok) {
    throw new Error(`No se pudo consultar el comercio (${response.status})`);
  }
  return response.json();
}

export async function getAcceptance() {
  const { publicKey, apiBase } = getWompiConfig();
  const merchant = await getMerchantInfo();
  const data = merchant?.data ?? {};
  return {
    publicKey,
    apiBase,
    acceptanceToken: data.presigned_acceptance?.acceptance_token as string | undefined,
    acceptPersonalAuth: data.presigned_personal_data_auth?.acceptance_token as
      | string
      | undefined,
    termsUrl: data.presigned_acceptance?.permalink as string | undefined,
    personalDataUrl: data.presigned_personal_data_auth?.permalink as string | undefined,
  };
}

export async function tokenizeCard(card: {
  number: string;
  cvc: string;
  exp_month: string;
  exp_year: string;
  card_holder: string;
}) {
  const { publicKey, apiBase } = getWompiConfig();

  async function postToken(payload: unknown) {
    const response = await fetch(`${apiBase}/tokens/cards`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${publicKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const body = await response.json().catch(() => null);
    return { response, body };
  }

  let encryptedPayload: string | null = null;
  try {
    const keyResponse = await fetch(`${apiBase}/tokens/keys/tokenization`, {
      headers: { Authorization: `Bearer ${publicKey}` },
      cache: "no-store",
    });
    if (keyResponse.ok) {
      const keyBody = await keyResponse.json();
      const pem = keyBody?.data?.publicKey || keyBody?.data?.public_key;
      if (typeof pem === "string" && pem.includes("BEGIN")) {
        const key = await importSPKI(pem, "RSA-OAEP-256");
        encryptedPayload = await new EncryptJWT(card as unknown as JWTPayload)
          .setProtectedHeader({ alg: "RSA-OAEP-256", enc: "A256GCM" })
          .encrypt(key);
      }
    }
  } catch {
    encryptedPayload = null;
  }

  let posted = encryptedPayload
    ? await postToken({ payload: encryptedPayload })
    : await postToken(card);

  if (!posted.response.ok && encryptedPayload) {
    posted = await postToken(card);
  }

  const data = posted.body?.data ?? {};
  const token = data.id as string | undefined;
  if (!posted.response.ok || !token) {
    throw new Error(
      extractWompiError(posted.body, "Wompi no pudo tokenizar la tarjeta."),
    );
  }
  return {
    id: token,
    brand: (data.brand as string | undefined) ?? null,
    lastFour: (data.last_four as string | undefined) ?? null,
    cardHolder: (data.card_holder as string | undefined) ?? null,
  };
}

export async function createCardTransaction(input: {
  amountInCents: number;
  reference: string;
  integrity: string;
  customerEmail: string;
  token: string;
  installments: number;
  acceptanceToken: string;
  acceptPersonalAuth: string;
  fullName: string;
  phone?: string;
  legalId?: string;
  legalIdType?: string;
  ip?: string;
}) {
  const { privateKey, publicKey, apiBase } = getWompiConfig();
  const amount = Math.trunc(Number(input.amountInCents));
  const base = {
    amount_in_cents: amount,
    currency: "COP",
    customer_email: input.customerEmail,
    payment_method: {
      type: "CARD",
      token: input.token,
      installments: input.installments,
    },
    payment_method_type: "CARD",
    reference: input.reference,
    acceptance_token: input.acceptanceToken,
    accept_personal_auth: input.acceptPersonalAuth,
    customer_data: {
      full_name: input.fullName,
      ...(input.phone ? { phone_number: input.phone } : {}),
      ...(input.legalId
        ? { legal_id: input.legalId, legal_id_type: input.legalIdType }
        : {}),
    },
    ...(input.ip ? { ip: input.ip } : {}),
  };

  async function post(authKey: string) {
    const response = await fetch(`${apiBase}/transactions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${authKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...base, signature: input.integrity }),
      cache: "no-store",
    });
    const body = await response.json().catch(() => null);
    return { response, body };
  }

  // Wompi documenta llave privada; con token de tarjeta a veces solo acepta la pública.
  let posted = await post(privateKey);
  if (posted.response.status === 401 || posted.response.status === 403) {
    posted = await post(publicKey);
  }

  if (!posted.response.ok) {
    const message = extractWompiError(posted.body, "");
    if (/firma/i.test(message)) {
      throw new Error(FIRMA_HELP);
    }
    throw new Error(message || "Wompi rechazó la transacción.");
  }

  return (posted.body?.data as WompiTransaction | undefined) ?? null;
}
