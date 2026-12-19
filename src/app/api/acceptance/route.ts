import { NextResponse } from "next/server";
import { getAcceptance } from "@/lib/wompi";

export async function GET() {
  try {
    const acceptance = await getAcceptance();
    return NextResponse.json(acceptance);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudieron cargar los términos.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
