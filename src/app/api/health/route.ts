import { NextResponse } from "next/server";
import { getMerchantInfo, getWompiConfig } from "@/lib/wompi";

export async function GET() {
  try {
    const { publicKey, privateKey, integritySecret, apiBase } = getWompiConfig();
    const merchant = await getMerchantInfo();
    const data = merchant?.data ?? {};
    const integrityLength = integritySecret.length;

    return NextResponse.json({
      ok: true,
      environment: publicKey.startsWith("pub_prod_") ? "production" : "sandbox",
      apiBase,
      integrityLength,
      integrityPrefix: integritySecret.slice(0, 15),
      publicKeyPrefix: publicKey.slice(0, 16),
      privateKeyPrefix: privateKey.slice(0, 16),
      integrityLooksShort: integrityLength <= 47,
      merchant: {
        name: data.name ?? data.legal_name ?? "Comercio Wompi",
        email: data.email ?? null,
        active: data.active ?? true,
      },
      hint:
        integrityLength <= 47
          ? "La Integridad del dashboard tiene scroll. Copia el valor completo con Ctrl+A y pégalo en Railway."
          : null,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudo conectar con Wompi.";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
