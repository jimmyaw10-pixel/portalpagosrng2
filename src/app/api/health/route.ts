import { NextResponse } from "next/server";
import { getMerchantInfo, getWompiConfig } from "@/lib/wompi";

export async function GET() {
  try {
    const { publicKey, integritySecret, apiBase } = getWompiConfig();
    const merchant = await getMerchantInfo();
    const data = merchant?.data ?? {};

    return NextResponse.json({
      ok: true,
      environment: publicKey.startsWith("pub_prod_") ? "production" : "sandbox",
      apiBase,
      integrityLength: integritySecret.length,
      publicKeyPrefix: publicKey.slice(0, 16),
      merchant: {
        name: data.name ?? data.legal_name ?? "Comercio Wompi",
        email: data.email ?? null,
        active: data.active ?? true,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudo conectar con Wompi.";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
