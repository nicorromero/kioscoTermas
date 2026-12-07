import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  Search,
  Star,
  UtensilsCrossed,
  Plus,
  Pencil,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { Product, ProductCategory, SelectedModifier } from "../types/pos";
import { formatCurrency } from "../utils/format";
import { ModifierBar } from "./ModifierBar";
import { ProductDrawer } from "./ProductDrawer";

interface CatalogColumnProps {
  products: Product[];
  searchInputRef: RefObject<HTMLInputElement | null>;
  onAddToCart: (product: Product, modifiers?: SelectedModifier[]) => void;
  onToggleFavorite: (productId: string) => void;
  configuringProduct: Product | null;
  setConfiguringProduct: (p: Product | null) => void;
  onOpenNewProduct?: () => void;
  onEditProduct?: (product: Product) => void;
  isProductDrawerOpen?: boolean;
  isModalOpen?: boolean;
  drawerTargetProduct?: Product | null;
  onCloseProductDrawer?: () => void;
}

type CategoryFilter = ProductCategory | "TODOS" | "FAVORITOS";

const CATEGORIES: CategoryFilter[] = [
  "TODOS",
  "FAVORITOS",
  "Sandwiches",
  "Licuados",
  "Bebidas",
  "Combos",
  "Varios",
];

export const CatalogColumn: React.FC<CatalogColumnProps> = ({
  products,
  searchInputRef,
  onAddToCart,
  onToggleFavorite,
  configuringProduct,
  setConfiguringProduct,
  onOpenNewProduct,
  onEditProduct,
  isProductDrawerOpen = false,
  isModalOpen = false,
  drawerTargetProduct = null,
  onCloseProductDrawer = () => {},
}) => {
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>("TODOS");
  const [focusedCategory, setFocusedCategory] =
    useState<CategoryFilter>("TODOS");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedModifiers, setSelectedModifiers] = useState<SelectedModifier[]>([]);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const categoryListRef = useRef<HTMLDivElement>(null);
  const categoryTabRefs = useRef<Partial<Record<CategoryFilter, HTMLButtonElement | null>>>({});
  const productButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const updateCategoryScrollState = useCallback(() => {
    const el = categoryListRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateCategoryScrollState();
    const el = categoryListRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateCategoryScrollState);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateCategoryScrollState, products.length]);

  useEffect(() => {
    categoryTabRefs.current[focusedCategory]?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "nearest",
    });
  }, [focusedCategory]);

  const scrollCategoriesBy = (direction: -1 | 1) => {
    categoryListRef.current?.scrollBy({
      left: direction * 180,
      behavior: "smooth",
    });
  };

  const selectCategory = useCallback((cat: CategoryFilter) => {
    setSelectedCategory(cat);
    setFocusedCategory(cat);
  }, []);

  const moveFocusedCategory = useCallback(
    (delta: -1 | 1, focusTab: boolean) => {
      const currentIndex = CATEGORIES.indexOf(focusedCategory);
      const nextIndex = Math.max(
        0,
        Math.min(CATEGORIES.length - 1, currentIndex + delta),
      );
      const nextCategory = CATEGORIES[nextIndex];
      setFocusedCategory(nextCategory);
      if (focusTab) {
        categoryTabRefs.current[nextCategory]?.focus();
      }
    },
    [focusedCategory],
  );

  const openConfigurator = (product: Product) => {
    const exclusiveGroups = new Set(
      product.modifiers
        ?.filter((modifier) => modifier.exclusive && modifier.group)
        .map((modifier) => modifier.group),
    );
    const defaults = [...exclusiveGroups].flatMap((group) => {
      const firstInGroup = product.modifiers?.find(
        (modifier) => modifier.group === group,
      );
      return firstInGroup
        ? [
            {
              modifierId: firstInGroup.id,
              name: firstInGroup.name,
              priceDelta: firstInGroup.priceDelta,
            },
          ]
        : [];
    });

    setSelectedModifiers(defaults);
    setConfiguringProduct(product);
  };

  const closeConfigurator = () => {
    setConfiguringProduct(null);
    setSelectedModifiers([]);
  };

  // Filtrado reactivo optimizado
  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return products.filter((p) => {
      // Filtro de categoría
      if (selectedCategory === "FAVORITOS" && !p.isFavorite) return false;
      if (
        selectedCategory !== "TODOS" &&
        selectedCategory !== "FAVORITOS" &&
        p.category !== selectedCategory
      ) {
        return false;
      }

      // Filtro de texto / código de barras
      if (!query) return true;

      const nameMatch = p.name.toLowerCase().includes(query);
      const shortNameMatch = p.shortName?.toLowerCase().includes(query);
      const barcodeMatch = p.barcode?.toLowerCase().includes(query);
      const idMatch = p.id.toLowerCase().includes(query);

      return nameMatch || shortNameMatch || barcodeMatch || idMatch;
    });
  }, [products, selectedCategory, searchQuery]);

  productButtonRefs.current.length = filteredProducts.length;

  // Manejo de Enter en el buscador (escaneo de código de barras o búsqueda rápida)
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && !isModalOpen && filteredProducts.length > 0) {
      e.preventDefault();
      productButtonRefs.current[0]?.focus();
      return;
    }

    if (
      e.key === "Enter" &&
      !isModalOpen &&
      searchQuery.trim().length > 0 &&
      filteredProducts.length > 0
    ) {
      e.preventDefault();
      e.stopPropagation();
      // Si hay coincidencia exacta de código de barras o es el primer resultado
      const target =
        filteredProducts.find((p) => p.barcode === searchQuery.trim()) ||
        filteredProducts[0];

      if (target.modifiers && target.modifiers.length > 0) {
        openConfigurator(target);
      } else {
        onAddToCart(target, []);
        closeConfigurator();
      }
      setSearchQuery("");
    }
  };

  const handleProductClick = (product: Product) => {
    if (!product.modifiers?.length) {
      onAddToCart(product, []);
      closeConfigurator();
      return;
    }

    if (configuringProduct?.id === product.id) {
      return;
    }

    openConfigurator(product);
  };

  const handleCatalogKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (
      isModalOpen ||
      isProductDrawerOpen ||
      configuringProduct !== null ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    ) {
      return;
    }

    const target = e.target instanceof HTMLElement ? e.target : null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable)
    ) {
      return;
    }

    const isCategoryTab = target?.getAttribute("role") === "tab";

    if (e.key === "ArrowLeft") {
      e.preventDefault();
      moveFocusedCategory(-1, isCategoryTab);
      return;
    }

    if (e.key === "ArrowRight") {
      e.preventDefault();
      moveFocusedCategory(1, isCategoryTab);
      return;
    }

    if (e.key === "Enter" && focusedCategory !== selectedCategory) {
      e.preventDefault();
      selectCategory(focusedCategory);
    }
  };

  const handleCategoryTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Home") {
      e.preventDefault();
      const first = CATEGORIES[0];
      setFocusedCategory(first);
      categoryTabRefs.current[first]?.focus();
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      const last = CATEGORIES[CATEGORIES.length - 1];
      setFocusedCategory(last);
      categoryTabRefs.current[last]?.focus();
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      selectCategory(focusedCategory);
      return;
    }
    if (e.key === "ArrowDown" && filteredProducts.length > 0) {
      e.preventDefault();
      productButtonRefs.current[0]?.focus();
    }
  };

  const handleCategoryWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = categoryListRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    }
  };

  const handleProductKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = productButtonRefs.current[
        Math.min(filteredProducts.length - 1, index + 1)
      ];
      next?.focus();
      next?.scrollIntoView({ block: "nearest" });
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (index === 0) {
        categoryTabRefs.current[selectedCategory]?.focus();
        return;
      }
      const prev = productButtonRefs.current[index - 1];
      prev?.focus();
      prev?.scrollIntoView({ block: "nearest" });
    }
  };

  return (
    <section
      onKeyDown={handleCatalogKeyDown}
      className="flex-1 flex flex-col h-full bg-slate-950 border-r border-slate-800 overflow-hidden relative"
    >
      {/* ── Barra Superior: Buscador Híbrido ── */}
      <div className="p-3 bg-slate-900/60 border-b border-slate-800/80 flex items-center gap-2 shrink-0">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Buscar por nombre, código de barras (F2)..."
            className="w-full pl-9 pr-14 py-2 bg-slate-900 border border-slate-700/80 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all font-sans"
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded border border-slate-700 font-mono">
              F2
            </span>
          </div>
        </div>

        {searchQuery && (
          <button
            onClick={() => setSearchQuery("")}
            className="text-xs text-slate-400 hover:text-white px-2 py-1.5 rounded bg-slate-800 border border-slate-700"
          >
            Limpiar
          </button>
        )}
      </div>

      {/* ── Categorías (Tabs / Pills deslizables) ── */}
      <div className="px-3 py-2 bg-slate-900/30 border-b border-slate-800/80 flex items-center gap-1.5 shrink-0">
        {onOpenNewProduct && (
          <button
            type="button"
            onClick={onOpenNewProduct}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shrink-0 shadow-sm shadow-emerald-950/60 transition-all cursor-pointer border border-emerald-500/50"
            title="Crear un nuevo producto en mostrador"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span> Nuevo Ítem</span>
          </button>
        )}

        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollCategoriesBy(-1)}
            className="shrink-0 p-1 rounded-md bg-slate-900 border border-slate-700/80 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            title="Desplazar categorías a la izquierda"
            aria-label="Desplazar categorías a la izquierda"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}

        <div
          ref={categoryListRef}
          role="tablist"
          aria-label="Categorías de productos"
          onScroll={updateCategoryScrollState}
          onWheel={handleCategoryWheel}
          className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto scroll-smooth scrollbar-none py-0.5"
        >
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat;
            const isFocused = focusedCategory === cat;
            const isPreviewed = isFocused && !isSelected;
            const count =
              cat === "TODOS"
                ? products.length
                : cat === "FAVORITOS"
                ? products.filter((p) => p.isFavorite).length
                : products.filter((p) => p.category === cat).length;

            return (
              <button
                key={cat}
                ref={(el) => {
                  categoryTabRefs.current[cat] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isFocused ? 0 : -1}
                onClick={() => selectCategory(cat)}
                onFocus={() => setFocusedCategory(cat)}
                onKeyDown={handleCategoryTabKeyDown}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-all focus-visible:outline-none ${
                  isSelected
                    ? "bg-emerald-500 text-slate-950 font-bold shadow-md shadow-emerald-950"
                    : isPreviewed
                      ? "bg-slate-800 text-white border border-amber-400 ring-2 ring-amber-400/70 shadow-sm"
                      : "bg-slate-900/90 text-slate-300 border border-slate-800 hover:border-slate-700 hover:bg-slate-850"
                } ${isFocused && isSelected ? "ring-2 ring-emerald-300/70" : ""}`}
              >
                {cat === "FAVORITOS" && <Star className="w-3.5 h-3.5 fill-current text-amber-300" />}
                <span>{cat === "TODOS" ? "Todos" : cat === "FAVORITOS" ? "Favoritos" : cat}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    isSelected ? "bg-emerald-950/30 text-slate-950" : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollCategoriesBy(1)}
            className="shrink-0 p-1 rounded-md bg-slate-900 border border-slate-700/80 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            title="Desplazar categorías a la derecha"
            aria-label="Desplazar categorías a la derecha"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* ── Lista compacta de Productos ── */}
      <div className="flex-1 overflow-y-auto p-3">
        {filteredProducts.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-500 gap-2">
            <UtensilsCrossed className="w-8 h-8 opacity-40" />
            <p className="text-sm">No se encontraron productos en esta categoría o búsqueda.</p>
          </div>
        ) : (
          <div className="pos-catalog-list rounded-xl border overflow-hidden shadow-sm">
            {filteredProducts.map((product, index) => {
              const hasMods = Boolean(product.modifiers?.length);
              const isBeingConfigured = configuringProduct?.id === product.id;

              return (
                <div
                  key={product.id}
                  className={`pos-catalog-row border-l-4 select-none transition-colors ${
                    isBeingConfigured
                      ? "pos-catalog-row-active ring-1 ring-inset ring-emerald-500/40"
                      : index % 2 === 1
                        ? "pos-catalog-row-alt"
                        : ""
                  }`}
                  style={{ borderLeftColor: product.colorTag || "#10B981" }}
                >
                  <div
                    className="group flex min-h-13 w-full items-stretch cursor-pointer"
                    onClick={(event) => {
                      const target = event.target as HTMLElement | null;
                      if (target?.closest("button")) return;
                      handleProductClick(product);
                    }}
                  >
                    <button
                      ref={(el) => {
                        productButtonRefs.current[index] = el;
                      }}
                      type="button"
                      onClick={() => handleProductClick(product)}
                      onKeyDown={(e) => handleProductKeyDown(e, index)}
                      aria-label={
                        isBeingConfigured
                          ? `Agregar ${product.name} al carrito con los extras seleccionados`
                          : hasMods
                            ? `Seleccionar extras para ${product.name}`
                            : `Agregar ${product.name}, ${formatCurrency(product.basePrice)}`
                      }
                      aria-expanded={isBeingConfigured}
                      className="flex min-w-0 flex-1 items-center justify-between gap-3 px-3 py-2.5 text-left cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-emerald-500"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-white">
                            {product.name}
                          </span>
                          {hasMods && (
                            <span className="shrink-0 rounded border border-emerald-700/60 bg-emerald-950/60 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300">
                              Extras
                            </span>
                          )}
                          {product.isCombo && (
                            <span className="shrink-0 rounded border border-purple-700/60 bg-purple-950 px-1.5 py-0.5 text-[9px] font-bold text-purple-300">
                              COMBO
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block truncate text-[10px] leading-3 text-slate-400">
                          {isBeingConfigured
                            ? "Elegí los extras y tocá de nuevo para agregar"
                            : product.shortName && product.shortName !== product.name
                              ? product.shortName
                              : product.category}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-md border border-emerald-700/50 bg-emerald-950/50 px-2 py-0.5 font-mono text-xs font-bold text-emerald-300">
                        {formatCurrency(product.basePrice)}
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center gap-1 pr-2">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onToggleFavorite(product.id);
                        }}
                        className="rounded p-1 text-slate-500 hover:text-amber-400"
                        title={product.isFavorite ? "Quitar de favoritos" : "Marcar como favorito"}
                        aria-label={product.isFavorite ? "Quitar de favoritos" : "Marcar como favorito"}
                      >
                        <Star className={`h-3.5 w-3.5 ${product.isFavorite ? "fill-amber-400 text-amber-400" : ""}`} />
                      </button>
                      {onEditProduct && (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onEditProduct(product);
                          }}
                          className="rounded p-1 text-slate-500 hover:text-emerald-400"
                          title="Editar producto"
                          aria-label={`Editar ${product.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {isBeingConfigured && (
                    <ModifierBar
                      product={product}
                      mode="catalog"
                      initialModifiers={selectedModifiers}
                      onAddToCart={onAddToCart}
                      onClose={closeConfigurator}
                      onChangeModifiers={setSelectedModifiers}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Drawer Lateral Express: Alta, Edición y Duplicación ── */}
      <ProductDrawer
        isOpen={isProductDrawerOpen}
        product={drawerTargetProduct}
        onClose={onCloseProductDrawer}
        onRequestEditProduct={onEditProduct}
      />
    </section>
  );
};
