import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotesProvider } from "../context/NotesContext";
import { REIMAGINED_TOP_BAR_HEIGHT_PX, updateGlobalSetting } from "../hooks/useSettings";
import { loadOdionSettings, saveOdionSettings } from "../services/odionStorage";
import { EvaluationWatermark } from "./EvaluationWatermark";
import { WindowsTaskbar } from "./WindowsTaskbar";

const noop = () => {};

function renderTaskbar(onLaunchRoute = vi.fn(), onLaunchNewWindow = vi.fn()) {
  return render(
    <NotesProvider>
      <WindowsTaskbar
        tabs={[]}
        activeTabId=""
        windowStates={{}}
        isStartMenuOpen={false}
        onToggleStartMenu={noop}
        onCloseStartMenu={noop}
        isDirectCommandOpen={false}
        onToggleDirectCommand={noop}
        onCloseDirectCommand={noop}
        onTaskbarWindowClick={noop}
        onLaunchRoute={onLaunchRoute}
        onLaunchNewWindow={onLaunchNewWindow}
        onCreateNewWindow={noop}
        onCloseWindow={noop}
        onMinimizeWindow={noop}
        onToggleMaximizeWindow={noop}
        onDuplicateWindow={noop}
        onShowDesktop={noop}
        channels={[]}
        onSelectChannel={noop}
      />
    </NotesProvider>,
  );
}

describe("WindowsTaskbar Control Center Screensight & Tray Pinning", () => {
  beforeEach(() => {
    localStorage.clear();
    updateGlobalSetting("mobileMode", false);
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({}),
      }),
    );
  });

  it("includes Screensight in Control Center and launches /screensight when clicked", async () => {
    const onLaunchRoute = vi.fn();
    renderTaskbar(onLaunchRoute);

    const quickBtn = document.getElementById("btn-taskbar-quick-settings");
    expect(quickBtn).not.toBeNull();
    fireEvent.click(quickBtn!);

    const screensightTile = await screen.findByRole("button", { name: "Screensight" });
    expect(screensightTile).toBeInTheDocument();

    fireEvent.click(screensightTile);
    expect(onLaunchRoute).toHaveBeenCalledWith("/screensight");
  });

  it("supports right-clicking a Control Center tile to pin/unpin it to the taskbar tray", async () => {
    const onLaunchRoute = vi.fn();
    renderTaskbar(onLaunchRoute);

    fireEvent.click(document.getElementById("btn-taskbar-quick-settings")!);
    const screensightTile = await screen.findByRole("button", { name: "Screensight" });

    // Right-click tile to open pin-to-tray menu
    fireEvent.contextMenu(screensightTile, { clientX: 200, clientY: 300 });
    const pinMenuItem = await screen.findByRole("menuitem", { name: "Pin to Dockbar tray" });
    fireEvent.click(pinMenuItem);

    const pinnedTrayBtn = document.querySelector<HTMLButtonElement>(
      '[data-pinned-tray-control="screensight"]',
    );
    expect(pinnedTrayBtn).not.toBeNull();

    // Clicking the pinned tray icon launches Screensight
    fireEvent.click(pinnedTrayBtn!);
    expect(onLaunchRoute).toHaveBeenCalledWith("/screensight");

    // Right-clicking the pinned tray icon allows unpinning
    fireEvent.contextMenu(pinnedTrayBtn!, { clientX: 240, clientY: 500 });
    const unpinMenuItem = await screen.findByRole("menuitem", {
      name: "Unpin from Dockbar tray",
    });
    fireEvent.click(unpinMenuItem);

    await waitFor(() => {
      expect(document.querySelector('[data-pinned-tray-control="screensight"]')).toBeNull();
    });
  });

  it("opens Quick settings from tray icon and Notification Center from date/time clock", async () => {
    renderTaskbar();

    fireEvent.click(document.getElementById("btn-taskbar-quick-settings")!);

    expect(await screen.findByRole("region", { name: "Quick settings" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Notifications" })).toBeNull();

    const quickSettingsRegion = screen.getByRole("region", { name: "Quick settings" });
    expect(quickSettingsRegion.textContent).not.toContain("100%");
    expect(screen.getByLabelText("Volume")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show brightness slider" }));
    expect(screen.getByLabelText("Brightness")).toBeInTheDocument();

    const controlsGrid = screen.getByLabelText("Quick settings controls");
    expect(controlsGrid.getAttribute("data-page")).toBe("1");
    expect(controlsGrid.getAttribute("data-total-pages")).toBe("2");
    expect(controlsGrid.querySelectorAll("[data-control-center-item]").length).toBe(9);
    expect(controlsGrid.querySelector('[data-control-center-item="customize"]')).toBeNull();
    expect(
      controlsGrid.querySelector('[data-control-center-item="touch-keyboard"]'),
    ).not.toBeNull();

    const editBtn = quickSettingsRegion.querySelector('button[aria-label="Edit quick settings"]');
    expect(editBtn).not.toBeNull();
    expect(editBtn?.parentElement?.querySelector('button[aria-label="Touch keyboard"]')).toBeNull();

    // Immediate drag-and-drop rearranges controls right away without entering edit mode
    const screensightTile = controlsGrid.querySelector('[data-control-center-item="screensight"]');
    const themeTile = controlsGrid.querySelector('[data-control-center-item="theme"]');
    expect(screensightTile).not.toBeNull();
    expect(themeTile).not.toBeNull();
    fireEvent.dragStart(screensightTile!);
    fireEvent.dragEnter(themeTile!);
    fireEvent.drop(themeTile!);

    const reorderedIds = Array.from(
      controlsGrid.querySelectorAll("[data-control-center-item]"),
    ).map((el) => el.getAttribute("data-control-center-item"));
    expect(reorderedIds[0]).toBe("screensight");
    expect(reorderedIds[1]).toBe("theme");

    // Switch to page 2 to verify remaining controls (including Wi-Fi)
    fireEvent.click(screen.getByRole("button", { name: "Next controls page" }));
    expect(controlsGrid.getAttribute("data-page")).toBe("2");
    expect(controlsGrid.querySelectorAll("[data-control-center-item]").length).toBe(9);

    const wifiTileBox = controlsGrid.querySelector(
      '[data-control-center-item="wifi"] .cc-control-tile-box',
    );
    expect(wifiTileBox?.getAttribute("data-colored")).toBe("true");

    // Clicking date & time opens Notification Center + Calendar flyout underneath, and closes Quick settings
    fireEvent.click(document.getElementById("btn-taskbar-clock-tray")!);

    const notificationsSection = await screen.findByRole("region", { name: "Notifications" });
    expect(notificationsSection).toBeInTheDocument();
    const calendarSection = screen.getByRole("region", { name: "Calendar" });
    expect(calendarSection).toBeInTheDocument();
    expect(calendarSection.id).toBe("windows-calendar-flyout");
    expect(
      Boolean(
        notificationsSection.compareDocumentPosition(calendarSection) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);

    const nextMonthBtn = screen.getByRole("button", { name: "Next month" });
    const prevMonthBtn = screen.getByRole("button", { name: "Previous month" });
    const currentMonthLabel = new Date().toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
    const calendarClock = document.getElementById("windows-calendar-clock");
    expect(calendarClock).not.toBeNull();
    expect(calendarClock?.querySelector(".text-\\[28px\\]")).not.toBeNull();
    const monthBtn = within(calendarSection).getByRole("button", { name: currentMonthLabel });
    expect(
      Boolean(calendarClock!.compareDocumentPosition(monthBtn) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);

    expect(calendarSection.textContent).toContain(currentMonthLabel);
    fireEvent.click(nextMonthBtn);
    expect(calendarSection.textContent).not.toContain(currentMonthLabel);
    fireEvent.click(prevMonthBtn);
    expect(calendarSection.textContent).toContain(currentMonthLabel);

    fireEvent.click(screen.getByRole("button", { name: "Collapse calendar" }));
    expect(document.getElementById("windows-calendar-clock")).toBeNull();
    expect(screen.queryByRole("button", { name: "Next month" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Expand calendar" }));
    expect(document.getElementById("windows-calendar-clock")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Next month" })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.queryByRole("region", { name: "Quick settings" })).toBeNull();
    });

    expect(screen.getByText("Windows Insider Program")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(screen.getByText("No new notifications")).toBeInTheDocument();

    // Clicking tray icon re-opens Quick settings and closes Notification Center
    fireEvent.click(document.getElementById("btn-taskbar-quick-settings")!);
    expect(await screen.findByRole("region", { name: "Quick settings" })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole("region", { name: "Notifications" })).toBeNull();
    });
  });

  it("supports Auto-hide Dockbar via edge hotspot hover, flyouts, and context menu", async () => {
    renderTaskbar();

    const dock = document.getElementById("windows-taskbar")!;
    expect(dock).not.toBeNull();
    expect(dock.getAttribute("data-auto-hidden")).toBe("false");
    expect(screen.queryByTestId("task-dock-edge-hotspot")).toBeNull();

    // Enable Auto-hide Dockbar from the Dockbar right-click menu
    fireEvent.contextMenu(dock, { clientX: 400, clientY: 700 });
    const autoHideItem = await screen.findByRole("menuitem", {
      name: "Auto-hide Dockbar",
    });
    expect(autoHideItem.getAttribute("data-selected")).toBeNull();
    fireEvent.click(autoHideItem);

    await waitFor(() => {
      expect(dock.getAttribute("data-auto-hidden")).toBe("true");
    });

    // Edge hotspot reveals the Dock on hover
    const hotspot = screen.getByTestId("task-dock-edge-hotspot");
    fireEvent.mouseEnter(hotspot);
    expect(dock.getAttribute("data-auto-hidden")).toBe("false");

    // Moving from edge hotspot onto the Dock keeps it visible, then unhovering hides it again
    fireEvent.mouseLeave(hotspot);
    fireEvent.mouseEnter(dock);
    expect(dock.getAttribute("data-auto-hidden")).toBe("false");

    fireEvent.mouseLeave(dock);
    await waitFor(
      () => {
        expect(dock.getAttribute("data-auto-hidden")).toBe("true");
      },
      { timeout: 1000 },
    );

    // Re-hover hotspot to open Quick settings, which keeps the Dock visible while open
    fireEvent.mouseEnter(hotspot);
    expect(dock.getAttribute("data-auto-hidden")).toBe("false");
    fireEvent.click(document.getElementById("btn-taskbar-quick-settings")!);
    expect(await screen.findByRole("region", { name: "Quick settings" })).toBeInTheDocument();
    expect(dock.getAttribute("data-auto-hidden")).toBe("false");
  });

  it("magnifies Dockbar icons smoothly when Dockbar Magnification Vive feature is enabled", async () => {
    updateGlobalSetting("dockbarMagnification", true);
    updateGlobalSetting("dockbarMagnificationScale", 1.7);
    renderTaskbar();

    const dock = document.getElementById("windows-taskbar")!;
    expect(dock.getAttribute("data-dock-magnification")).toBe("true");

    const startBtn = document.getElementById("btn-taskbar-start")!;
    expect(startBtn.getAttribute("data-dock-mag-item")).toBe("true");
    expect(startBtn.className).not.toContain("hover:bg-");
    vi.spyOn(startBtn, "getBoundingClientRect").mockReturnValue({
      left: 100,
      right: 140,
      top: 700,
      bottom: 740,
      width: 40,
      height: 40,
      x: 100,
      y: 700,
      toJSON: () => ({}),
    });

    const cluster = startBtn.parentElement!;
    fireEvent.mouseMove(cluster, { clientX: 120, clientY: 720 });

    await waitFor(() => {
      const scaleAttr = Number(startBtn.getAttribute("data-dock-mag-scale"));
      expect(scaleAttr).toBeGreaterThan(1.6);
    });

    fireEvent.mouseLeave(cluster);
    expect(startBtn.getAttribute("data-dock-mag-scale")).toBeNull();
  });

  it("shows Launchpad next to Begin only in Reimagined Dockbar and launches searched apps", async () => {
    updateGlobalSetting("reimaginedDockbar", false);
    const openWindow = vi.fn();
    renderTaskbar(vi.fn(), openWindow);
    expect(screen.queryByRole("button", { name: "Launchpad" })).not.toBeInTheDocument();

    act(() => updateGlobalSetting("reimaginedDockbar", true));
    const launchpadButton = screen.getByRole("button", { name: "Launchpad" });
    expect(document.getElementById("btn-taskbar-start")?.nextElementSibling).toBe(launchpadButton);
    fireEvent.click(launchpadButton);
    const launchpad = await screen.findByRole("dialog", { name: "Launchpad" });
    expect(within(launchpad).getByRole("button", { name: "Calculator" })).toBeInTheDocument();
    fireEvent.change(within(launchpad).getByRole("textbox", { name: "Search applications" }), {
      target: { value: "calculator" },
    });
    expect(within(launchpad).queryByRole("button", { name: "Notes" })).not.toBeInTheDocument();
    fireEvent.click(within(launchpad).getByRole("button", { name: "Calculator" }));
    expect(openWindow).toHaveBeenCalledWith("/calculator");
    expect(screen.queryByRole("dialog", { name: "Launchpad" })).not.toBeInTheDocument();
  });

  it("disables Dockbar flyout transitions when animateDockFlyouts is false", async () => {
    updateGlobalSetting("animateDockFlyouts", false);
    renderTaskbar();

    fireEvent.click(document.getElementById("btn-taskbar-quick-settings")!);
    const panel = await screen.findByRole("region", { name: "Quick settings" });
    expect(panel).toBeInTheDocument();
    expect(document.getElementById("windows-taskbar")?.getAttribute("data-animate-flyouts")).toBe(
      "false",
    );
  });

  it("splits Dockbar with 3-zone top bar (context menu opacity & blur, shortened Search here pill with SearchSparkle24Regular), auto-enabled max magnification, top search menu, and bottom Task View + Direct Command + bright divider", async () => {
    updateGlobalSetting("windowsMode", true);
    updateGlobalSetting("reimaginedDockbar", true);
    renderTaskbar();

    const savedAfterReimagined = JSON.parse(
      localStorage.getItem("waves_system_settings") || "{}",
    ) as {
      dockbarMagnification?: boolean;
      dockbarMagnificationScale?: number;
    };
    expect(savedAfterReimagined.dockbarMagnification).toBe(true);
    expect(savedAfterReimagined.dockbarMagnificationScale).toBe(2);

    const topBar = document.getElementById("sodium-reimagined-topbar")!;
    const bottomDock = document.getElementById("windows-taskbar")!;
    expect(topBar).toBeInTheDocument();
    expect(topBar.style.height).toBe(`${REIMAGINED_TOP_BAR_HEIGHT_PX}px`);
    expect(REIMAGINED_TOP_BAR_HEIGHT_PX).toBeGreaterThanOrEqual(42);
    expect(topBar.style.backgroundColor).toBe("rgba(226, 233, 243, 0.3)");
    expect(topBar.style.backdropFilter).toBe("blur(36px) saturate(165%)");
    expect(bottomDock.getAttribute("data-reimagined-dockbar")).toBe("true");
    expect(bottomDock.getAttribute("data-dock-magnification")).toBe("true");

    // Left zone: weather/widgets; Center zone: Search here + Active app pill (no outline); Right zone: quick settings, clock, profile circle
    const weatherBtn = topBar.querySelector("#btn-taskbar-weather")!;
    const centerPill = topBar.querySelector("#topbar-center-pill")!;
    const centerSearchBtn = topBar.querySelector("#btn-topbar-center-search")!;
    const centerSearchIcon = topBar.querySelector('[data-testid="topbar-search-icon"]')!;
    const activeAppBtn = topBar.querySelector("#btn-topbar-active-app")!;
    const quickSettingsBtn = topBar.querySelector("#btn-taskbar-quick-settings")!;
    const clockTray = topBar.querySelector("#btn-taskbar-clock-tray")!;
    const profileBtn = topBar.querySelector("#btn-topbar-user-profile")!;

    expect(weatherBtn).toBeInTheDocument();
    expect(centerPill).toBeInTheDocument();
    expect(centerPill.className).toContain("border-0");
    expect(centerPill.className).toContain("outline-none");
    expect(centerSearchBtn).toBeInTheDocument();
    expect(centerSearchBtn.className).toContain("border-0");
    expect(centerSearchBtn.className).toContain("outline-none");
    expect(centerSearchBtn.className).toContain("md:min-w-[156px]");
    expect(centerSearchIcon).toBeInTheDocument();
    expect(centerSearchIcon.tagName.toLowerCase()).toBe("svg");
    expect(centerSearchBtn.textContent).toContain("Search here");
    expect(activeAppBtn).toBeInTheDocument();
    expect(activeAppBtn.textContent).toContain("Desktop");
    expect(quickSettingsBtn).toBeInTheDocument();
    expect(clockTray).toBeInTheDocument();
    expect(profileBtn).toBeInTheDocument();
    expect(profileBtn.className).toContain("rounded-full");

    // Order check: weather (left) -> center pill -> quick settings -> clock -> circular profile avatar (right)
    expect(
      Boolean(weatherBtn.compareDocumentPosition(centerPill) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);
    expect(
      Boolean(
        centerPill.compareDocumentPosition(quickSettingsBtn) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
    expect(
      Boolean(clockTray.compareDocumentPosition(profileBtn) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);
    expect(clockTray.textContent).toMatch(
      /^\d{1,2}:\d{2}\s+(AM|PM)\s+-\s+[A-Z][a-z]{2}\s+\d{1,2}$/,
    );
    expect(topBar.querySelector("#btn-topbar-search-tool")).toBeNull();
    expect(topBar.querySelector("#btn-taskbar-tray-overflow")).toBeNull();
    expect(topBar.querySelector("#btn-taskbar-direct-command")).toBeNull();

    // Custom date & time format updates top bar clock live
    act(() => {
      const current = loadOdionSettings();
      saveOdionSettings({
        ...current,
        topBarDateTimeFormat: "HH:mm · yyyy",
      });
    });
    await waitFor(() => {
      expect(clockTray.textContent).toMatch(/^\d{2}:\d{2}\s+·\s+\d{4}$/);
    });

    // Bottom dock: no search icon/box, Direct Command next to Task View, followed by a vertical divider before pinned apps
    const taskViewBtn = bottomDock.querySelector("#btn-taskbar-taskview")!;
    const directCommandBtn = bottomDock.querySelector("#btn-taskbar-direct-command")!;
    const dockDivider = bottomDock.querySelector('[data-dock-divider="true"]')!;
    expect(bottomDock.querySelector("#btn-taskbar-start")).toBeInTheDocument();
    expect(bottomDock.querySelector("#windows-taskbar-search-btn")).toBeNull();
    expect(bottomDock.querySelector("#windows-taskbar-search-box")).toBeNull();
    expect(taskViewBtn).toBeInTheDocument();
    expect(directCommandBtn).toBeInTheDocument();
    expect(dockDivider).toBeInTheDocument();
    expect(dockDivider.className).toContain("bg-black/[0.35]");
    expect(dockDivider.className).toContain("dark:bg-white/[0.65]");
    expect(
      Boolean(
        taskViewBtn.compareDocumentPosition(directCommandBtn) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
    expect(
      Boolean(
        directCommandBtn.compareDocumentPosition(dockDivider) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
    expect(dockDivider.nextElementSibling).not.toBeNull();
    expect(bottomDock.querySelector("#btn-taskbar-weather")).toBeNull();
    expect(bottomDock.querySelector("#btn-taskbar-quick-settings")).toBeNull();
    expect(bottomDock.querySelector("#btn-taskbar-clock-tray")).toBeNull();

    // Clicking active app pill opens WinUI 3 menu with File/Edit/View/Tools/Window categories
    fireEvent.click(activeAppBtn);
    const activeAppMenu = await screen.findByRole("menu", { name: /Desktop WinUI 3 menu/i });
    expect(activeAppMenu.getAttribute("data-winui-dropdown-popup")).toBe("true");
    fireEvent.click(within(activeAppMenu).getByRole("menuitem", { name: "View" }));
    expect(activeAppMenu.querySelector('[data-winui-dropdown-item="true"]')).toBeInTheDocument();
    expect(activeAppMenu.querySelector(".winui-dropdown-indicator")).toBeInTheDocument();

    // Clicking Search here opens the search flyout anchored at the top below the top bar
    fireEvent.click(centerSearchBtn);
    const searchFlyout = document.getElementById("windows-taskbar-search-flyout")!;
    expect(searchFlyout).toBeInTheDocument();
    expect(searchFlyout.className).toContain("flex-col-reverse");
    const searchWrapper = searchFlyout.parentElement!;
    expect(searchWrapper.className).toContain("top-0");
    expect(searchWrapper.style.paddingTop).toBe(`${REIMAGINED_TOP_BAR_HEIGHT_PX + 8}px`);

    // Quick settings opens from the top bar anchored below the taller bar
    fireEvent.click(quickSettingsBtn);
    const panel = await screen.findByRole("region", { name: "Quick settings" });
    expect(panel).toBeInTheDocument();
    const controlCenterWrapper = document.getElementById("windows-control-center")?.parentElement;
    expect(controlCenterWrapper?.style.top).toBe(`${REIMAGINED_TOP_BAR_HEIGHT_PX + 8}px`);

    // Desktop watermark renders in the top-right corner clearing the top bar
    const { unmount: unmountWatermark } = render(<EvaluationWatermark />);
    const watermark = document.getElementById("in-app-evaluation-watermark")!;
    expect(watermark.style.top).toBe(`${REIMAGINED_TOP_BAR_HEIGHT_PX + 8}px`);
    expect(watermark.style.bottom).toBe("");
    expect(watermark.style.right).toBe("18px");
    unmountWatermark();

    // Clicking Mission controls opens the macOS-style Mission Controls overlay clearing the top bar
    expect(taskViewBtn.getAttribute("aria-label")).toBe("Mission controls");
    fireEvent.click(taskViewBtn);
    const missionOverlay = document.getElementById("windows-taskbar-taskview-overlay")!;
    expect(missionOverlay).toBeInTheDocument();
    expect(missionOverlay.getAttribute("data-mission-control")).toBe("true");
    expect(missionOverlay.getAttribute("aria-label")).toBe("Mission Controls");
    expect(missionOverlay.style.paddingTop).toBe(`${REIMAGINED_TOP_BAR_HEIGHT_PX}px`);

    const desktopsBar = document.getElementById("windows-taskview-desktops-bar")!;
    const flyoutGrid = document.getElementById("windows-taskbar-taskview-flyout")!;
    expect(desktopsBar).toBeInTheDocument();
    expect(flyoutGrid).toBeInTheDocument();
    expect(
      Boolean(desktopsBar.compareDocumentPosition(flyoutGrid) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);

    // Hovering a bottom dockbar icon scales the tooltip proportionally (reduced factor) with icon magnification
    fireEvent.mouseEnter(taskViewBtn);
    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip).toHaveTextContent("Mission controls");
    expect(tooltip.getAttribute("data-tooltip-scale")).toBe("1.350");
    expect(tooltip.style.transform).toContain("scale(1.350)");
    expect(tooltip.style.transformOrigin).toBe("bottom center");
  });
});
