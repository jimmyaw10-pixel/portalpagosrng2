import { NextResponse } from "next/server";
import { explainTransaction } from "@/lib/decline";
import { getTransaction } from "@/lib/wompi";

type Params = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Params) {
  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: "Falta el id de la transacción." }, { status: 400 });
    }

    const transaction = await getTransaction(id);
    if (!transaction) {
      return NextResponse.json({ error: "Transacción no encontrada." }, { status: 404 });
    }

    const reason = explainTransaction(transaction);
    return NextResponse.json({
      id: transaction.id,
      reference: transaction.reference,
      status: transaction.status,
      statusMessage: transaction.status_message ?? null,
      amountInCents: transaction.amount_in_cents,
      currency: transaction.currency,
      paymentMethodType: transaction.payment_method_type ?? null,
      brand: transaction.payment_method?.extra?.brand ?? null,
      lastFour: transaction.payment_method?.extra?.last_four ?? null,
      createdAt: transaction.created_at ?? null,
      finalizedAt: transaction.finalized_at ?? null,
      reason,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudo consultar Wompi.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
