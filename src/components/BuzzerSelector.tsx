import React from "react";
import { BellRing, AlertTriangle } from "lucide-react";
import type { BuzzerSlot } from "../utils/dispatchUtils";

interface BuzzerSelectorProps {
  slots: BuzzerSlot[];
  selectedBuzzer: string;
  onSelect: (buzzerNumber: string) => void;
  nextAvailable: string | null;
}

export const BuzzerSelector: React.FC<BuzzerSelectorProps> = ({
  slots,
  selectedBuzzer,
  onSelect,
  nextAvailable,
}) => {
  const occupiedCount = slots.filter((slot) => slot.occupied).length;
  const freeCount = slots.length - occupiedCount;

  return (
    <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-950/20 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <BellRing className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="text-xs font-bold text-amber-200">
            Llamador (1–20, opcional)
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono">
          <span className="text-slate-400">
            Libres: <strong className="text-emerald-400">{freeCount}</strong>
          </span>
          <button
            type="button"
            onClick={() => onSelect("")}
            aria-pressed={selectedBuzzer === ""}
            className={`px-1.5 py-0.5 rounded border transition-colors ${
              selectedBuzzer === ""
                ? "bg-slate-700 border-slate-500 text-white font-bold"
                : "bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500"
            }`}
          >
            Sin llamador
          </button>
          {nextAvailable && (
            <button
              type="button"
              onClick={() => onSelect(nextAvailable)}
              className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/50 text-amber-300 font-bold hover:bg-amber-500/30"
              title={`Asignar el primer llamador libre (#${nextAvailable})`}
            >
              Auto #{nextAvailable}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
        {slots.map((slot) => {
          const isSelected = selectedBuzzer === slot.number;
          return (
            <button
              key={slot.number}
              type="button"
              disabled={slot.occupied}
              onClick={() => onSelect(isSelected ? "" : slot.number)}
              aria-pressed={isSelected}
              title={
                slot.occupied
                  ? `Llamador #${slot.number} ocupado`
                  : isSelected
                    ? `Quitar llamador #${slot.number}`
                    : `Seleccionar llamador #${slot.number}`
              }
              className={`h-9 rounded-lg border font-mono text-xs font-bold transition-all ${
                slot.occupied
                  ? "border-rose-900/50 bg-slate-900/70 text-slate-600 line-through cursor-not-allowed"
                  : isSelected
                    ? "border-amber-300 bg-amber-500 text-slate-950 ring-2 ring-amber-400/50 shadow-md"
                    : "border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400 hover:text-amber-300"
              }`}
            >
              {slot.numeric}
            </button>
          );
        })}
      </div>

      {!nextAvailable ? (
        <div className="flex items-center gap-1.5 text-[11px] text-amber-300 font-medium">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>
            Todos los llamadores (1–20) están ocupados. Podés cobrar sin llamador o liberar uno desde F10.
          </span>
        </div>
      ) : selectedBuzzer ? (
        <p className="text-[11px] text-amber-300 font-mono">
          Asignado: llamador #{selectedBuzzer} (tocá de nuevo para quitar).
        </p>
      ) : (
        <p className="text-[11px] text-slate-400">
          Opcional: elegí un número (1–20) o cobrá directo sin llamador.
        </p>
      )}
    </div>
  );
};
