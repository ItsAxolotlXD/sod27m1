import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Award,
  Calendar,
  Check,
  Clock,
  CloudSun,
  Gamepad2,
  Images,
  LayoutGrid,
  Lightbulb,
  Menu,
  Pin,
  PinOff,
  Search,
  Smartphone,
  Sparkles,
  Timer,
  Tv,
  X,
} from "@/sparkle/components/FluentRegularIcons";
import { useSettings } from "../hooks/useSettings";
import {
  getWindowMainContentSurfaceStyle,
  getWindowOverlaySidebarSurfaceStyle,
  getWindowSidebarSurfaceStyle,
} from "../components/WindowAppSidebar";
import {
  CITY_WEATHER_DATA,
  DEFAULT_WIDGETS_PREFS,
  WIDGET_CATALOG,
  WIDGET_SIZE_OPTIONS,
  WidgetPreviewCard,
  getWidgetSize,
  loadWidgetsPrefs,
  saveWidgetsPrefs,
  type WidgetCatalogEntry,
  type WidgetId,
  type WidgetSize,
  type WidgetsPreferences,
} from "../components/WindowsWidgetsBoard";

interface AddWidgetsProps {
  navigate: (path: string, state?: unknown) => void;
}

type CatalogFilter = "all" | "pinned";

function renderWidgetGlyph(id: WidgetId, className = "w-4 h-4"): React.ReactNode {
  switch (id) {
    case "clock":
      return <Clock className={className} />;
    case "weather":
      return <CloudSun className={className} />;
    case "photos":
      return <Images className={className} />;
    case "tips":
      return <Lightbulb className={className} />;
    case "games":
      return <Gamepad2 className={className} />;
    case "countdown":
      return <Calendar className={className} />;
    case "daily-discovery":
      return <Sparkles className={className} />;
    case "daily-wonder":
      return <Tv className={className} />;
    case "events":
      return <Calendar className={className} />;
    case "focus-session":
      return <Timer className={className} />;
    case "phone-link":
      return <Smartphone className={className} />;
    case "sports":
      return <Award className={className} />;
    case "timer":
      return <Timer className={className} />;
    case "todays-moment":
      return <Sparkles className={className} />;
    case "watchlist":
    case "markets":
      return <Activity className={className} />;
    default:
      return <LayoutGrid className={className} />;
  }
}

export const AddWidgets: React.FC<AddWidgetsProps> = () => {
  const { settings } = useSettings();
  const isLightMode = settings.theme === "light";

  const [prefs, setPrefs] = useState<WidgetsPreferences>(() => loadWidgetsPrefs());
  const [selectedId, setSelectedId] = useState<WidgetId>(
    () => WIDGET_CATALOG.find((w) => w.id === "clock")?.id ?? WIDGET_CATALOG[0].id,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<CatalogFilter>("all");
  const [isMobileRailOpen, setIsMobileRailOpen] = useState(false);

  useEffect(() => {
    const sync = () => setPrefs(loadWidgetsPrefs());
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === "sparkle_widgets_board_v1") {
        sync();
      }
    };
    window.addEventListener("sparkle:widgets-prefs-changed", sync);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("sparkle:widgets-prefs-changed", sync);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const updatePrefs = useCallback((updater: (prev: WidgetsPreferences) => WidgetsPreferences) => {
    setPrefs((prev) => {
      const next = updater(prev);
      saveWidgetsPrefs(next);
      return next;
    });
  }, []);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return WIDGET_CATALOG.filter((item) => {
      if (filterMode === "pinned" && !prefs.enabledWidgets.includes(item.id)) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, filterMode, prefs.enabledWidgets]);

  const selectedEntry: WidgetCatalogEntry = useMemo(() => {
    return (
      WIDGET_CATALOG.find((item) => item.id === selectedId) ??
      filteredCatalog[0] ??
      WIDGET_CATALOG[0]
    );
  }, [selectedId, filteredCatalog]);

  const selectedSize = getWidgetSize(prefs, selectedEntry.id);
  const isSelectedPinned = prefs.enabledWidgets.includes(selectedEntry.id);

  const handleTogglePin = (widgetId: WidgetId) => {
    updatePrefs((prev) => {
      const exists = prev.enabledWidgets.includes(widgetId);
      const nextEnabled = exists
        ? prev.enabledWidgets.filter((id) => id !== widgetId)
        : [...prev.enabledWidgets, widgetId];
      return {
        ...prev,
        enabledWidgets: nextEnabled,
      };
    });
  };

  const handleSelectSize = (widgetId: WidgetId, size: WidgetSize) => {
    updatePrefs((prev) => ({
      ...prev,
      widgetSizes: {
        ...(prev.widgetSizes || {}),
        [widgetId]: size,
      },
    }));
  };

  const handleResetDefaultLayout = () => {
    updatePrefs(() => ({
      ...DEFAULT_WIDGETS_PREFS,
      enabledWidgets: [...DEFAULT_WIDGETS_PREFS.enabledWidgets],
      widgetSizes: { ...DEFAULT_WIDGETS_PREFS.widgetSizes },
      notificationsEnabled: { ...DEFAULT_WIDGETS_PREFS.notificationsEnabled },
    }));
  };

  const sidebarSurfaceStyle = getWindowSidebarSurfaceStyle(settings.theme);
  const overlaySidebarStyle = getWindowOverlaySidebarSurfaceStyle(settings.theme);
  const contentSurfaceStyle = getWindowMainContentSurfaceStyle(settings.theme);

  const previewFrameClass =
    selectedSize === "small"
      ? "w-[228px] h-[206px]"
      : selectedSize === "wide"
        ? "w-full max-w-[468px] h-[206px]"
        : "w-full max-w-[468px] h-[424px]";

  const sizeSummaryText =
    selectedSize === "small"
      ? "Occupies half a row (2x2) — pairs two widgets side by side."
      : selectedSize === "wide"
        ? "Spans one full row (2x4) — ideal for weather, timelines, and feeds."
        : "Spans a tall square (4x4) — showcases photos, calendars, and rich previews.";

  const renderRailContent = (onPicked?: () => void) => (
    <div className="flex flex-col h-full min-h-0 px-2.5 pt-2.5 pb-3 gap-2.5">
      <div className="px-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <LayoutGrid className="w-4 h-4 text-[#0078d4] dark:text-[#4cc2ff] shrink-0" />
          <span className="text-[13px] font-semibold text-[#111827] dark:text-white truncate">
            Widgets
          </span>
        </div>
        <span className="text-[11px] font-medium tabular-nums text-black/55 dark:text-white/55">
          {prefs.enabledWidgets.length} pinned
        </span>
      </div>

      {/* WinUI 3 AutoSuggest search box */}
      <div className="app-search-box relative flex items-center gap-2 px-2.5 h-[34px] rounded-[6px] shrink-0">
        <Search className="w-3.5 h-3.5 text-black/60 dark:text-white/65 shrink-0 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search widgets"
          aria-label="Search widgets"
          className="flex-1 min-w-0 !bg-transparent text-[12.5px] text-[#111827] dark:text-white placeholder:text-black/45 dark:placeholder:text-white/45 !outline-none !border-none !shadow-none"
        />
        {searchQuery && (
          <button
            type="button"
            aria-label="Clear widget search"
            onClick={() => setSearchQuery("")}
            className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 text-black/60 dark:text-white/60 cursor-pointer border-none bg-transparent"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Filter segmented toggle */}
      <div
        role="tablist"
        aria-label="Filter widgets"
        className="grid grid-cols-2 gap-1 p-1 rounded-[7px] bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] shrink-0"
      >
        <button
          type="button"
          role="tab"
          aria-selected={filterMode === "all"}
          onClick={() => setFilterMode("all")}
          className={`h-[27px] rounded-[5px] text-[12px] font-medium transition-colors cursor-pointer ${
            filterMode === "all"
              ? "bg-white dark:bg-white/[0.12] text-[#111827] dark:text-white shadow-xs"
              : "text-black/65 dark:text-white/65 hover:text-[#111827] dark:hover:text-white"
          }`}
        >
          All ({WIDGET_CATALOG.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filterMode === "pinned"}
          onClick={() => setFilterMode("pinned")}
          className={`h-[27px] rounded-[5px] text-[12px] font-medium transition-colors cursor-pointer ${
            filterMode === "pinned"
              ? "bg-white dark:bg-white/[0.12] text-[#111827] dark:text-white shadow-xs"
              : "text-black/65 dark:text-white/65 hover:text-[#111827] dark:hover:text-white"
          }`}
        >
          Pinned ({prefs.enabledWidgets.length})
        </button>
      </div>

      {/* NavigationView catalog items */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-0.5">
        {filteredCatalog.length === 0 ? (
          <div className="px-3 py-6 text-center text-[12px] text-black/55 dark:text-white/55">
            No widgets match your filter.
          </div>
        ) : (
          filteredCatalog.map((item) => {
            const isSelected = item.id === selectedEntry.id;
            const isPinned = prefs.enabledWidgets.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                data-widget-catalog-item={item.id}
                aria-current={isSelected ? "true" : undefined}
                onClick={() => {
                  setSelectedId(item.id);
                  onPicked?.();
                }}
                className={`relative w-full h-9 px-3 rounded-[6px] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-black/[0.06] dark:bg-white/[0.08] font-medium text-[#111827] dark:text-white"
                    : "bg-transparent hover:bg-black/[0.04] dark:hover:bg-white/[0.05] text-[#111827]/85 dark:text-white/85"
                }`}
              >
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-[#0078d4] dark:bg-[#4cc2ff]"
                  />
                )}
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-6 h-6 rounded-[6px] flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${item.accentColor}1c`,
                      color: item.accentColor,
                    }}
                  >
                    {renderWidgetGlyph(item.id, "w-3.5 h-3.5")}
                  </span>
                  <span className="text-[12.5px] truncate">{item.title}</span>
                </span>
                {isPinned && (
                  <Check
                    aria-label="Pinned"
                    className="w-3.5 h-3.5 text-[#0078d4] dark:text-[#4cc2ff] shrink-0"
                  />
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Footer reset action */}
      <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.08] shrink-0">
        <button
          type="button"
          onClick={handleResetDefaultLayout}
          className="w-full h-8 px-3 rounded-[6px] border border-black/[0.08] dark:border-white/[0.1] bg-black/[0.025] dark:bg-white/[0.04] hover:bg-black/[0.055] dark:hover:bg-white/[0.08] text-[12px] font-medium text-[#111827] dark:text-white transition-colors cursor-pointer"
        >
          Reset default layout
        </button>
      </div>
    </div>
  );

  return (
    <div className="w-full h-full flex overflow-hidden text-[#111827] dark:text-white select-none relative">
      {/* Desktop WinUI 3 NavigationView rail */}
      <aside
        aria-label="Widgets catalog"
        style={sidebarSurfaceStyle}
        className="hidden md:flex flex-col w-[264px] h-full shrink-0 border-r border-black/[0.06] dark:border-white/[0.07]"
      >
        {renderRailContent()}
      </aside>

      {/* Mobile / narrow drawer */}
      {isMobileRailOpen && (
        <div className="md:hidden absolute inset-0 z-40 flex">
          <div
            onClick={() => setIsMobileRailOpen(false)}
            className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
          />
          <aside
            aria-label="Widgets catalog drawer"
            style={overlaySidebarStyle}
            className="relative z-10 w-[264px] max-w-[85%] h-full border-r border-black/10 dark:border-white/12 shadow-2xl"
          >
            {renderRailContent(() => setIsMobileRailOpen(false))}
          </aside>
        </div>
      )}

      {/* Main WinUI 3 Workspace */}
      <div
        style={contentSurfaceStyle}
        className="flex-1 min-w-0 h-full overflow-y-auto px-5 py-5 sm:px-7 sm:py-6"
      >
        <div className="max-w-[760px] mx-auto space-y-5">
          {/* Header Row */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <button
                type="button"
                aria-label="Open widgets list"
                onClick={() => setIsMobileRailOpen(true)}
                className="md:hidden mt-0.5 w-8 h-8 rounded-[6px] border border-black/10 dark:border-white/12 bg-black/[0.03] dark:bg-white/[0.05] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-[22px] font-semibold tracking-tight leading-tight text-[#111827] dark:text-white">
                    {selectedEntry.title}
                  </h1>
                </div>
                <p className="mt-1 text-[13px] text-black/65 dark:text-white/65">
                  {selectedEntry.description}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-action="toggle-pin-widget"
                onClick={() => handleTogglePin(selectedEntry.id)}
                className={`h-9 px-4 rounded-[6px] text-[13px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  isSelectedPinned
                    ? "border border-black/12 dark:border-white/15 bg-white/75 dark:bg-white/[0.08] hover:bg-white dark:hover:bg-white/[0.14] text-[#111827] dark:text-white"
                    : "bg-[#0078d4] dark:bg-[#4cc2ff] hover:bg-[#106ebe] dark:hover:bg-[#60ccff] text-white dark:text-[#0b0d12] shadow-sm"
                }`}
              >
                {isSelectedPinned ? (
                  <>
                    <PinOff className="w-4 h-4" />
                    <span>Unpin</span>
                  </>
                ) : (
                  <>
                    <Pin className="w-4 h-4" />
                    <span>Pin widget</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* WinUI 3 Size Segmented Picker */}
          <div className="p-3.5 rounded-[10px] border border-black/[0.06] dark:border-white/[0.08] bg-white/65 dark:bg-white/[0.04] flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-semibold">Widget size</div>
              <div className="text-[12px] text-black/60 dark:text-white/60 mt-0.5">
                {sizeSummaryText}
              </div>
            </div>
            <div
              role="radiogroup"
              aria-label="Widget size"
              className="inline-flex items-center p-1 rounded-[7px] bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] gap-1"
            >
              {WIDGET_SIZE_OPTIONS.map((opt) => {
                const active = selectedSize === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-size-option={opt.id}
                    onClick={() => handleSelectSize(selectedEntry.id, opt.id)}
                    className={`h-7 px-3 rounded-[5px] text-[12px] font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-white dark:bg-[#0078d4] text-[#111827] dark:text-white shadow-xs"
                        : "text-black/65 dark:text-white/65 hover:text-[#111827] dark:hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Widget Preview Stage */}
          <div
            className="rounded-[12px] border border-black/[0.07] dark:border-white/[0.09] p-6 sm:p-8 flex items-center justify-center min-h-[260px]"
            style={{
              background: isLightMode
                ? "radial-gradient(circle at 20% 20%, rgba(0, 120, 212, 0.12), rgba(243, 246, 250, 0.88) 65%)"
                : "radial-gradient(circle at 20% 20%, rgba(76, 194, 255, 0.12), rgba(20, 23, 29, 0.85) 68%)",
            }}
          >
            <div
              data-preview-widget={selectedEntry.id}
              data-preview-size={selectedSize}
              className={`${previewFrameClass} transition-all duration-200`}
            >
              <WidgetPreviewCard widgetId={selectedEntry.id} size={selectedSize} prefs={prefs} />
            </div>
          </div>

          {/* Contextual WinUI 3 Settings Card for Clock / Weather */}
          {selectedEntry.id === "clock" && (
            <div className="p-3.5 rounded-[10px] border border-black/[0.06] dark:border-white/[0.08] bg-white/65 dark:bg-white/[0.04] flex items-center justify-between gap-3">
              <div>
                <div className="text-[13px] font-semibold">Clock face style</div>
                <div className="text-[12px] text-black/60 dark:text-white/60">
                  Switch between Analog dial and Digital readout on the widgets pane.
                </div>
              </div>
              <div className="inline-flex items-center p-1 rounded-[7px] bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] gap-1">
                {(["analog", "digital"] as const).map((mode) => {
                  const active = (prefs.clockMode || "analog") === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        updatePrefs((prev) => ({
                          ...prev,
                          clockMode: mode,
                        }))
                      }
                      className={`h-7 px-3 rounded-[5px] text-[12px] font-medium capitalize transition-colors cursor-pointer ${
                        active
                          ? "bg-white dark:bg-[#0078d4] text-[#111827] dark:text-white shadow-xs"
                          : "text-black/65 dark:text-white/65 hover:text-[#111827] dark:hover:text-white"
                      }`}
                    >
                      {mode}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {selectedEntry.id === "weather" && (
            <div className="p-3.5 rounded-[10px] border border-black/[0.06] dark:border-white/[0.08] bg-white/65 dark:bg-white/[0.04] flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[13px] font-semibold">Weather location</div>
                <div className="text-[12px] text-black/60 dark:text-white/60">
                  Choose the default city displayed inside your Weather widget.
                </div>
              </div>
              <select
                aria-label="Select weather city"
                value={prefs.selectedCityId}
                onChange={(e) =>
                  updatePrefs((prev) => ({
                    ...prev,
                    selectedCityId: e.target.value,
                  }))
                }
                className="h-8 px-2.5 rounded-[6px] border border-black/12 dark:border-white/14 bg-white dark:bg-[#232731] text-[12.5px] font-medium text-[#111827] dark:text-white outline-none cursor-pointer"
              >
                {CITY_WEATHER_DATA.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
