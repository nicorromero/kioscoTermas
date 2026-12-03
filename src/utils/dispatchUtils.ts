import type {
  BuzzerState,
  CartItem,
  PrintJob,
  PrintTarget,
  Product,
  Sale,
} from "../types/pos";

export const MIN_BUZZER_NUMBER = 1;
export const MAX_BUZZER_NUMBER = 20;

export interface BuzzerSlot {
  number: string;
  numeric: number;
  occupied: boolean;
}

export interface BuzzerAvailability {
  occupiedNumbers: Set<string>;
  availableNumbers: string[];
  nextAvailable: string | null;
  slots: BuzzerSlot[];
}

export function normalizeBuzzerNumber(
  value?: string | number | null,
  min = MIN_BUZZER_NUMBER,
  max = MAX_BUZZER_NUMBER,
): string | undefined {
  if (value === undefined || value === null) return undefined;
  const raw = String(value).trim();
  if (!/^\d{1,2}$/.test(raw)) return undefined;
  const numeric = Number(raw);
  if (!Number.isInteger(numeric) || numeric < min || numeric > max) {
    return undefined;
  }
  return String(numeric).padStart(2, "0");
}

export function requiresPreparation(
  product: Product,
): boolean {
  if (product.requiresPrep !== undefined) return product.requiresPrep;
  return ["Sandwiches", "Licuados", "Combos"].includes(product.category);
}

export function cartItemRequiresPrep(
  item: CartItem,
  productsMap?: Map<string, Product>,
): boolean {
  if (item.requiresPrep !== undefined) return item.requiresPrep;
  const product = productsMap?.get(item.productId);
  return product ? requiresPreparation(product) : false;
}

export function saleRequiresBuzzer(
  items: CartItem[],
  products?: Product[] | Map<string, Product>,
): boolean {
  const productsMap =
    products instanceof Map
      ? products
      : products
        ? new Map(products.map((product) => [product.id, product]))
        : undefined;
  return items.some((item) => cartItemRequiresPrep(item, productsMap));
}

export function getBuzzerAvailability(
  activeBuzzers: BuzzerState[],
  activeSales: Sale[] = [],
  min = MIN_BUZZER_NUMBER,
  max = MAX_BUZZER_NUMBER,
): BuzzerAvailability {
  const occupiedNumbers = new Set<string>();

  for (const buzzer of activeBuzzers) {
    if (buzzer.releasedAt) continue;
    const normalized = normalizeBuzzerNumber(buzzer.number, min, max);
    if (normalized) occupiedNumbers.add(normalized);
  }

  for (const sale of activeSales) {
    if (sale.status === "CANCELADA" || sale.status === "PAGADA") continue;
    const normalized = normalizeBuzzerNumber(sale.buzzerNumber, min, max);
    if (normalized) occupiedNumbers.add(normalized);
  }

  const slots: BuzzerSlot[] = [];
  const availableNumbers: string[] = [];

  for (let numeric = min; numeric <= max; numeric += 1) {
    const number = String(numeric).padStart(2, "0");
    const occupied = occupiedNumbers.has(number);
    slots.push({ number, numeric, occupied });
    if (!occupied) availableNumbers.push(number);
  }

  return {
    occupiedNumbers,
    availableNumbers,
    nextAvailable: availableNumbers[0] ?? null,
    slots,
  };
}

export function findNextAvailableBuzzer(
  activeBuzzers: BuzzerState[],
  from = MIN_BUZZER_NUMBER,
  to = MAX_BUZZER_NUMBER,
  activeSales: Sale[] = [],
): string | null {
  return getBuzzerAvailability(activeBuzzers, activeSales, from, to).nextAvailable;
}

export function ticketNumberForSale(sale: { id: string; ticketNumber?: string }): string {
  if (sale.ticketNumber) return sale.ticketNumber;
  const digits = sale.id.replace(/\D/g, "");
  return digits.slice(-6).padStart(6, "0") || sale.id.slice(-6).toUpperCase();
}

function formatModifiers(item: CartItem): string {
  return item.selectedModifiers.map((modifier) => modifier.name).join(", ");
}

function ticketPayload(
  sale: Sale,
  ticketNumber: string,
  buzzerNumber?: string,
): string {
  const lines = [
    "================================",
    "       KIOSCO TERMAS",
    `TICKET #${ticketNumber}`,
    `FECHA ${new Date(sale.createdAt).toLocaleString("es-AR")}`,
    `OPERADOR ${sale.operatedBy ?? "Operador 1"}`,
    sale.qrAccountLabel ? `QR ${sale.qrAccountLabel}` : undefined,
    "================================",
    ...sale.items.map((item) => {
      const modifiers = formatModifiers(item);
      return `${item.qty}x ${item.name}${modifiers ? ` - ${modifiers}` : ""}`;
    }),
    "--------------------------------",
    `TOTAL ${sale.total.toLocaleString("es-AR", { minimumFractionDigits: 2 })}`,
    buzzerNumber ? `LLAMADOR N° ${buzzerNumber}` : undefined,
    "================================",
  ].filter((line): line is string => Boolean(line));
  return lines.join("\n");
}

function comandaPayload(
  sale: Sale,
  ticketNumber: string,
  buzzerNumber: string | undefined,
  items: CartItem[],
): string {
  return [
    "================================",
    `COMANDA #${ticketNumber}`,
    buzzerNumber ? `LLAMADOR N° ${buzzerNumber}` : "SIN LLAMADOR",
    `OPERADOR ${sale.operatedBy ?? "Operador 1"}`,
    "================================",
    ...items.map((item) => {
      const modifiers = formatModifiers(item);
      return `${item.qty}x ${item.name}${modifiers ? ` | ${modifiers}` : ""}`;
    }),
    "================================",
  ].join("\n");
}

export interface DispatchBuildResult {
  sale: Sale;
  jobs: PrintJob[];
  buzzerNumber?: string;
}

export function buildDispatchJobs(
  sale: Sale,
  products: Product[],
  activeBuzzers: BuzzerState[] = [],
): DispatchBuildResult {
  const ticketNumber = ticketNumberForSale(sale);
  const now = new Date().toISOString();
  const productsMap = new Map(products.map((product) => [product.id, product]));
  const prepItems = sale.items.filter((item) =>
    cartItemRequiresPrep(item, productsMap),
  );

  const requestedBuzzer = normalizeBuzzerNumber(sale.buzzerNumber);
  const buzzerInUse = requestedBuzzer
    ? activeBuzzers.some(
        (buzzer) =>
          !buzzer.releasedAt &&
          buzzer.saleId !== sale.id &&
          normalizeBuzzerNumber(buzzer.number) === requestedBuzzer,
      )
    : false;
  const buzzerNumber =
    requestedBuzzer && !buzzerInUse ? requestedBuzzer : undefined;

  const targets: PrintTarget[] = [
    "TICKET_PRINTER_1",
    "TICKET_PRINTER_2",
  ];
  const jobs: PrintJob[] = targets.map((target) => ({
    id: `print-${sale.id}-${target}`,
    saleId: sale.id,
    ticketNumber,
    buzzerNumber,
    kind: "CUSTOMER_TICKET",
    target,
    status: "QUEUED",
    payload: ticketPayload(sale, ticketNumber, buzzerNumber),
    attempts: 0,
    createdAt: now,
  }));

  if (prepItems.length > 0) {
    jobs.push({
      id: `print-${sale.id}-KITCHEN_COMANDA`,
      saleId: sale.id,
      ticketNumber,
      buzzerNumber,
      kind: "KITCHEN_COMANDA",
      target: "KITCHEN_PRINTER",
      status: "QUEUED",
      payload: comandaPayload(sale, ticketNumber, buzzerNumber, prepItems),
      attempts: 0,
      createdAt: now,
    });
  }

  return {
    sale: {
      ...sale,
      buzzerNumber,
    },
    jobs,
    buzzerNumber,
  };
}
