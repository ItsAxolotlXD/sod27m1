import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { Search, LayoutGrid } from "@/sparkle/components/FluentRegularIcons";
import { useSettings, REIMAGINED_TOP_BAR_HEIGHT_PX } from "../hooks/useSettings";
import { getStartMenuApps, useUninstalledAppIds } from "../services/appInstallStore";
import { START_APP_ICONS } from "./StartAppIcons";

interface ReimaginedLaunchpadProps {
  onClose: () => void;
  onLaunchRoute: (route: string) => void;
  bottomOffset: number;
}

export function ReimaginedLaunchpad({
  onClose,
  onLaunchRoute,
  bottomOffset,
}: ReimaginedLaunchpadProps) {
  const { settings } = useSettings();
  const uninstalledAppIds = useUninstalledAppIds();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const apps = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return getStartMenuApps(Boolean(settings.developerMode), uninstalledAppIds)
      .filter(
        (app) => !search || `${app.label} ${app.keywords}`.toLocaleLowerCase().includes(search),
      )
      .sort((a, b) => a.label.localeCompare(b.label, "en", { sensitivity: "base" }));
  }, [query, settings.developerMode, uninstalledAppIds]);

  useEffect(() => {
    inputRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest("[data-launchpad]") && !target.closest("#btn-taskbar-launchpad"))
        onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [onClose]);

  return createPortal(
    <motion.section
      data-launchpad
      role="dialog"
      aria-label="Launchpad"
      initial={settings.reduceAllMotion ? false : { opacity: 0, scale: 1.025 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: settings.reduceAllMotion ? 0 : 0.2 }}
      className="fixed inset-x-0 z-[8998] flex flex-col items-center overflow-hidden bg-slate-950/55 text-white backdrop-blur-2xl"
      style={{
        top: REIMAGINED_TOP_BAR_HEIGHT_PX,
        bottom: 0,
        paddingBottom: bottomOffset,
        color: "white",
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex w-full max-w-6xl min-h-0 flex-1 flex-col items-center gap-7 px-6 pt-8 sm:px-10">
        <label className="flex h-10 w-full max-w-xs shrink-0 items-center gap-2 rounded-xl border border-white/25 bg-white/15 px-3 shadow-sm">
          <Search data-launchpad-search className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="sr-only">Search applications</span>
          <input
            ref={inputRef}
            data-launchpad-search
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search applications"
            style={{ color: "white", backgroundColor: "transparent" }}
            className="w-full border-0 bg-transparent text-base text-white outline-none placeholder:text-white/70"
          />
        </label>
        <div className="w-full min-h-0 flex-1 overflow-y-auto pb-6">
          {apps.length ? (
            <div className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
              {apps.map((app) => {
                const renderIcon = START_APP_ICONS[app.id];
                return (
                  <button
                    key={app.id}
                    type="button"
                    style={{ color: "white" }}
                    onClick={() => {
                      if (app.externalUrl)
                        window.open(app.externalUrl, "_blank", "noopener,noreferrer");
                      else if (app.route) onLaunchRoute(app.route);
                      onClose();
                    }}
                    className="group flex min-w-0 flex-col items-center gap-2 rounded-xl border-0 bg-transparent p-2 text-center text-white transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-16 w-16 items-center justify-center transition-transform group-hover:scale-105 sm:h-20 sm:w-20"
                    >
                      {renderIcon ? (
                        renderIcon("h-full w-full object-contain")
                      ) : (
                        <LayoutGrid className="h-12 w-12" />
                      )}
                    </span>
                    <span
                      data-launchpad-label
                      className="w-full truncate text-sm font-medium drop-shadow-md"
                    >
                      {app.label}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="py-12 text-center text-sm text-white/80">No applications found.</p>
          )}
        </div>
      </div>
    </motion.section>,
    document.body,
  );
}
