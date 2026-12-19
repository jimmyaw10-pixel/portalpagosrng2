import { NextResponse } from "next/server";
import { findTransactionByReference, toPayment } from "@/lib/wompi";

type Params = { params: Promise<{ reference: string }> };

export async function GET(_: Request, { params }: Params) {
  const { reference } = await params;

  try {
    const transaction = await findTransactionByReference(reference);
    if (!transaction) {
      return NextResponse.json({ error: "Pago no encontrado." }, { status: 404 });
    }
    return NextResponse.json({ payment: toPayment(transaction) });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudo consultar Wompi.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
