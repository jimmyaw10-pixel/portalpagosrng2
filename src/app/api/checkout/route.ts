import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Este cobro usa /api/pay. El widget de Wompi ya no está activo." },
    { status: 410 },
  );
}
