import { NextResponse } from "next/server";
import { listHistory } from "@/lib/store";

export async function GET() {
  try {
    const payments = await listHistory();
    return NextResponse.json({ payments });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudieron listar los pagos.";
    return NextResponse.json({ error: message, payments: [] }, { status: 502 });
  }
}
