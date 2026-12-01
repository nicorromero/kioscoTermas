import React from "react";
import {
  Wifi,
  WifiOff,
  Keyboard,
  Store,
  FileText,
  Layers,
  Sun,
  Moon,
  BellRing,
  Printer,
} from "lucide-react";
import { usePosStore } from "../store/usePosStore";
import { formatCurrency } from "../utils/format";
import { calculateExpectedCash } from "../utils/cashShiftUtils";

export type PosView = "caja" | "facturacion";
export type PosColorTheme = "dark" | "light";

interface HeaderProps {
  activeView: PosView;
  onSelectView: (view: PosView) => void;
  queuedCount: number;
  colorTheme: PosColorTheme;
  onToggleColorTheme: () => void;
  onOpenBuzzerPanel: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onSelectView,
  queuedCount,
  colorTheme,
  onToggleColorTheme,
  onOpenBuzzerPanel,
}) => {
  const businessId = usePosStore((s) => s.businessId);
  const branchId = usePosStore((s) => s.branchId);
  const catalogReady = usePosStore((s) => s.catalogReady);
  const isOffline = usePosStore((s) => s.isOffline);
  const setOfflineMode = usePosStore((s) => s.setOfflineMode);
  const cartItemCount = usePosStore((s) =>
    s.cart.reduce((sum, item) => sum + item.qty, 0)
  );
  const pendingFiscalCount = usePosStore(
    (s) =>
      s.invoices.filter((i) => i.fiscalStatus === "PENDIENTE_ENVIO_ARCA").length
  );
  const activeShift = usePosStore((s) => s.activeShift);
  const activeOperator = usePosStore((s) => s.activeOperator);
  const activeBuzzers = usePosStore((s) => s.activeBuzzers);
  const printJobs = usePosStore((s) => s.printJobs);
  const completedSales = usePosStore((s) => s.completedSales);
  const failedJobs = printJobs.filter((job) => job.status === "FAILED").length;
  const shiftCash = completedSales
    .filter((sale) =>
      (sale.shiftId === activeShift?.id || sale.settledInShiftId === activeShift?.id)
      && sale.status === "PAGADA",
    )
    .filter((sale) => sale.paymentMethod === "EFECTIVO")
    .reduce((sum, sale) => sum + sale.total, 0);
  const cashInTotal = (activeShift?.movements ?? [])
    .filter((movement) => movement.type === "CASH_IN")
    .reduce((sum, movement) => sum + movement.amount, 0);
  const withdrawalsTotal = (activeShift?.movements ?? [])
    .filter((movement) => movement.type === "WITHDRAWAL")
    .reduce((sum, movement) => sum + movement.amount, 0);
  const expensesTotal = (activeShift?.movements ?? [])
    .filter((movement) => movement.type === "EXPENSE")
    .reduce((sum, movement) => sum + movement.amount, 0);
  const expectedCash = activeShift
    ? calculateExpectedCash(
        activeShift.openingCash,
        shiftCash,
        cashInTotal,
        withdrawalsTotal,
        expensesTotal,
      )
    : 0;

  return (
    <header className="h-14 bg-slate-900 border-b border-slate-800 px-3 sm:px-4 flex items-center justify-between shrink-0 select-none">
      {/* ── Marca & Info Negocio ── */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-lg shadow-sm">
          🌊
        </div>
        <div className="hidden sm:block">
          <div className="flex items-center gap-2">
            <h1 className="font-bold text-sm tracking-wide text-white">
              KIOSCO TERMAS
            </h1>
            <span
              onClick={() => setOfflineMode(!isOffline)}
              className={`text-[10px] uppercase font-mono px-1.5 py-0.5 rounded border flex items-center gap-1 cursor-pointer transition-colors ${
                isOffline
                  ? "bg-amber-950/90 text-amber-300 border-amber-800"
                  : "bg-emerald-950/80 text-emerald-400 border-emerald-800/60"
              }`}
              title="Click para alternar Online / Offline"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isOffline ? "bg-amber-400 animate-pulse" : "bg-emerald-400"
                }`}
              />
              {isOffline ? "Offline" : "Online"}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-mono">
            {businessId} • {branchId}
          </p>
        </div>
      </div>

      {/* ── Navegación Superior ── */}
      <nav className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 shadow-inner">
        {/* Pestaña 1: Caja Kiosco */}
        <button
          type="button"
          onClick={() => onSelectView("caja")}
          className={`flex min-h-10 items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            activeView === "caja"
              ? "bg-blue-600 text-white shadow-md shadow-blue-950"
              : "text-slate-300 hover:text-white hover:bg-slate-900"
          }`}
        >
          <Store className="w-3.5 h-3.5" />
          <span>Caja Kiosco</span>
          {cartItemCount > 0 && (
            <span
              className={`text-[10px] px-1.5 rounded-full font-mono font-bold ${
                activeView === "caja"
                  ? "bg-slate-950 text-blue-200"
                  : "bg-emerald-950 text-emerald-400 border border-emerald-800"
              }`}
            >
              {cartItemCount}
            </span>
          )}
          {queuedCount > 0 && (
            <span className="text-[10px] px-1.5 rounded-full font-mono font-bold bg-amber-500 text-slate-950 animate-pulse">
              {queuedCount}
            </span>
          )}
        </button>

        {/* Pestaña 2: Facturación B/A + Offline */}
        <button
          type="button"
          onClick={() => onSelectView("facturacion")}
          className={`flex min-h-10 items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            activeView === "facturacion"
              ? "bg-blue-600 text-white shadow-md shadow-blue-950"
              : "text-slate-300 hover:text-white hover:bg-slate-900"
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Facturación B/A + Offline</span>
          {pendingFiscalCount > 0 && (
            <span className="text-[10px] px-1.5 rounded-full font-mono font-bold bg-amber-500 text-slate-950 animate-pulse">
              {pendingFiscalCount}
            </span>
          )}
        </button>

      </nav>

      {/* ── Atajos Rápidos & Simulador QR ── */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenBuzzerPanel}
          className="hidden lg:flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/90 px-2 py-1.5 text-[10px] text-slate-200"
          title="Abrir llamadores y cola de impresión (F10)"
        >
          <span className="font-bold">{activeShift ? "Turno activo" : "Sin turno"}</span>
          {activeShift && <span className="text-blue-300">Teórico {formatCurrency(expectedCash)}</span>}
          <span className="text-sky-300">{activeOperator} (F4)</span>
          <BellRing className="h-3.5 w-3.5 text-amber-300" />
          <span>{activeBuzzers.length} activos</span>
          <Printer className="h-3.5 w-3.5" />
          <span className={failedJobs > 0 ? "text-rose-400 font-bold" : "text-emerald-300"}>
            {failedJobs > 0 ? `${failedJobs} fallo(s)` : "OK"}
          </span>
        </button>
        {/* Cheat sheet atajos (visible en pantallas grandes) */}
        <div className="hidden xl:flex items-center gap-1.5 text-[10px] text-slate-400">
          <span className="bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 font-mono text-emerald-400">
            F2 <span className="text-slate-400 font-sans">Búsqueda</span>
          </span>
          <span className="bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 font-mono text-emerald-400">
            +/- <span className="text-slate-400 font-sans">Cant</span>
          </span>
          <span className="bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 font-mono text-blue-300">
            F8 <span className="text-slate-400 font-sans">Cobrar</span>
          </span>
          <span className="bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 font-mono text-blue-300">
            F9 <span className="text-slate-400 font-sans">Efectivo</span>
          </span>
          <span className="bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 font-mono text-rose-400">
            Esc <span className="text-slate-400 font-sans">Cerrar</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleColorTheme}
          aria-label={`Cambiar al tema ${colorTheme === "light" ? "oscuro" : "claro"} de alta visibilidad`}
          aria-pressed={colorTheme === "light"}
          title={`Cambiar al tema ${colorTheme === "light" ? "oscuro" : "claro"} de alta visibilidad`}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/90 text-slate-200 transition-colors hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
        >
          {colorTheme === "light" ? (
            <Moon className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Sun className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

      </div>
    </header>
  );
};
