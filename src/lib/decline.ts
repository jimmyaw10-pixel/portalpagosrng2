import type { WompiStatus, WompiTransaction } from "@/types/wompi";

export type DeclineExplanation = {
  title: string;
  detail: string;
  category: "saldo" | "threeds" | "tarjeta" | "banco" | "fraude" | "otro" | "ok" | "pendiente";
  code: string | null;
  rawMessage: string | null;
};

type Mapped = {
  title: string;
  detail: string;
  category: DeclineExplanation["category"];
};

function m(
  title: string,
  detail: string,
  category: DeclineExplanation["category"],
): Mapped {
  return { title, detail, category };
}

const PROCESSOR_CODES: Record<string, Mapped> = {
  "00": m("Aprobado", "El banco autorizó el cobro.", "ok"),
  "01": m(
    "El banco pide contactar al emisor",
    "La tarjeta requiere autorización del banco. El pagador debe llamar a su entidad o usar otro medio.",
    "banco",
  ),
  "02": m(
    "El banco pide contactar al emisor",
    "El emisor quiere validar el cobro antes de autorizarlo.",
    "banco",
  ),
  "03": m(
    "Comercio no válido para este banco",
    "El emisor no reconoce este comercio. Contacta a Wompi.",
    "banco",
  ),
  "04": m(
    "El banco retuvo la tarjeta",
    "El emisor ordenó retener o bloquear la tarjeta. No reintentes.",
    "fraude",
  ),
  "05": m(
    "El banco rechazó el cobro",
    "Respuesta genérica del emisor (Do not honor): saldo, compras en línea apagadas o regla interna. Prueba otra tarjeta o Nequi/PSE.",
    "banco",
  ),
  "06": m("Error del emisor", "El banco devolvió un error genérico. Reintenta en unos minutos.", "banco"),
  "07": m(
    "El banco retuvo la tarjeta",
    "El emisor bloqueó la tarjeta por una condición especial. No reintentes.",
    "fraude",
  ),
  "12": m(
    "Transacción inválida",
    "El banco no acepta este tipo de cobro con esa tarjeta (cuotas, e-commerce o franquicia).",
    "banco",
  ),
  "13": m("Monto inválido", "El banco no acepta ese valor. Revisa el monto o el mínimo de la tarjeta.", "banco"),
  "14": m(
    "Número de tarjeta inválido",
    "El número no existe, está mal digitado o la tarjeta fue dada de baja.",
    "tarjeta",
  ),
  "15": m("Banco emisor no existe", "No se pudo identificar el banco de esa tarjeta.", "tarjeta"),
  "19": m("Reintenta el cobro", "El emisor pidió reingresar la transacción. Espera un momento y prueba otra vez.", "banco"),
  "30": m("Error de formato", "El procesador rechazó el mensaje. Reintenta; si sigue, avisa a Wompi.", "otro"),
  "41": m("Tarjeta reportada como perdida", "El emisor bloqueó la tarjeta por pérdida. No reintentes.", "fraude"),
  "43": m("Tarjeta reportada como robada", "El emisor bloqueó la tarjeta por hurto. No reintentes.", "fraude"),
  "46": m("Cuenta cerrada", "La cuenta de la tarjeta está cerrada. Usa otro medio de pago.", "tarjeta"),
  "51": m(
    "Fondos insuficientes",
    "No hay saldo o cupo para este valor. Prueba un monto menor u otro medio.",
    "saldo",
  ),
  "52": m("Cuenta corriente no existe", "El banco no encontró la cuenta asociada a la tarjeta.", "tarjeta"),
  "53": m("Cuenta de ahorros no existe", "El banco no encontró la cuenta asociada a la tarjeta.", "tarjeta"),
  "54": m("Tarjeta vencida", "La fecha de vencimiento no es válida o ya caducó.", "tarjeta"),
  "55": m("PIN incorrecto", "El banco rechazó la clave. En cobros web no se pide PIN: usa otra tarjeta.", "tarjeta"),
  "57": m(
    "La tarjeta no permite este cobro",
    "El emisor no autoriza compras por internet o este comercio. Hay que habilitar e-commerce en la app del banco.",
    "banco",
  ),
  "58": m("Cobro no permitido en este canal", "El banco no permite esta operación por internet.", "banco"),
  "59": m(
    "El banco sospecha fraude",
    "El emisor bloqueó el cobro por riesgo. El pagador debe autorizarlo con su banco o usar otro medio.",
    "fraude",
  ),
  "61": m(
    "Supera el límite de la tarjeta",
    "El monto pasa el tope diario o el cupo. Prueba un valor menor.",
    "saldo",
  ),
  "62": m(
    "Tarjeta restringida",
    "Compras en línea o este comercio están bloqueados en esa tarjeta.",
    "banco",
  ),
  "63": m("Falla de seguridad del banco", "El emisor detectó un problema de seguridad en el cobro.", "fraude"),
  "65": m(
    "El banco pide autenticación 3DS",
    "El emisor exige 3-D Secure (SMS o app) o se superó el número de intentos.",
    "threeds",
  ),
  "75": m("Demasiados intentos", "Se superó el número de intentos con esta tarjeta. Espera o usa otra.", "tarjeta"),
  "78": m(
    "Tarjeta no activada",
    "La tarjeta aún no está habilitada para compras. Hay que activarla con el banco.",
    "tarjeta",
  ),
  "79": m("Ciclo de vida de la tarjeta", "El emisor rechazó por estado de la tarjeta (reexpedida, reemplazada o no vigente).", "tarjeta"),
  "82": m(
    "El banco rechazó el CVC",
    "El emisor (Visa/Mastercard) no aceptó el código de seguridad. Si está bien escrito, el banco está rechazando el cobro.",
    "tarjeta",
  ),
  "83": m("El banco rechazó por seguridad", "Mastercard/el emisor aplicó una regla de fraude o política.", "fraude"),
  "91": m(
    "El banco no respondió",
    "El emisor no estuvo disponible. Intenta de nuevo en unos minutos u otro medio.",
    "banco",
  ),
  "92": m("No se pudo enrutar el cobro", "El procesador no encontró ruta al banco emisor. Reintenta más tarde.", "banco"),
  "93": m("Transacción no permitida", "El banco no puede completar este cobro por una restricción legal o de cuenta.", "banco"),
  "94": m("Transacción duplicada", "El banco vio este cobro como repetido. Espera y usa una referencia nueva.", "otro"),
  "96": m("Error del procesador", "Falló el sistema del banco o de Wompi al autorizar. Reintenta en unos minutos.", "otro"),
  "1A": m(
    "Se requiere verificación 3DS",
    "El banco exige autenticación 3-D Secure y este cobro no completó ese paso.",
    "threeds",
  ),
  N7: m(
    "El banco rechazó el CVC",
    "Código N7: el emisor dijo que el CVC no coincide. Si los dígitos están bien, el banco está usando esa respuesta como rechazo.",
    "tarjeta",
  ),
  R0: m("Orden de no pagar", "El tarjetahabiente o el banco revocaron este tipo de cobro.", "banco"),
  R1: m("Autorización revocada", "El banco revocó el permiso para cobrar esta tarjeta.", "banco"),
  R3: m("Todas las autorizaciones revocadas", "El banco canceló los cobros automáticos de esta tarjeta.", "banco"),
  WS01: m(
    "Wompi bloqueó el cobro por seguridad",
    "Código WS01: Wompi cortó el pago ANTES de que el banco revisara el saldo. Por eso no sale “fondos insuficientes” (51): el emisor ni siquiera vio el cobro. Suele pasar con montos altos, tope del comercio o muchos intentos. Pide a Wompi subir el tope o cobra un monto menor.",
    "fraude",
  ),
  WS02: m(
    "Wompi rechazó el cobro en ruta",
    "El motor de riesgo de Wompi denegó la transacción antes del banco. Contacta a Wompi con el ID del pago.",
    "fraude",
  ),
};

function extraOf(tx: WompiTransaction) {
  return tx.payment_method?.extra ?? {};
}

function normalizeCode(raw: string) {
  const value = raw.trim().toUpperCase();
  if (!value) return null;
  if (/^WS\d{2}$/.test(value)) return value;
  if (/^\d[A-Z]$/.test(value)) return value;
  if (/^[A-Z]\d$/.test(value)) return value;
  if (/^[A-Z]{1,2}\d{1,2}$/.test(value)) return value;
  if (/^\d{2,3}$/.test(value)) return value.length === 3 ? value.slice(1) : value;
  return value;
}

function codeFromMessage(message: string | null | undefined) {
  if (!message) return null;
  const match = message
    .trim()
    .match(/^([A-Z]{1,3}\d{1,2}|\d{2}|[A-Z]\d|\d[A-Z])\b/i);
  return match ? normalizeCode(match[1]) : null;
}

export function processorCode(tx: WompiTransaction) {
  const extra = extraOf(tx);
  const fromField = tx.processor_response_code || extra.processor_response_code || "";
  return normalizeCode(String(fromField)) || codeFromMessage(tx.status_message);
}

function rawMessage(tx: WompiTransaction) {
  const extra = extraOf(tx);
  const value = tx.status_message || extra.external_identifier || null;
  return value ? String(value) : null;
}

function threeDsFailed(tx: WompiTransaction, message: string) {
  const extra = extraOf(tx);
  const auth = extra.three_ds_auth;
  if (extra.three_ds_auth_type === "challenge_denied") return true;
  if (extra.three_ds_auth_type === "authentication_error") return true;
  if (extra.three_ds_auth_type === "supported_version_error") return true;
  if (auth?.current_step_status === "Non-Authenticated") return true;
  return /3ds|3-d|acs|desaf[ií]o|challenge/i.test(message);
}

function fromMessage(message: string): DeclineExplanation | null {
  const text = message.toLowerCase();

  if (/firma de integridad|firma es inv[aá]lida|firma.*requerida/.test(text)) {
    return {
      title: "Firma de integridad rechazada",
      detail: "Wompi no aceptó la firma. Revisa WOMPI_INTEGRITY_SECRET completo en Railway.",
      category: "otro",
      code: null,
      rawMessage: message,
    };
  }
  if (/referencia duplicada/.test(text)) {
    return {
      title: "Referencia duplicada",
      detail: "Esa referencia ya se usó. Vuelve a cobrar para generar una nueva.",
      category: "otro",
      code: null,
      rawMessage: message,
    };
  }
  if (/token de aceptaci[oó]n/.test(text)) {
    return {
      title: "Token de aceptación inválido",
      detail: "Hay que aceptar de nuevo los términos de Wompi e intentar el cobro.",
      category: "otro",
      code: null,
      rawMessage: message,
    };
  }
  if (/ws01|pol[ií]ticas de seguridad de wompi|motivos de seguridad/.test(text)) {
    return { ...PROCESSOR_CODES.WS01, code: "WS01", rawMessage: message };
  }
  if (/denegada en ruta|ws02/.test(text)) {
    const mapped = PROCESSOR_CODES.WS02;
    return { ...mapped, code: "WS02", rawMessage: message };
  }
  if (/fondo|insuficiente|saldo|cupo|insufficient/.test(text)) {
    return { ...PROCESSOR_CODES["51"], code: "51", rawMessage: message };
  }
  if (/l[ií]mite diario|excede.*l[ií]mite|supera el l[ií]mite/.test(text)) {
    return { ...PROCESSOR_CODES["61"], code: "61", rawMessage: message };
  }
  if (/3ds|3-d|acs|desaf[ií]o|challenge/.test(text)) {
    return { ...PROCESSOR_CODES["1A"], code: "1A", rawMessage: message };
  }
  if (/vencid|expir/.test(text)) {
    return { ...PROCESSOR_CODES["54"], code: "54", rawMessage: message };
  }
  if (/\bcvc\b|\bcvv\b|c[oó]digo de seguridad/.test(text) && !/motivos de seguridad/.test(text)) {
    return { ...PROCESSOR_CODES.N7, code: "N7", rawMessage: message };
  }
  if (/no permit|restringid|compras en l[ií]nea/.test(text)) {
    return { ...PROCESSOR_CODES["57"], code: "57", rawMessage: message };
  }
  if (/fraude|stolen|perdid|robad/.test(text)) {
    return { ...PROCESSOR_CODES["59"], code: "59", rawMessage: message };
  }
  return null;
}

export function explainTransaction(tx: WompiTransaction): DeclineExplanation {
  const message = rawMessage(tx);
  const code = processorCode(tx);

  if (tx.status === "APPROVED") {
    return {
      title: "Pago aprobado",
      detail: "Wompi y el banco autorizaron el cobro.",
      category: "ok",
      code,
      rawMessage: message,
    };
  }

  if (tx.status === "PENDING") {
    return {
      title: "Pago en proceso",
      detail: "Wompi todavía está confirmando con el banco.",
      category: "pendiente",
      code,
      rawMessage: message,
    };
  }

  if (code && PROCESSOR_CODES[code]) {
    return { ...PROCESSOR_CODES[code], code, rawMessage: message };
  }

  const fromStatus = message ? fromMessage(message) : null;
  if (fromStatus) {
    return { ...fromStatus, code: fromStatus.code ?? code };
  }

  if (threeDsFailed(tx, message ?? "")) {
    return {
      title: "Rechazado por verificación 3DS",
      detail:
        "El banco pidió o falló la autenticación 3-D Secure. El pagador debe completar el SMS/app o usar otro medio.",
      category: "threeds",
      code,
      rawMessage: message,
    };
  }

  if (tx.status === "VOIDED") {
    return {
      title: "Pago anulado",
      detail: "La transacción fue anulada después de crearse.",
      category: "otro",
      code,
      rawMessage: message,
    };
  }

  if (tx.status === "ERROR") {
    return {
      title: "Error al procesar",
      detail: message || "Wompi o el banco devolvieron un error técnico.",
      category: "otro",
      code,
      rawMessage: message,
    };
  }

  return {
    title: "Pago rechazado",
    detail:
      message ||
      "El banco o Wompi no autorizaron el cobro. Revisa saldo, CVC, compras en línea o si el filtro de seguridad bloqueó el intento.",
    category: "otro",
    code,
    rawMessage: message,
  };
}

export function categoryLabel(category: DeclineExplanation["category"]) {
  switch (category) {
    case "saldo":
      return "Saldo / cupo";
    case "threeds":
      return "Verificación 3DS";
    case "tarjeta":
      return "Datos de la tarjeta";
    case "banco":
      return "Banco emisor";
    case "fraude":
      return "Seguridad Wompi / banco";
    case "ok":
      return "Aprobado";
    case "pendiente":
      return "Pendiente";
    default:
      return "Otro";
  }
}

export function codeLabel(code: string | null | undefined) {
  if (!code) return "Código";
  if (code.startsWith("WS")) return "Código Wompi";
  return "Código del banco";
}

export function describeDevice(userAgent: string | undefined) {
  const ua = (userAgent ?? "").toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "iPhone / iPad";
  if (/android/.test(ua)) return "Android";
  if (/windows/.test(ua)) return "Windows";
  if (/mac os|macintosh/.test(ua)) return "Mac";
  if (/linux/.test(ua)) return "Linux";
  return userAgent ? "Navegador" : "";
}

export function deviceDeclineHint(code: string | null | undefined, category?: string) {
  if (code === "1A" || code === "65" || category === "threeds") {
    return "El banco pidió 3DS (SMS o app). Eso pasa en el celular del dueño de la tarjeta, no porque este dispositivo esté dañado.";
  }
  if (code === "WS01" || code === "WS02" || category === "fraude") {
    return "Wompi cortó por riesgo (monto, IP, muchos intentos). No hay un dato que diga “fue este celular/PC”.";
  }
  return "";
}

export function isFinalStatus(status: WompiStatus | string) {
  return status !== "PENDING";
}
