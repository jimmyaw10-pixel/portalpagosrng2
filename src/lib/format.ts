const cop = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

export function formatCop(pesos: number) {
  return cop.format(Math.round(pesos));
}

export function formatCopFromCents(cents: number) {
  return formatCop(cents / 100);
}

export function pesosToCents(pesos: number) {
  return Math.round(pesos * 100);
}

export function parsePesosInput(value: string) {
  const digits = value.replace(/[^\d]/g, "");
  if (!digits) return 0;
  return Number.parseInt(digits, 10);
}

export function statusLabel(status: string) {
  switch (status) {
    case "APPROVED":
      return "Aprobado";
    case "DECLINED":
      return "Rechazado";
    case "VOIDED":
      return "Anulado";
    case "ERROR":
      return "Error";
    default:
      return "Pendiente";
  }
}
