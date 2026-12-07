// ─── Hook de Atajos de Teclado POS – Kiosco Termas ────────────────────────────
// Centraliza los atajos de teclado para operaciones ágiles de mostrador.
// Maneja atajos de caja respetando los inputs de texto y del navegador.

import { useEffect, type RefObject } from "react";

export interface PosShortcutsOptions {
  /** Ref al input del buscador para enfocar con F2 */
  searchInputRef?: RefObject<HTMLInputElement | null>;
  /** Callback para abrir vista de cobro (F8) */
  onOpenCheckout?: () => void;
  /** Callback para cobro rápido en efectivo (F9) */
  onQuickCash?: () => void;
  /** Callback para cerrar modal/paneles con Esc sin perder el carrito */
  onEscape?: () => void;
  /** Callback al presionar '+' (ajusta cantidad del ítem seleccionado o el último) */
  onIncrementLastItem?: () => void;
  /** Callback al presionar 'Enter' sobre el ítem seleccionado en carrito */
  onIncrementSelectedItem?: () => void;
  /** Callback al presionar '-' (ajusta cantidad del último ítem en carrito) */
  onDecrementLastItem?: () => void;
  /** Selecciona una línea del carrito por posición visible (teclas 1–9) */
  onSelectCartLineByIndex?: (index: number) => boolean;
  onSendToQr1?: () => void;
  onSendToQr2?: () => void;
  onOpenBuzzerPanel?: () => void;
  /** Selector inline de extras abierto; conserva solo búsqueda y cobro. */
  modifierPanelOpen?: boolean;
  /** Si true, bloquea atajos de acción manteniendo Esc para cerrar el overlay activo */
  modalOpen?: boolean;
  /** Si true, deshabilita temporalmente todos los atajos */
  disabled?: boolean;
}

/**
 * Escucha atajos globales de mostrador:
 * - F2: Enfoca buscador/lector.
 * - F8: Dispara cobro rápido en efectivo.
 * - F9: Abre modal de cobro del carrito.
 * - Esc: Cierra modales / paneles activos.
 * - '1'–'9': Selecciona la línea correspondiente del carrito (fuera de inputs).
 * - '+' / '-': Ajusta cantidad de la línea seleccionada (o la última).
 */
export function usePosShortcuts({
  searchInputRef,
  onOpenCheckout,
  onQuickCash,
  onEscape,
  onIncrementLastItem,
  onIncrementSelectedItem,
  onDecrementLastItem,
  onSelectCartLineByIndex,
  onSendToQr1,
  onSendToQr2,
  onOpenBuzzerPanel,
  modifierPanelOpen = false,
  modalOpen = false,
  disabled = false,
}: PosShortcutsOptions): void {
  useEffect(() => {
    if (disabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      // 1. No intervenir ante combinaciones del sistema o navegador (Ctrl, Cmd/Meta, Alt)
      // Preserva Ctrl++ / Ctrl+- (zoom del navegador), Ctrl+R (recargar), Ctrl+F, etc.
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      const target = event.target instanceof HTMLElement ? event.target : null;
      const isInput = Boolean(
        target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.tagName === "SELECT" ||
            target.isContentEditable ||
            target.closest("[contenteditable='true'], [contenteditable='']")),
      );

      // ── Esc: Cerrar modal / panel ──
      // Esc opera globalmente para poder cerrar modales o deseleccionar sin tocar el carrito
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onEscape?.();
        return;
      }

      // Con un modal o drawer abierto, no disparar atajos de catálogo, carrito o cobro
      if (modalOpen) {
        return;
      }

      // ── F2: Enfocar buscador/lector ──
      if (event.key === "F2") {
        event.preventDefault();
        searchInputRef?.current?.focus();
        searchInputRef?.current?.select();
        return;
      }

      // ── Si el foco está dentro de un campo de texto o formulario, no disparar atajos de mostrador ──
      if (isInput) {
        return;
      }

      if (
        modifierPanelOpen &&
        event.key !== "F8" &&
        event.key !== "F9"
      ) {
        return;
      }

      if (/^[1-9]$/.test(event.key)) {
        const selected = onSelectCartLineByIndex?.(Number(event.key) - 1) ?? false;
        if (selected) event.preventDefault();
        return;
      }

      if (event.key === "F6") {
        event.preventDefault();
        onSendToQr1?.();
        return;
      }

      if (event.key === "F7") {
        event.preventDefault();
        onSendToQr2?.();
        return;
      }

      if (event.key === "F10") {
        event.preventDefault();
        onOpenBuzzerPanel?.();
        return;
      }

      // ── F8: Abrir vista de cobro unificada ──
      if (event.key === "F8") {
        event.preventDefault();
        onOpenCheckout?.();
        return;
      }

      // ── F9: Cobro rápido en efectivo (vista unificada con Efectivo preseleccionado) ──
      if (event.key === "F9") {
        event.preventDefault();
        onQuickCash?.();
        return;
      }

      // ── Enter: Incrementa el ítem seleccionado del carrito (respetando controles nativos) ──
      if (event.key === "Enter") {
        const isNativeActionControl = Boolean(
          target &&
            (target.tagName === "BUTTON" ||
              target.tagName === "A" ||
              target.tagName === "SUMMARY" ||
              target.closest("button, a, summary")),
        );
        if (!isNativeActionControl) {
          event.preventDefault();
          onIncrementSelectedItem?.();
        }
        return;
      }

      // ── '+' y '-': Ajustar cantidad del último ítem (SOLO FUERA DE INPUTS) ──
      if (
        event.key === "+" ||
        event.code === "NumpadAdd" ||
        (event.key === "=" && event.shiftKey)
      ) {
        event.preventDefault();
        onIncrementLastItem?.();
        return;
      }

      if (
        event.key === "-" ||
        event.code === "NumpadSubtract" ||
        event.code === "Minus"
      ) {
        event.preventDefault();
        onDecrementLastItem?.();
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    searchInputRef,
    onOpenCheckout,
    onQuickCash,
    onEscape,
    onIncrementLastItem,
    onIncrementSelectedItem,
    onDecrementLastItem,
    onSelectCartLineByIndex,
    onSendToQr1,
    onSendToQr2,
    onOpenBuzzerPanel,
    modifierPanelOpen,
    modalOpen,
    disabled,
  ]);
}
