import React, { useEffect, useMemo, useState } from "react";
import { Check, Copy, Printer, X } from "lucide-react";
import type { Invoice, Sale } from "../types/pos";
import { formatCurrency } from "../utils/format";
import { ticketNumberForSale } from "../utils/dispatchUtils";

interface SaleTicketModalProps {
  sale: Sale | null;
  invoice?: Invoice | null;
  onClose: () => void;
}

function formatTimeHHMM(isoDate: string): string {
  return new Date(isoDate).toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function formatDateDMY(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString("es-AR");
}

export const SaleTicketModal: React.FC<SaleTicketModalProps> = ({
  sale,
  invoice,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [printNotice, setPrintNotice] = useState<string | null>(null);

  useEffect(() => {
    setCopied(false);
    setPrintNotice(null);
  }, [sale?.id]);

  useEffect(() => {
    if (!sale) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sale, onClose]);

  const ticketData = useMemo(() => {
    if (!sale) return null;
    const ticketNumber = invoice?.ticketNumber || ticketNumberForSale(sale);
    const invoiceType = invoice?.invoiceType || sale.invoiceType || "FACTURA_B";
    const invoiceNumber = invoice?.invoiceNumber || sale.invoiceNumber;
    const fiscalStatus = invoice?.fiscalStatus || sale.fiscalStatus || "AUTORIZADO";
    const customer = invoice?.customer || sale.customer;
    const timestamp = sale.paidAt || invoice?.createdAt || sale.createdAt;
    const items = invoice?.items?.length ? invoice.items : sale.items;
    const subtotal = Math.round(invoice?.subtotal ?? sale.subtotal);
    const discount = Math.round(invoice?.discount ?? sale.discount);
    const total = Math.round(invoice?.total ?? sale.total);
    const paymentMethod = invoice?.paymentMethod || sale.paymentMethod || "EFECTIVO";
    const cashReceived = invoice?.cashReceived ?? sale.cashReceived;
    const change = invoice?.change ?? sale.change;

    return {
      saleId: sale.id,
      ticketNumber,
      businessId: invoice?.businessId || sale.businessId,
      branchId: invoice?.branchId || sale.branchId,
      invoiceType,
      invoiceNumber,
      fiscalStatus,
      cae: invoice?.cae || sale.cae,
      caeExpiresAt: invoice?.caeExpiresAt,
      customer,
      timestamp,
      items,
      subtotal,
      discount,
      total,
      netAmount: invoice?.netAmount ?? (invoiceType === "FACTURA_A" ? Math.round(total / 1.21) : total),
      ivaAmount: invoice?.ivaAmount ?? (invoiceType === "FACTURA_A" ? Math.round(total - total / 1.21) : 0),
      paymentMethod,
      cashReceived,
      change,
      buzzerNumber: sale.buzzerNumber,
    };
  }, [sale, invoice]);

  if (!sale || !ticketData) return null;

  const handlePrint = () => {
    setPrintNotice(null);
    try {
      if (typeof window.print !== "function") {
        setPrintNotice("La impresión desde navegador no está disponible en este dispositivo.");
        return;
      }
      window.print();
    } catch {
      setPrintNotice("No se pudo iniciar la impresión. La venta sigue confirmada.");
    }
  };

  const handleCopy = async () => {
    const lines = [
      "KIOSCO TERMAS",
      `${ticketData.businessId} · ${ticketData.branchId}`,
      `TICKET #${ticketData.ticketNumber}`,
      `${ticketData.invoiceType === "FACTURA_A" ? 'FACTURA "A"' : 'FACTURA "B"'}${ticketData.invoiceNumber ? ` N° ${ticketData.invoiceNumber}` : ""}`,
      `FECHA: ${formatDateDMY(ticketData.timestamp)} ${formatTimeHHMM(ticketData.timestamp)}`,
      ticketData.customer?.businessName
        ? `CLIENTE: ${ticketData.customer.businessName}${ticketData.customer.cuit ? ` (CUIT: ${ticketData.customer.cuit})` : ""}`
        : "CLIENTE: Consumidor Final",
      "----------------------------------------",
      ...ticketData.items.flatMap((item) => [
        `${item.qty}x ${item.name} - ${formatCurrency(Math.round(item.subtotal))}`,
        ...item.selectedModifiers.map(
          (mod) => `   + ${mod.name}${mod.priceDelta ? ` (${formatCurrency(Math.round(mod.priceDelta * item.qty))})` : ""}`,
        ),
      ]),
      "----------------------------------------",
      `TOTAL: ${formatCurrency(ticketData.total)}`,
      `PAGO: ${ticketData.paymentMethod}`,
      `ESTADO FISCAL: ${ticketData.fiscalStatus}`,
    ];

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setPrintNotice("No se pudo copiar el ticket al portapapeles.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex flex-col items-center overflow-y-auto bg-slate-950/85 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Ticket #${ticketData.ticketNumber}`}
    >
      <div className="ticket-no-print mb-3 flex w-full max-w-md flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3 shadow-xl">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-white">
            Ticket #{ticketData.ticketNumber}
          </h2>
          <p className="text-[11px] text-slate-400 font-mono">
            {ticketData.invoiceType === "FACTURA_A" ? "Factura A" : "Factura B"}
            {ticketData.invoiceNumber ? ` · ${ticketData.invoiceNumber}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-10 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 flex items-center gap-1.5"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? "Copiado" : "Copiar"}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="min-h-10 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950 flex items-center gap-1.5 shadow-sm"
          >
            <Printer className="w-4 h-4 stroke-[2.5]" />
            <span>Imprimir ticket</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-lg border border-slate-700 p-2 text-slate-400 hover:text-white hover:bg-slate-800"
            title="Cerrar (Esc)"
            aria-label="Cerrar ticket"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {printNotice && (
          <p className="w-full rounded-lg border border-amber-700/60 bg-amber-950/50 px-2.5 py-1.5 text-[11px] text-amber-200">
            {printNotice}
          </p>
        )}
      </div>

      <div
        id="thermal-ticket"
        className="w-full max-w-[340px] bg-[#fbfbf8] text-slate-900 p-4 rounded-sm shadow-2xl font-mono text-[11px] leading-tight flex flex-col border-t-4 border-b-4 border-slate-400 select-text"
      >
        {/* Encabezado comercio */}
        <div className="text-center space-y-0.5 pb-2 border-b border-dashed border-slate-400">
          <div className="font-black text-sm tracking-widest text-black">
            KIOSCO TERMAS
          </div>
          <div className="text-[10px] text-slate-700 font-bold">
            COMPLEJO TERMAL
          </div>
          <div className="text-[9px] text-slate-600">
            {ticketData.businessId} • {ticketData.branchId}
          </div>
        </div>

        {/* Datos comprobante y ticket */}
        <div className="py-2 border-b border-dashed border-slate-400 space-y-1">
          <div className="flex items-center justify-between font-black text-xs text-black">
            <span>TICKET #{ticketData.ticketNumber}</span>
            <span>
              {ticketData.invoiceType === "FACTURA_A" ? 'FACTURA "A"' : 'FACTURA "B"'}
            </span>
          </div>
          {ticketData.invoiceNumber && (
            <div className="text-[10px] font-bold text-slate-700">
              N° {ticketData.invoiceNumber}
            </div>
          )}
          <div className="flex justify-between text-[10px] text-slate-600">
            <span>Fecha: {formatDateDMY(ticketData.timestamp)}</span>
            <span>Hora: {formatTimeHHMM(ticketData.timestamp)}</span>
          </div>
          {ticketData.buzzerNumber && (
            <div className="text-[10px] font-bold text-black">
              Llamador: #{ticketData.buzzerNumber}
            </div>
          )}
          <div className="pt-1 text-[10px]">
            <div className="font-bold text-black">
              CLIENTE: {ticketData.customer?.businessName || "Consumidor Final"}
            </div>
            {ticketData.customer?.cuit && (
              <div className="text-slate-700">
                CUIT: {ticketData.customer.cuit}
                {ticketData.customer.taxCondition ? ` (${ticketData.customer.taxCondition})` : ""}
              </div>
            )}
          </div>
        </div>

        {/* Ítems */}
        <div className="py-2 border-b border-dashed border-slate-400 space-y-1">
          <div className="flex justify-between font-bold text-[10px] text-slate-700 border-b border-slate-300 pb-1">
            <span className="w-8">CANT</span>
            <span className="flex-1">DETALLE</span>
            <span className="w-16 text-right">P.UNIT</span>
            <span className="w-16 text-right">TOTAL</span>
          </div>

          {ticketData.items.map((item, idx) => (
            <div key={`${item.lineKey}-${idx}`} className="space-y-0.5 pt-1">
              <div className="flex justify-between">
                <span className="w-8 font-bold">{item.qty}</span>
                <span className="flex-1 font-bold text-black truncate pr-1">
                  {item.name}
                </span>
                <span className="w-16 text-right text-slate-600">
                  {formatCurrency(Math.round(item.unitFinalPrice))}
                </span>
                <span className="w-16 text-right font-bold text-black">
                  {formatCurrency(Math.round(item.subtotal))}
                </span>
              </div>
              {item.selectedModifiers.map((mod, mIdx) => (
                <div
                  key={`${mod.modifierId}-${mIdx}`}
                  className="pl-8 text-[9px] text-slate-600 flex justify-between italic"
                >
                  <span>+ {mod.name}</span>
                  {mod.priceDelta !== 0 && (
                    <span>{formatCurrency(Math.round(mod.priceDelta * item.qty))}</span>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Totales */}
        <div className="py-2 border-b border-dashed border-slate-400 space-y-1">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal:</span>
            <span>{formatCurrency(ticketData.subtotal)}</span>
          </div>
          {ticketData.discount > 0 && (
            <div className="flex justify-between text-rose-700">
              <span>Descuento:</span>
              <span>-{formatCurrency(ticketData.discount)}</span>
            </div>
          )}
          {ticketData.invoiceType === "FACTURA_A" && (
            <>
              <div className="flex justify-between text-slate-600 pt-1 border-t border-slate-200">
                <span>Neto Gravado (21%):</span>
                <span>{formatCurrency(Math.round(ticketData.netAmount))}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>IVA (21%):</span>
                <span>{formatCurrency(Math.round(ticketData.ivaAmount))}</span>
              </div>
            </>
          )}
          <div className="flex justify-between font-black text-sm text-black pt-1 border-t border-slate-300">
            <span>TOTAL:</span>
            <span>{formatCurrency(ticketData.total)}</span>
          </div>
        </div>

        {/* Medio de pago */}
        <div className="py-2 border-b border-dashed border-slate-400 space-y-0.5 text-[10px]">
          <div className="flex justify-between font-bold">
            <span>FORMA DE PAGO:</span>
            <span>{ticketData.paymentMethod}</span>
          </div>
          {ticketData.cashReceived !== undefined && ticketData.cashReceived > 0 && (
            <>
              <div className="flex justify-between text-slate-600">
                <span>RECIBIDO:</span>
                <span>{formatCurrency(Math.round(ticketData.cashReceived))}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-800">
                <span>VUELTO:</span>
                <span>{formatCurrency(Math.round(ticketData.change || 0))}</span>
              </div>
            </>
          )}
        </div>

        {/* Estado fiscal / offline */}
        <div className="pt-2 text-center space-y-1 text-[9px] text-slate-600">
          <div className="font-bold text-slate-800">
            ESTADO FISCAL: {ticketData.fiscalStatus}
          </div>
          {ticketData.cae && (
            <div>CAE: {ticketData.cae}</div>
          )}
          <div className="text-[8px] text-slate-500 pt-1">
            Comprobante de venta · ID {ticketData.saleId}
          </div>
        </div>
      </div>
    </div>
  );
};
