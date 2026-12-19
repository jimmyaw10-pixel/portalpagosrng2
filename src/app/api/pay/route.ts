import { NextResponse } from "next/server";
import { explainTransaction } from "@/lib/decline";
import { pesosToCents } from "@/lib/format";
import {
  FIRMA_HELP,
  createCardTransaction,
  createIntegritySignature,
  createReference,
  getAcceptance,
  getTransaction,
  getWompiConfig,
  tokenizeCard,
} from "@/lib/wompi";
import type { LegalIdType } from "@/types/wompi";

const MIN_PESOS = 1500;
const LEGAL_ID_TYPES: LegalIdType[] = [
  "CC",
  "CE",
  "NIT",
  "PP",
  "TI",
  "DNI",
  "OTHER",
];

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim();
  return request.headers.get("x-real-ip") ?? undefined;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      amountPesos?: number;
      fullName?: string;
      email?: string;
      phone?: string;
      legalId?: string;
      legalIdType?: LegalIdType;
      cardNumber?: string;
      cvc?: string;
      expMonth?: string;
      expYear?: string;
      installments?: number;
      acceptedTerms?: boolean;
    };

    const amountPesos = Number(body.amountPesos);
    const fullName = String(body.fullName ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const phone = String(body.phone ?? "").replace(/\D/g, "");
    const legalId = String(body.legalId ?? "").replace(/\D/g, "");
    const legalIdType = LEGAL_ID_TYPES.includes(body.legalIdType as LegalIdType)
      ? (body.legalIdType as LegalIdType)
      : "CC";
    const cardNumber = String(body.cardNumber ?? "").replace(/\D/g, "");
    const cvc = String(body.cvc ?? "").replace(/\D/g, "");
    const expMonth = String(body.expMonth ?? "").padStart(2, "0");
    const expYear = String(body.expYear ?? "").replace(/\D/g, "").slice(-2);
    const installments = Number(body.installments ?? 1);

    if (!body.acceptedTerms) {
      return NextResponse.json(
        { error: "Debes aceptar los términos de Wompi." },
        { status: 400 },
      );
    }
    if (!Number.isFinite(amountPesos) || amountPesos < MIN_PESOS) {
      return NextResponse.json(
        { error: `El monto mínimo es $${MIN_PESOS.toLocaleString("es-CO")} COP.` },
        { status: 400 },
      );
    }
    if (fullName.length < 3) {
      return NextResponse.json({ error: "Ingresa el nombre del pagador." }, { status: 400 });
    }
    if (!isEmail(email)) {
      return NextResponse.json({ error: "Ingresa un correo válido." }, { status: 400 });
    }
    if (phone.length < 10) {
      return NextResponse.json({ error: "Ingresa un celular de 10 dígitos." }, { status: 400 });
    }
    if (legalId.length < 5) {
      return NextResponse.json({ error: "Ingresa el documento del pagador." }, { status: 400 });
    }
    if (cardNumber.length < 13 || cardNumber.length > 19) {
      return NextResponse.json({ error: "Número de tarjeta inválido." }, { status: 400 });
    }
    if (cvc.length < 3 || cvc.length > 4) {
      return NextResponse.json({ error: "CVC inválido." }, { status: 400 });
    }
    if (!/^(0[1-9]|1[0-2])$/.test(expMonth) || expYear.length !== 2) {
      return NextResponse.json({ error: "Fecha de vencimiento inválida." }, { status: 400 });
    }
    if (!Number.isInteger(installments) || installments < 1 || installments > 36) {
      return NextResponse.json({ error: "Cuotas inválidas." }, { status: 400 });
    }

    const { integritySecret } = getWompiConfig();
    const acceptance = await getAcceptance();
    if (!acceptance.acceptanceToken || !acceptance.acceptPersonalAuth) {
      return NextResponse.json(
        { error: "Wompi no devolvió los tokens de aceptación." },
        { status: 502 },
      );
    }

    const token = await tokenizeCard({
      number: cardNumber,
      cvc,
      exp_month: expMonth,
      exp_year: expYear,
      card_holder: fullName,
    });

    const amountInCents = Math.trunc(pesosToCents(amountPesos));
    const reference = createReference();
    const integrity = createIntegritySignature(
      reference,
      amountInCents,
      "COP",
      integritySecret,
    );

    let transaction = await createCardTransaction({
      amountInCents,
      reference,
      integrity,
      customerEmail: email,
      token,
      installments,
      acceptanceToken: acceptance.acceptanceToken,
      acceptPersonalAuth: acceptance.acceptPersonalAuth,
      fullName,
      phone,
      legalId,
      legalIdType,
      ip: clientIp(request),
    });

    if (!transaction) {
      return NextResponse.json({ error: "Wompi no creó la transacción." }, { status: 502 });
    }

    if (transaction.status === "PENDING") {
      for (let attempt = 0; attempt < 6; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        const latest = await getTransaction(transaction.id);
        if (latest) {
          transaction = latest;
          if (latest.status !== "PENDING") break;
        }
      }
    }

    return NextResponse.json({
      id: transaction.id,
      reference: transaction.reference,
      status: transaction.status,
      statusMessage: transaction.status_message ?? null,
      amountInCents: transaction.amount_in_cents,
      brand: transaction.payment_method?.extra?.brand ?? null,
      lastFour: transaction.payment_method?.extra?.last_four ?? null,
      reason: explainTransaction(transaction),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudo procesar el pago.";
    const firma = /firma/i.test(message);
    return NextResponse.json(
      { error: firma ? FIRMA_HELP : message },
      { status: firma ? 422 : 400 },
    );
  }
}
