import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { usePosStore } from "./store/usePosStore";
import { usePosShortcuts } from "./hooks/usePosShortcuts";
import { saleRequiresBuzzer } from "./utils/dispatchUtils";
import type {
  Product,
  SelectedModifier,
  PaymentMethod,
  InvoiceType,
  FiscalCustomer,
} from "./types/pos";

import {
  Header,
  type PosColorTheme,
  type PosView,
} from "./components/Header";
import { CatalogColumn } from "./components/CatalogColumn";
import { CartColumn } from "./components/CartColumn";
import { QueueColumn } from "./components/QueueColumn";
import { PaymentModal } from "./components/PaymentModal";
import { QuickCashModal } from "./components/QuickCashModal";
import { CashShiftManager } from "./components/CashShiftManager";
import { BuzzerPrintDrawer } from "./components/BuzzerPrintDrawer";
import { SaleTicketModal } from "./components/SaleTicketModal";

function readColorThemePreference(): PosColorTheme {
  try {
    const preference = window.localStorage.getItem("kioscoTermas:theme");
    return preference === "dark" ? "dark" : "light";
  } catch (error) {
    console.error("No se pudo leer la preferencia de tema.", error);
    return "light";
  }
}

export function App() {
  const searchInputRef = useRef<HTMLInputElement>(null);

  // ── Navegación entre caja y facturación ──
  const [activeView, setActiveView] = useState<PosView>("caja");
  const [colorTheme, setColorTheme] =
    useState<PosColorTheme>(readColorThemePreference);

  // ── Store State & Actions ──
  const hydrate = usePosStore((s) => s.hydrate);
  const products = usePosStore((s) => s.products);
  const productsMap = usePosStore((s) => s.productsMap);
  const catalogReady = usePosStore((s) => s.catalogReady);
  const cart = usePosStore((s) => s.cart);
  const cartTotal = usePosStore((s) => s.cartTotal);
  const cartDiscount = usePosStore((s) => s.cartDiscount);
  const selectedLineKey = usePosStore((s) => s.selectedLineKey);
  const queue = usePosStore((s) => s.queue);
  const qrAccounts = usePosStore((s) => s.qrAccounts);
  const paymentHistory = usePosStore((s) => s.paymentHistory);
  const activeOperator = usePosStore((s) => s.activeOperator);
  const activeBuzzers = usePosStore((s) => s.activeBuzzers);
  const printJobs = usePosStore((s) => s.printJobs);
  const completedSales = usePosStore((s) => s.completedSales);
  const invoices = usePosStore((s) => s.invoices);
  const activeShift = usePosStore((s) => s.activeShift);

  const addToCartStore = usePosStore((s) => s.addToCart);
  const selectCartLine = usePosStore((s) => s.selectCartLine);
  const removeFromCart = usePosStore((s) => s.removeFromCart);
  const updateQty = usePosStore((s) => s.updateQty);
  const changeModifiers = usePosStore((s) => s.changeModifiers);
  const clearCart = usePosStore((s) => s.clearCart);
  const setCartDiscount = usePosStore((s) => s.setCartDiscount);
  const toggleFavorite = usePosStore((s) => s.toggleFavorite);

  const submitSaleStore = usePosStore((s) => s.submitSale);
  const markSalePaid = usePosStore((s) => s.markSalePaid);
  const markSaleRejected = usePosStore((s) => s.markSaleRejected);
  const retrySale = usePosStore((s) => s.retrySale);
  const cancelSale = usePosStore((s) => s.cancelSale);
  const recoverSaleToCart = usePosStore((s) => s.recoverSaleToCart);
  const setActiveOperator = usePosStore((s) => s.setActiveOperator);
  const releaseBuzzer = usePosStore((s) => s.releaseBuzzer);
  const retryPrintJob = usePosStore((s) => s.retryPrintJob);

  // ── Estado UI Local ──
  const [configuringProduct, setConfiguringProduct] = useState<Product | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentModalInitialMethod, setPaymentModalInitialMethod] = useState<PaymentMethod | undefined>(undefined);
  const [paymentModalInitialQr, setPaymentModalInitialQr] = useState<string | undefined>(undefined);
  const [isQuickCashModalOpen, setIsQuickCashModalOpen] = useState(false);

  const cartRequiresBuzzer = useMemo(
    () => saleRequiresBuzzer(cart, productsMap),
    [cart, productsMap],
  );
  const [isProductDrawerOpen, setIsProductDrawerOpen] = useState(false);
  const [isCashShiftDialogOpen, setIsCashShiftDialogOpen] = useState(false);
  const [isBuzzerPanelOpen, setIsBuzzerPanelOpen] = useState(false);
  const [drawerTargetProduct, setDrawerTargetProduct] = useState<Product | null>(null);
  const [isQueueExpanded, setIsQueueExpanded] = useState(false);
  const [selectedTicketSaleId, setSelectedTicketSaleId] = useState<string | null>(null);

  const rejectedCount = queue.filter(
    (sale) => sale.status === "PAGO_RECHAZADO",
  ).length;

  // Inicialización (IndexedDB hydrate)
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    document.documentElement.dataset.theme =
      colorTheme === "light" ? "arena" : "dark";
    try {
      window.localStorage.setItem("kioscoTermas:theme", colorTheme);
    } catch (error) {
      console.error("No se pudo guardar la preferencia de tema.", error);
    }
  }, [colorTheme]);

  // Manejadores del Drawer de Productos
  const handleOpenNewProduct = useCallback(() => {
    setDrawerTargetProduct(null);
    setIsProductDrawerOpen(true);
  }, []);

  const handleEditProduct = useCallback((product: Product) => {
    setDrawerTargetProduct(product);
    setIsProductDrawerOpen(true);
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setIsProductDrawerOpen(false);
    setDrawerTargetProduct(null);
  }, []);

  // Wrapper simple: el store activa la línea añadida para los atajos +/-.
  const handleAddToCart = useCallback(
    (product: Product, modifiers: SelectedModifier[] = []) => {
      addToCartStore(product, modifiers);
    },
    [addToCartStore]
  );

  const handleUpdateQty = useCallback(
    (lineKey: string, delta: number) => {
      updateQty(lineKey, delta);
    },
    [updateQty]
  );

  const handleRecoverSale = useCallback(
    (saleId: string) => {
      const sale = paymentHistory.find((entry) => entry.id === saleId);
      if (!sale) return;

      if (
        cart.length > 0 &&
        !window.confirm(
          "El carrito actual tiene productos. ¿Querés reemplazarlo por este pedido recuperado?",
        )
      ) {
        return;
      }

      recoverSaleToCart(saleId);
    },
    [cart.length, paymentHistory, recoverSaleToCart]
  );

  const handleOpenRejectedQueue = useCallback(() => {
    setActiveView("caja");
    setIsQueueExpanded(true);
  }, []);

  const handleCashShiftDialogChange = useCallback((isOpen: boolean) => {
    setIsCashShiftDialogOpen(isOpen);
  }, []);

  const hasModalOverlay =
    isPaymentModalOpen ||
    isQuickCashModalOpen ||
    isProductDrawerOpen ||
    isBuzzerPanelOpen ||
    isCashShiftDialogOpen ||
    selectedTicketSaleId !== null;

  // Atajos: +/- sobre la línea seleccionada (o la última como fallback).
  const handleIncrementLastItem = useCallback(() => {
    if (cart.length === 0 || hasModalOverlay || configuringProduct !== null) return;
    const targetKey =
      selectedLineKey && cart.some((i) => i.lineKey === selectedLineKey)
        ? selectedLineKey
        : cart[cart.length - 1].lineKey;
    handleUpdateQty(targetKey, 1);
  }, [cart, selectedLineKey, handleUpdateQty, hasModalOverlay, configuringProduct]);

  const handleDecrementLastItem = useCallback(() => {
    if (cart.length === 0 || hasModalOverlay || configuringProduct !== null) return;
    const targetKey =
      selectedLineKey && cart.some((i) => i.lineKey === selectedLineKey)
        ? selectedLineKey
        : cart[cart.length - 1].lineKey;
    handleUpdateQty(targetKey, -1);
  }, [cart, selectedLineKey, handleUpdateQty, hasModalOverlay, configuringProduct]);

  const handleSelectCartLineByIndex = useCallback(
    (index: number) => {
      if (hasModalOverlay || configuringProduct !== null) {
        return false;
      }

      const item = cart[index];
      if (!item) return false;
      selectCartLine(item.lineKey);
      return true;
    },
    [
      cart,
      selectCartLine,
      hasModalOverlay,
      configuringProduct,
    ],
  );

  // Atajo Esc: Cierra modales/paneles sin tocar el carrito
  const handleEscape = useCallback(() => {
    if (selectedTicketSaleId !== null) {
      setSelectedTicketSaleId(null);
      return;
    }
    if (isBuzzerPanelOpen) {
      setIsBuzzerPanelOpen(false);
      return;
    }
    if (isProductDrawerOpen) {
      setIsProductDrawerOpen(false);
      setDrawerTargetProduct(null);
      return;
    }
    if (isPaymentModalOpen) {
      setIsPaymentModalOpen(false);
      return;
    }
    if (isQuickCashModalOpen) {
      setIsQuickCashModalOpen(false);
      return;
    }
    if (configuringProduct) {
      setConfiguringProduct(null);
      return;
    }
  }, [isProductDrawerOpen, isPaymentModalOpen, isQuickCashModalOpen, configuringProduct, isBuzzerPanelOpen]);

  // Atajo F9: Abrir cobro normal (QR, Tarjeta, Efectivo)
  const handleOpenCheckout = useCallback(() => {
    if (cart.length === 0 || !activeShift || hasModalOverlay) return;
    setPaymentModalInitialMethod(undefined);
    setPaymentModalInitialQr(undefined);
    setIsPaymentModalOpen(true);
  }, [activeShift, cart.length, hasModalOverlay]);

  // Atajo F8: Efectivo Rápido (Factura B + vuelto instantáneo)
  const handleQuickCash = useCallback(() => {
    if (cart.length === 0 || !activeShift || hasModalOverlay) return;
    setIsQuickCashModalOpen(true);
  }, [activeShift, cart.length, hasModalOverlay]);

  const handleToggleOperator = useCallback(() => {
    setActiveOperator(
      activeOperator === "Operador 1" ? "Operador 2" : "Operador 1",
    );
  }, [activeOperator, setActiveOperator]);

  const enabledQrAccounts = qrAccounts.filter((account) => account.enabled);
  const handleSendToQr = useCallback(async (qrAccountId: string) => {
    if (
      cart.length === 0 ||
      !activeShift ||
      hasModalOverlay
    ) return;
    if (!qrAccounts.some((account) => account.id === qrAccountId && account.enabled)) return;
    await submitSaleStore(
      "QR",
      undefined,
      "FACTURA_B",
      undefined,
      undefined,
      qrAccountId,
    );
  }, [activeShift, cart.length, hasModalOverlay, qrAccounts, submitSaleStore]);

  // Registro de atajos de teclado (bloqueados fuera de Caja o con modales/drawers abiertos)
  usePosShortcuts({
    searchInputRef,
    onOpenCheckout: handleOpenCheckout,
    onQuickCash: handleQuickCash,
    onEscape: handleEscape,
    onIncrementLastItem: handleIncrementLastItem,
    onDecrementLastItem: handleDecrementLastItem,
    onSelectCartLineByIndex: handleSelectCartLineByIndex,
    onToggleOperator: handleToggleOperator,
    onSendToQr1: enabledQrAccounts[0]
      ? () => void handleSendToQr(enabledQrAccounts[0].id)
      : undefined,
    onSendToQr2: enabledQrAccounts[1]
      ? () => void handleSendToQr(enabledQrAccounts[1].id)
      : undefined,
    onOpenBuzzerPanel: () => setIsBuzzerPanelOpen(true),
    modifierPanelOpen: configuringProduct !== null,
    modalOpen: hasModalOverlay,
    disabled: activeView !== "caja" || isCashShiftDialogOpen,
  });

  // Finalizar cobro desde el modal general (F9)
  const handleSubmitSale = async (
    method: PaymentMethod,
    notes?: string,
    cashReceived?: number,
    invoiceType: InvoiceType = "FACTURA_B",
    customer?: FiscalCustomer,
    qrAccountId?: string,
    buzzerNumber?: string,
  ) => {
    await submitSaleStore(
      method,
      notes,
      invoiceType,
      customer,
      cashReceived,
      qrAccountId,
      buzzerNumber,
    );
  };

  // Confirmar cobro rápido en efectivo (F8)
  const handleConfirmQuickCash = async (
    cashReceived: number,
    invoiceType: InvoiceType = "FACTURA_B",
    customer?: FiscalCustomer,
    buzzerNumber?: string,
  ) => {
    await submitSaleStore(
      "EFECTIVO",
      "Cobro Rápido Mostrador",
      invoiceType,
      customer,
      cashReceived,
      undefined,
      buzzerNumber,
    );
  };

  const selectedTicketSale = useMemo(() => {
    if (!selectedTicketSaleId) return null;
    return (
      completedSales.find((s) => s.id === selectedTicketSaleId) ??
      paymentHistory.find((s) => s.id === selectedTicketSaleId && s.status === "PAGADA") ??
      null
    );
  }, [selectedTicketSaleId, completedSales, paymentHistory]);

  const selectedTicketInvoice = useMemo(() => {
    if (!selectedTicketSale) return null;
    return invoices.find((inv) => inv.saleId === selectedTicketSale.id) ?? null;
  }, [selectedTicketSale, invoices]);

  if (!catalogReady) {
    return (
      <div
        data-theme={colorTheme === "light" ? "arena" : "dark"}
        className="h-full flex items-center justify-center bg-slate-950 text-white font-mono gap-3"
      >
        <span className="w-4 h-4 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
        <span>Iniciando Catálogo e IndexedDB...</span>
      </div>
    );
  }

  return (
    <div
      data-theme={colorTheme === "light" ? "arena" : "dark"}
      className="h-full flex flex-col bg-slate-950 text-slate-100 overflow-hidden font-sans"
    >
      {/* ── Barra Superior ── */}
      <Header
        activeView={activeView}
        onSelectView={setActiveView}
        queuedCount={queue.length}
        colorTheme={colorTheme}
        onToggleColorTheme={() =>
          setColorTheme((currentTheme) =>
            currentTheme === "light" ? "dark" : "light"
          )
        }
        onOpenBuzzerPanel={() => setIsBuzzerPanelOpen(true)}
      />

      {rejectedCount > 0 && (
        <div
          role="alert"
          className="shrink-0 flex items-center justify-between gap-3 px-4 py-2 bg-rose-950 border-b border-rose-800 text-rose-100"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse shrink-0" />
            <p className="text-xs sm:text-sm font-medium">
              {rejectedCount} {rejectedCount === 1 ? "pago rechazado" : "pagos rechazados"} necesita
              {rejectedCount === 1 ? "" : "n"} atención.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenRejectedQueue}
            className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold transition-colors"
          >
            Abrir y resolver cola
          </button>
        </div>
      )}

      {activeView === "caja" && (
        <CashShiftManager
          onDialogChange={handleCashShiftDialogChange}
          onOpenSaleTicket={setSelectedTicketSaleId}
        />
      )}

      {/* ── Vista 1: Caja Kiosco (3 Columnas) ── */}
      {activeView === "caja" && (
        <main className="flex-1 flex overflow-hidden">
          {/* Columna 1: Catálogo (~55%) */}
          <CatalogColumn
            products={products}
            searchInputRef={searchInputRef}
            onAddToCart={handleAddToCart}
            onToggleFavorite={toggleFavorite}
            configuringProduct={configuringProduct}
            setConfiguringProduct={setConfiguringProduct}
            isProductDrawerOpen={isProductDrawerOpen}
            isModalOpen={hasModalOverlay}
            drawerTargetProduct={drawerTargetProduct}
            onOpenNewProduct={handleOpenNewProduct}
            onEditProduct={handleEditProduct}
            onCloseProductDrawer={handleCloseDrawer}
          />

          {/* Columna 2: Carrito Activo (~25%) */}
          <CartColumn
            cart={cart}
            cartTotal={cartTotal}
            cartDiscount={cartDiscount}
            selectedLineKey={selectedLineKey}
            productsMap={productsMap}
            onSelectLine={selectCartLine}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={removeFromCart}
            onClearCart={clearCart}
            onSetDiscount={setCartDiscount}
            onOpenCheckout={handleOpenCheckout}
            onQuickCash={handleQuickCash}
            onChangeModifiers={changeModifiers}
          />

          {/* Columna 3: Cola Lateral (~20%) */}
          <QueueColumn
            queue={queue}
            paymentHistory={paymentHistory}
            isExpanded={isQueueExpanded}
            onToggleExpanded={() =>
              setIsQueueExpanded((expanded) => !expanded)
            }
            onRecover={handleRecoverSale}
            onMarkPaid={markSalePaid}
            onMarkRejected={markSaleRejected}
            onRetry={retrySale}
            onCancel={cancelSale}
            onOpenSaleTicket={setSelectedTicketSaleId}
          />
        </main>
      )}

      {/* ── Modal de Cobro General (F9) ── */}
      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        cartTotal={cartTotal}
        cartDiscount={cartDiscount}
        itemCount={cart.reduce((sum, i) => sum + i.qty, 0)}
        requiresBuzzer={cartRequiresBuzzer}
        activeBuzzers={activeBuzzers}
        activeSales={queue}
        qrAccounts={qrAccounts}
        initialMethod={paymentModalInitialMethod}
        initialQrAccountId={paymentModalInitialQr}
        onSubmitSale={handleSubmitSale}
      />

      {/* ── Modal de Efectivo Rápido (F8) ── */}
      <QuickCashModal
        isOpen={isQuickCashModalOpen}
        onClose={() => setIsQuickCashModalOpen(false)}
        cartTotal={cartTotal}
        cartDiscount={cartDiscount}
        itemCount={cart.reduce((sum, i) => sum + i.qty, 0)}
        requiresBuzzer={cartRequiresBuzzer}
        activeBuzzers={activeBuzzers}
        activeSales={queue}
        onConfirmQuickCash={handleConfirmQuickCash}
      />

      <BuzzerPrintDrawer
        isOpen={isBuzzerPanelOpen}
        onClose={() => setIsBuzzerPanelOpen(false)}
        activeBuzzers={activeBuzzers}
        printJobs={printJobs}
        sales={[...completedSales, ...queue, ...paymentHistory]}
        onRelease={(number) => void releaseBuzzer(number)}
        onRetry={(jobId) => void retryPrintJob(jobId)}
      />

      <SaleTicketModal
        sale={selectedTicketSale}
        invoice={selectedTicketInvoice}
        onClose={() => setSelectedTicketSaleId(null)}
      />

    </div>
  );
}

export default App;
