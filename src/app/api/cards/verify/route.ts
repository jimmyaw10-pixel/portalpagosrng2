import { NextResponse } from "next/server";
import { tokenizeCard } from "@/lib/wompi";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      cardNumber?: string;
      cvc?: string;
      expMonth?: string;
      expYear?: string;
      cardHolder?: string;
    };

    const cardNumber = String(body.cardNumber ?? "").replace(/\D/g, "");
    const cvc = String(body.cvc ?? "").replace(/\D/g, "");
    const expMonth = String(body.expMonth ?? "").padStart(2, "0");
    const expYear = String(body.expYear ?? "").replace(/\D/g, "").slice(-2);
    const cardHolder = String(body.cardHolder ?? "").trim();

    if (cardHolder.length < 3) {
      return NextResponse.json({ error: "Ingresa el nombre del tarjetahabiente." }, { status: 400 });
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

    const token = await tokenizeCard({
      number: cardNumber,
      cvc,
      exp_month: expMonth,
      exp_year: expYear,
      card_holder: cardHolder,
    });

    return NextResponse.json({
      ok: true,
      brand: token.brand,
      lastFour: token.lastFour || cardNumber.slice(-4),
      cardHolder: token.cardHolder || cardHolder,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Wompi no aceptó la tarjeta.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
