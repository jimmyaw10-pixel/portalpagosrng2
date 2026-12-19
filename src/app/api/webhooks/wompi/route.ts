import { NextResponse } from "next/server";
import { getWompiConfig, verifyEventChecksum } from "@/lib/wompi";
import type { WompiEvent } from "@/types/wompi";

export async function POST(request: Request) {
  try {
    const event = (await request.json()) as WompiEvent;
    const { eventsSecret } = getWompiConfig();

    if (!verifyEventChecksum(event, eventsSecret)) {
      return NextResponse.json({ error: "Firma inválida" }, { status: 401 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Evento no procesado" }, { status: 400 });
  }
}
