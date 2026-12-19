import { NextResponse } from "next/server";
import { listTransactions, toPayment } from "@/lib/wompi";

export async function GET() {
  try {
    const transactions = await listTransactions();
    return NextResponse.json({ payments: transactions.map(toPayment) });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudieron listar los pagos.";
    return NextResponse.json({ error: message, payments: [] }, { status: 502 });
  }
}
