import React, { useState } from "react";
import { BellRing, Printer, RefreshCw, X } from "lucide-react";
import type { BuzzerState, PrintJob, Sale } from "../types/pos";
import {
  isLocalPrinterEnabled,
  setLocalPrinterEnabled,
} from "../services/printerBridge";

interface BuzzerPrintDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeBuzzers: BuzzerState[];
  printJobs: PrintJob[];
  sales: Sale[];
  onRelease: (number: string) => void;
  onRetry: (jobId: string) => void;
}

export const BuzzerPrintDrawer: React.FC<BuzzerPrintDrawerProps> = ({
  isOpen,
  onClose,
  activeBuzzers,
  printJobs,
  sales,
  onRelease,
  onRetry,
}) => {
  const [printerEnabled, setPrinterEnabled] = useState(isLocalPrinterEnabled);
  if (!isOpen) return null;

  const handleDrawerKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key === "Enter") {
      e.stopPropagation();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/70 backdrop-blur-sm flex justify-end"
      role="dialog"
      aria-modal="true"
      onKeyDown={handleDrawerKeyDown}
    >
      <div className="w-full max-w-xl h-full bg-slate-900 border-l border-slate-700 shadow-2xl flex flex-col">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <BellRing className="w-5 h-5 text-amber-400" />
              Llamadores activos & cola de impresión
            </h2>
            <p className="text-xs text-slate-400">F10 · Esc para cerrar</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={printerEnabled}
              onClick={() => {
                const next = !printerEnabled;
                setPrinterEnabled(next);
                setLocalPrinterEnabled(next);
              }}
              className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-bold ${
                printerEnabled
                  ? "border-emerald-600 bg-emerald-950/40 text-emerald-300"
                  : "border-slate-700 bg-slate-950 text-slate-400"
              }`}
            >
              Impresora local {printerEnabled ? "ON" : "OFF"}
            </button>
            <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800" title="Cerrar (Esc)">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          <section>
            <h3 className="text-xs uppercase tracking-wider text-slate-400 font-bold mb-2">
              Llamadores en curso ({activeBuzzers.length})
            </h3>
            <div className="space-y-2">
              {activeBuzzers.length === 0 ? (
                <p className="text-sm text-slate-500 border border-dashed border-slate-800 rounded-xl p-4">Sin llamadores activos.</p>
              ) : activeBuzzers.map((buzzer) => {
                const sale = sales.find((entry) => entry.id === buzzer.saleId);
                const summary = sale?.items
                  .map((item) => {
                    const modifiers = item.selectedModifiers.map((modifier) => modifier.name).join(", ");
                    return `${item.qty}x ${item.name}${modifiers ? ` (${modifiers})` : ""}`;
                  })
                  .join(" · ");
                return (
                  <div key={buzzer.number} className="rounded-xl border border-amber-700/60 bg-amber-950/20 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-2xl font-black font-mono text-amber-300">#{buzzer.number}</div>
                        <div className="text-xs text-slate-300">
                          Ticket #{buzzer.ticketNumber}
                          {summary ? ` · ${summary}` : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRelease(buzzer.number)}
                        className="min-h-11 shrink-0 rounded-xl bg-blue-600 px-3 py-3 text-xs font-black text-white hover:bg-blue-500"
                      >
                        Entregado / Liberar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section>
            <h3 className="text-xs uppercase tracking-wider text-slate-400 font-bold mb-2">
              Cola de impresión ({printJobs.length})
            </h3>
            <div className="space-y-2">
              {printJobs.length === 0 ? (
                <p className="text-sm text-slate-500 border border-dashed border-slate-800 rounded-xl p-4">Sin trabajos pendientes.</p>
              ) : printJobs.slice(0, 20).map((job) => (
                <div
                  key={job.id}
                  className={`rounded-xl border p-3 ${
                    printerEnabled && job.status === "FAILED"
                      ? "border-rose-600 bg-rose-950/40"
                      : "border-slate-800 bg-slate-950/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Printer className="w-4 h-4 shrink-0 text-slate-400" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white">
                          {job.kind === "CUSTOMER_TICKET" ? "Ticket" : "Comanda Cocina"} · #{job.ticketNumber}
                        </div>
                        <div className="text-[10px] font-mono text-slate-300">
                          {job.target} ·{" "}
                          <span className={printerEnabled && job.status === "FAILED" ? "font-bold text-rose-300" : ""}>
                          {!printerEnabled && job.status === "FAILED" ? "DESACTIVADA" : job.status}
                          </span>
                        </div>
                      </div>
                    </div>
                    {printerEnabled && job.status === "FAILED" && (
                      <button
                        type="button"
                        onClick={() => onRetry(job.id)}
                        className="min-h-10 min-w-10 rounded-lg border border-rose-600 bg-rose-950/40 px-2.5 py-2 text-rose-200 hover:bg-rose-900/60"
                        title="Reintentar impresión"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {job.buzzerNumber && (
                    <div className="mt-2 text-xl font-black text-amber-300 font-mono">LLAMADOR #{job.buzzerNumber}</div>
                  )}
                  <pre className="mt-2 max-h-32 overflow-auto rounded-lg border border-slate-800 bg-black/40 p-2 text-[10px] leading-tight text-slate-300 whitespace-pre-wrap">
                    {job.payload}
                  </pre>
                  {job.lastError && printerEnabled && (
                    <p className="mt-2 text-[10px] text-rose-400">{job.lastError}</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
