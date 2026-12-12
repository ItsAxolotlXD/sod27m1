import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Search, LayoutGrid } from "@/sparkle/components/FluentRegularIcons";
import { useSettings, REIMAGINED_TOP_BAR_HEIGHT_PX } from "../hooks/useSettings";
import { getStartMenuApps, useUninstalledAppIds } from "../services/appInstallStore";
import { START_APP_ICONS } from "./StartAppIcons";
import { WindowsWidgetsBoard } from "./WindowsWidgetsBoard";
import type { Channel } from "../types";

interface ReimaginedLaunchpadProps {
  onClose: () => void;
  onLaunchRoute: (route: string) => void;
  bottomOffset: number;
  channels: Channel[];
  onSelectChannel: (channel: Channel) => void;
}

export function ReimaginedLaunchpad({
  onClose,
  onLaunchRoute,
  bottomOffset,
  channels,
  onSelectChannel,
}: ReimaginedLaunchpadProps) {
  const { settings } = useSettings();
  const [page, setPage] = useState<"apps" | "widgets">("apps");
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
        <div className="flex w-full shrink-0 flex-wrap items-center justify-center gap-3">
          <label className="flex h-10 w-full max-w-xs items-center gap-2 rounded-xl border border-white/25 bg-white/15 px-3 shadow-sm">
            <Search data-launchpad-search className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="sr-only">Search applications</span>
            <input
              ref={inputRef}
              data-launchpad-search
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage("apps");
              }}
              placeholder="Search applications"
              style={{ color: "white", backgroundColor: "transparent" }}
              className="w-full border-0 bg-transparent text-base text-white outline-none placeholder:text-white/70"
            />
          </label>
          <nav
            aria-label="Launchpad pages"
            className="flex items-center gap-1 rounded-xl bg-white/15 p-1"
          >
            {(["apps", "widgets"] as const).map((item) => (
              <button
                key={item}
                type="button"
                aria-current={page === item ? "page" : undefined}
                onClick={() => setPage(item)}
                className={`rounded-lg px-5 py-2 text-sm font-medium text-white ${page === item ? "bg-white/25" : "hover:bg-white/10"}`}
              >
                {item === "apps" ? "Apps" : "Widgets"}
              </button>
            ))}
          </nav>
        </div>
        <div className="w-full min-h-0 flex-1 overflow-y-auto pb-6">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={page}
              initial={
                settings.reduceAllMotion ? false : { opacity: 0, x: page === "widgets" ? 24 : -24 }
              }
              animate={{ opacity: 1, x: 0 }}
              exit={
                settings.reduceAllMotion
                  ? { opacity: 1 }
                  : { opacity: 0, x: page === "widgets" ? 24 : -24 }
              }
              transition={{ duration: settings.reduceAllMotion ? 0 : 0.18, ease: "easeOut" }}
            >
              {page === "widgets" ? (
                <WindowsWidgetsBoard
                  launchpad
                  isOpen
                  onClose={onClose}
                  onLaunchRoute={(route) => {
                    onLaunchRoute(route);
                    onClose();
                  }}
                  channels={channels}
                  onSelectChannel={(channel) => {
                    onSelectChannel(channel);
                    onClose();
                  }}
                />
              ) : apps.length ? (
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
                            <span className="app-icon-box h-full w-full">
                              <LayoutGrid className="h-12 w-12" />
                            </span>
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
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </motion.section>,
    document.body,
  );
}
