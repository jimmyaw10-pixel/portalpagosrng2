import type { WompiStatus, WompiTransaction } from "@/types/wompi";

export type DeclineExplanation = {
  title: string;
  detail: string;
  category: "saldo" | "threeds" | "tarjeta" | "banco" | "fraude" | "otro" | "ok" | "pendiente";
  code: string | null;
  rawMessage: string | null;
};

const PROCESSOR_CODES: Record<
  string,
  { title: string; detail: string; category: DeclineExplanation["category"] }
> = {
  "00": {
    title: "Aprobado",
    detail: "El banco autorizó el cobro.",
    category: "ok",
  },
  "05": {
    title: "El banco rechazó el cobro",
    detail: "El emisor no autorizó la transacción (Do not honor).",
    category: "banco",
  },
  "12": {
    title: "Transacción inválida",
    detail: "El banco no aceptó este tipo de cobro con esa tarjeta.",
    category: "banco",
  },
  "14": {
    title: "Número de tarjeta inválido",
    detail: "El número no existe o está mal digitado.",
    category: "tarjeta",
  },
  "41": {
    title: "Tarjeta reportada como perdida",
    detail: "El emisor bloqueó la tarjeta por pérdida.",
    category: "fraude",
  },
  "43": {
    title: "Tarjeta reportada como robada",
    detail: "El emisor bloqueó la tarjeta por hurto.",
    category: "fraude",
  },
  "51": {
    title: "Fondos insuficientes",
    detail: "La tarjeta no tiene saldo o cupo disponible para este valor.",
    category: "saldo",
  },
  "54": {
    title: "Tarjeta vencida",
    detail: "La fecha de vencimiento no es válida o ya caducó.",
    category: "tarjeta",
  },
  "55": {
    title: "PIN incorrecto",
    detail: "El banco rechazó la autenticación de la tarjeta.",
    category: "tarjeta",
  },
  "57": {
    title: "La tarjeta no permite este cobro",
    detail: "El emisor no autoriza compras por internet o este comercio con esa tarjeta.",
    category: "banco",
  },
  "58": {
    title: "Cobro no permitido",
    detail: "El banco no permite esta operación en este canal.",
    category: "banco",
  },
  "61": {
    title: "Supera el límite de la tarjeta",
    detail: "El monto pasa el tope diario o el cupo de la tarjeta.",
    category: "saldo",
  },
  "62": {
    title: "Tarjeta restringida",
    detail: "El emisor tiene bloqueada la tarjeta para compras en línea.",
    category: "banco",
  },
  "63": {
    title: "Falla de seguridad",
    detail: "El banco detectó un problema de seguridad en el cobro.",
    category: "fraude",
  },
  "65": {
    title: "El banco pide autenticación 3DS",
    detail:
      "El emisor exige verificación 3-D Secure (código SMS o app del banco) o se superó el número de intentos.",
    category: "threeds",
  },
  "75": {
    title: "Demasiados intentos",
    detail: "Se superó el número de intentos permitidos con esta tarjeta.",
    category: "tarjeta",
  },
  "78": {
    title: "Tarjeta no activada",
    detail: "La tarjeta aún no está habilitada para compras.",
    category: "tarjeta",
  },
  "91": {
    title: "El banco no respondió",
    detail: "El emisor no estuvo disponible. Intenta de nuevo en unos minutos.",
    category: "banco",
  },
  "96": {
    title: "Error del procesador",
    detail: "Falló el sistema del banco o de Wompi al autorizar.",
    category: "otro",
  },
  "1A": {
    title: "Se requiere verificación 3DS",
    detail:
      "El banco exige autenticación 3-D Secure y este cobro se envió sin ese paso.",
    category: "threeds",
  },
  N7: {
    title: "CVC incorrecto",
    detail: "El código de seguridad de la tarjeta no coincide.",
    category: "tarjeta",
  },
};

function extraOf(tx: WompiTransaction) {
  return tx.payment_method?.extra ?? {};
}

function processorCode(tx: WompiTransaction) {
  const extra = extraOf(tx);
  const raw = tx.processor_response_code || extra.processor_response_code || "";
  return String(raw).trim().toUpperCase() || null;
}

function rawMessage(tx: WompiTransaction) {
  const extra = extraOf(tx);
  const value = tx.status_message || extra.external_identifier || null;
  return value ? String(value) : null;
}

function looksLike3ds(tx: WompiTransaction, message: string) {
  const extra = extraOf(tx);
  const auth = extra.three_ds_auth;
  if (extra.is_three_ds) return true;
  if (extra.three_ds_auth_type) return true;
  if (auth?.current_step_status === "Non-Authenticated") return true;
  if (auth?.current_step === "AUTHENTICATION" && tx.status !== "APPROVED") return true;
  return /3ds|3-d|autenticaci[oó]n|challenge|otp/i.test(message);
}

function fromMessage(message: string): DeclineExplanation | null {
  const text = message.toLowerCase();
  if (/fondo|insuficiente|saldo|cupo|insufficient/.test(text)) {
    return {
      title: "Fondos insuficientes",
      detail: "La tarjeta no tiene saldo o cupo para este cobro.",
      category: "saldo",
      code: null,
      rawMessage: message,
    };
  }
  if (/3ds|3-d|autenticaci[oó]n|challenge|otp/.test(text)) {
    return {
      title: "Falló o se exige verificación 3DS",
      detail: "El banco pidió autenticación 3-D Secure o no se completó.",
      category: "threeds",
      code: null,
      rawMessage: message,
    };
  }
  if (/vencid|expir/.test(text)) {
    return {
      title: "Tarjeta vencida",
      detail: "La fecha de la tarjeta no es válida.",
      category: "tarjeta",
      code: null,
      rawMessage: message,
    };
  }
  if (/cvc|cvv|seguridad/.test(text)) {
    return {
      title: "CVC incorrecto",
      detail: "El código de seguridad no coincide.",
      category: "tarjeta",
      code: null,
      rawMessage: message,
    };
  }
  if (/fraude|stolen|perdid|robad/.test(text)) {
    return {
      title: "El banco bloqueó la tarjeta",
      detail: "El emisor rechazó el cobro por seguridad.",
      category: "fraude",
      code: null,
      rawMessage: message,
    };
  }
  return null;
}

export function explainTransaction(tx: WompiTransaction): DeclineExplanation {
  const code = processorCode(tx);
  const message = rawMessage(tx);
  const extra = extraOf(tx);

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

  if (
    extra.three_ds_auth_type === "challenge_denied" ||
    extra.three_ds_auth?.current_step_status === "Non-Authenticated" ||
    extra.three_ds_auth_type === "authentication_error"
  ) {
    return {
      title: "Rechazado por 3DS",
      detail:
        "El banco no autenticó al tarjetahabiente con 3-D Secure. El cobro se envió sin ese desafío o el emisor lo exigió.",
      category: "threeds",
      code,
      rawMessage: message,
    };
  }

  if (code && PROCESSOR_CODES[code]) {
    const mapped = PROCESSOR_CODES[code];
    return { ...mapped, code, rawMessage: message };
  }

  if (looksLike3ds(tx, message ?? "") && tx.status !== "APPROVED") {
    return {
      title: "El banco pide o rechazó 3DS",
      detail:
        "La transacción involucra autenticación 3-D Secure. Sin ese paso el emisor puede declinar el cobro.",
      category: "threeds",
      code,
      rawMessage: message,
    };
  }

  const fromStatus = message ? fromMessage(message) : null;
  if (fromStatus) return { ...fromStatus, code };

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
    detail: message || "El banco emisor no autorizó el cobro. Revisa saldo, datos de la tarjeta o si exige 3DS.",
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
      return "Seguridad";
    case "ok":
      return "Aprobado";
    case "pendiente":
      return "Pendiente";
    default:
      return "Otro";
  }
}

export function isFinalStatus(status: WompiStatus | string) {
  return status !== "PENDING";
}
