import React, { useState, useEffect, useMemo } from "react";
import { X, Banknote, FileText, Building2, ArrowRight } from "lucide-react";
import type {
  BuzzerState,
  FiscalCustomer,
  InvoiceType,
  Sale,
} from "../types/pos";
import { formatCurrency } from "../utils/format";
import { formatCuit, isValidCuit, cleanCuit } from "../utils/cuit";
import {
  getBuzzerAvailability,
  normalizeBuzzerNumber,
} from "../utils/dispatchUtils";
import { getCashPaymentSuggestions } from "../utils/cashPayment";
import { BuzzerSelector } from "./BuzzerSelector";

interface QuickCashModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartTotal: number;
  cartDiscount: number;
  itemCount: number;
  requiresBuzzer: boolean;
  activeBuzzers: BuzzerState[];
  activeSales: Sale[];
  onConfirmQuickCash: (
    cashReceived: number,
    invoiceType: InvoiceType,
    customer?: FiscalCustomer,
    buzzerNumber?: string,
  ) => Promise<void>;
}

export const QuickCashModal: React.FC<QuickCashModalProps> = ({
  isOpen,
  onClose,
  cartTotal,
  cartDiscount,
  itemCount,
  requiresBuzzer,
  activeBuzzers,
  activeSales,
  onConfirmQuickCash,
}) => {
  const [cashReceivedInput, setCashReceivedInput] = useState("");
  const [invoiceType, setInvoiceType] = useState<InvoiceType>("FACTURA_B");
  const [cuitInput, setCuitInput] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [buzzerNumber, setBuzzerNumber] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const finalTotal = Math.max(0, cartTotal - cartDiscount);

  const buzzerAvailability = useMemo(
    () => getBuzzerAvailability(activeBuzzers, activeSales),
    [activeBuzzers, activeSales],
  );

  useEffect(() => {
    if (isOpen) {
      setCashReceivedInput(finalTotal.toString());
      setInvoiceType("FACTURA_B");
      setCuitInput("");
      setBusinessName("");
      setBuzzerNumber("");
    }
  }, [isOpen, finalTotal]);

  useEffect(() => {
    if (!isOpen || !requiresBuzzer) return;
    setBuzzerNumber((current) => {
      const normalized = normalizeBuzzerNumber(current);
      if (normalized && !buzzerAvailability.occupiedNumbers.has(normalized)) {
        return normalized;
      }
      return "";
    });
  }, [isOpen, requiresBuzzer, buzzerAvailability]);

  if (!isOpen) return null;

  const cashNum = parseFloat(cashReceivedInput) || 0;
  const change = Math.max(0, cashNum - finalTotal);
  const coversTotal = cashNum >= finalTotal;

  const quickBills = getCashPaymentSuggestions(finalTotal);

  const cuitClean = cleanCuit(cuitInput);
  const cuitValid = isValidCuit(cuitInput);
  const normalizedBuzzer = normalizeBuzzerNumber(buzzerNumber);
  const hasValidBuzzer =
    !requiresBuzzer ||
    buzzerNumber.trim() === "" ||
    (Boolean(normalizedBuzzer) &&
      !buzzerAvailability.occupiedNumbers.has(normalizedBuzzer!));
  const canConfirm =
    coversTotal &&
    hasValidBuzzer &&
    (invoiceType !== "FACTURA_A" || (cuitValid && businessName.trim().length >= 3));

  const handleConfirm = async () => {
    if (!canConfirm) return;
    try {
      setIsSubmitting(true);
      const customer: FiscalCustomer =
        invoiceType === "FACTURA_A"
          ? {
              cuit: cuitInput,
              businessName: businessName.trim(),
              taxCondition: "RESPONSABLE_INSCRIPTO",
            }
          : {
              businessName: "Consumidor Final",
              taxCondition: "CONSUMIDOR_FINAL",
            };

      await onConfirmQuickCash(
        cashNum,
        invoiceType,
        customer,
        requiresBuzzer ? normalizedBuzzer : undefined,
      );
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key === "Enter") {
      e.stopPropagation();
      const target = e.target as HTMLElement | null;
      if (target?.tagName !== "BUTTON" && canConfirm && !isSubmitting) {
        e.preventDefault();
        void handleConfirm();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 select-none animate-in fade-in duration-150"
      onKeyDown={handleKeyDown}
    >
      <div className="w-full max-w-md bg-slate-900 border border-blue-500/50 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Cabecera */}
        <div className="p-4 bg-blue-950/40 border-b border-blue-800/40 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-500/20 border border-blue-500/50 flex items-center justify-center text-blue-400">
              <Banknote className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <span>Efectivo Rápido</span>
                <span className="font-mono text-blue-300 bg-blue-950 px-1.5 py-0.2 rounded border border-blue-800 text-[10px]">
                  F8
                </span>
              </h2>
              <p className="text-[11px] text-slate-300">
                Cobro y emisión de Factura B en un solo paso
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            title="Cerrar (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Total destacado */}
        <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-xs uppercase text-slate-400 font-medium">
              Total a Pagar ({itemCount} ítems)
            </span>
          </div>
          <span className="text-3xl font-black font-mono text-blue-400">
            {formatCurrency(finalTotal)}
          </span>
        </div>

        <div className="p-4 space-y-4 max-h-[72vh] overflow-y-auto">
          {requiresBuzzer && (
            <BuzzerSelector
              slots={buzzerAvailability.slots}
              selectedBuzzer={normalizedBuzzer ?? ""}
              onSelect={setBuzzerNumber}
              nextAvailable={buzzerAvailability.nextAvailable}
            />
          )}

          {/* Selector de Comprobante Rápido */}
          <div>
            <label className="text-[11px] font-semibold text-slate-300 block mb-1.5">
              Comprobante a Emitir:
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setInvoiceType("FACTURA_B")}
                className={`py-2 px-3 rounded-lg border text-left flex items-center gap-2 transition-all ${
                  invoiceType === "FACTURA_B"
                    ? "bg-blue-950/50 border-blue-500 text-white font-bold ring-1 ring-blue-500"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-850"
                }`}
              >
                <FileText className="w-4 h-4 text-blue-400 shrink-0" />
                <span className="text-xs">Factura B (Consumidor Final)</span>
              </button>

              <button
                type="button"
                onClick={() => setInvoiceType("FACTURA_A")}
                className={`py-2 px-3 rounded-lg border text-left flex items-center gap-2 transition-all ${
                  invoiceType === "FACTURA_A"
                    ? "bg-blue-950/50 border-blue-500 text-white font-bold ring-1 ring-blue-500"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-850"
                }`}
              >
                <Building2 className="w-4 h-4 text-blue-400 shrink-0" />
                <span className="text-xs">Factura A (CUIT)</span>
              </button>
            </div>
          </div>

          {/* Form Factura A si se seleccionó */}
          {invoiceType === "FACTURA_A" && (
            <div className="p-3 bg-blue-950/30 border border-blue-900/60 rounded-xl space-y-2">
              <div>
                <label className="text-[11px] font-medium text-slate-300 block mb-1">
                  CUIT:
                </label>
                <input
                  type="text"
                  value={cuitInput}
                  onChange={(e) => setCuitInput(formatCuit(e.target.value))}
                  placeholder="30-71123456-6"
                  maxLength={13}
                  className="w-full px-3 py-1.5 bg-slate-900 border border-slate-600 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/50"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-slate-300 block mb-1">
                  Razón Social:
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Empresa S.A."
                  className="w-full px-3 py-1.5 bg-slate-900 border border-slate-600 rounded-lg text-xs text-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/50"
                />
              </div>
            </div>
          )}

          {/* Monto Recibido */}
          <div>
            <label className="text-xs font-semibold text-slate-200 block mb-1">
              Dinero Recibido:
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-slate-400 font-bold">
                $
              </span>
              <input
                type="number"
                step="100"
                autoFocus
                value={cashReceivedInput}
                onChange={(e) => setCashReceivedInput(e.target.value)}
                className="w-full pl-8 pr-3 py-2 bg-slate-950 border border-blue-500/80 rounded-lg text-xl font-mono font-black text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Billetes rápidos */}
          <div className="flex flex-wrap gap-1.5 items-center">
            <span className="text-[11px] text-slate-400 mr-1">Rápido:</span>
            {quickBills.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setCashReceivedInput(b.toString())}
                className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 hover:border-blue-500 text-xs font-mono text-blue-300 transition-colors"
              >
                {formatCurrency(b)}
              </button>
            ))}
          </div>

          {/* Vuelto a Entregar */}
          <div
            className={`p-3 rounded-xl border flex items-center justify-between font-mono ${
              coversTotal
                ? "bg-blue-950/60 border-blue-600 text-blue-300"
                : "bg-rose-950/60 border-rose-600 text-rose-300"
            }`}
          >
            <span className="text-xs font-sans font-bold">
              {coversTotal ? "Vuelto a Entregar:" : "Monto Insuficiente:"}
            </span>
            <span className="text-2xl font-black">
              {coversTotal
                ? formatCurrency(change)
                : formatCurrency(finalTotal - cashNum)}
            </span>
          </div>
        </div>

        {/* Botones de acción */}
        <div className="p-4 bg-slate-850 border-t border-slate-800 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800"
          >
            Cancelar (Esc)
          </button>

          <button
            type="button"
            disabled={!canConfirm || isSubmitting}
            onClick={handleConfirm}
            className="min-h-11 px-5 py-2.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 active:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-blue-950 flex items-center gap-2 transition-all"
          >
            <span>Cobrar e Imprimir Comprobante</span>
            <ArrowRight className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>
      </div>
    </div>
  );
};
