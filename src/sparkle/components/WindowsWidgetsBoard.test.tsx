import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_WIDGETS_PREFS,
  WIDGETS_STORAGE_KEY,
  WindowsWidgetsBoard,
} from "./WindowsWidgetsBoard";

describe("WindowsWidgetsBoard macOS-style widgets pane", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({}),
      }),
    );
  });

  it("renders a 2-widgets-per-row pane with Clock (analog 2x2), Tips (2x2), Weather (2x4), and Photos (4x4) by default", () => {
    render(
      <WindowsWidgetsBoard
        isOpen
        onClose={() => {}}
        onLaunchRoute={() => {}}
        channels={[]}
        onSelectChannel={() => {}}
      />,
    );

    const pane = document.getElementById("windows-widgets-board");
    expect(pane).not.toBeNull();
    expect(pane?.getAttribute("data-widgets-pane")).toBe("macos");
    expect(pane?.style.backgroundColor).toBe("transparent");

    const grid = screen.getByTestId("pinned-widgets-grid");
    expect(grid.className).toContain("sm:grid-cols-4");
    expect(grid.className).toContain("grid-flow-dense");

    // No Discover tab, Settings tab, or splash screen overlay
    expect(screen.queryByRole("button", { name: /^Discover$/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Settings$/i })).toBeNull();
    expect(screen.queryByText(/Loading Widgets/i)).toBeNull();
    expect(document.body.textContent).not.toContain("Update blogs");
    expect(document.body.textContent).not.toContain("Feed");

    // Verify exact default order, sizes, and analog clock face
    expect(DEFAULT_WIDGETS_PREFS.clockMode).toBe("analog");
    const cards = Array.from(grid.querySelectorAll("[data-widget-id]")) as HTMLElement[];
    expect(cards.map((c) => c.getAttribute("data-widget-id"))).toEqual([
      "clock",
      "tips",
      "weather",
      "photos",
    ]);
    expect(cards.map((c) => c.getAttribute("data-widget-size"))).toEqual([
      "small",
      "small",
      "wide",
      "large",
    ]);
    expect(cards[0].className).toContain("col-span-2 row-span-2");
    expect(cards[1].className).toContain("col-span-2 row-span-2");
    expect(cards[2].className).toContain("col-span-2 sm:col-span-4 row-span-2");
    expect(cards[3].className).toContain("col-span-2 sm:col-span-4 row-span-4");
  });

  it("lets users resize any widget via ... -> Resize to Small (2x2), Wide (2x4), or Large (4x4)", () => {
    render(
      <WindowsWidgetsBoard
        isOpen
        onClose={() => {}}
        onLaunchRoute={() => {}}
        channels={[]}
        onSelectChannel={() => {}}
      />,
    );

    const grid = screen.getByTestId("pinned-widgets-grid");
    const tipsCard = grid.querySelector("[data-widget-id='tips']") as HTMLElement;
    expect(tipsCard.getAttribute("data-widget-size")).toBe("small");

    fireEvent.click(within(tipsCard).getByRole("button", { name: "Widget options" }));
    fireEvent.click(within(tipsCard).getByRole("menuitem", { name: /Resize/i }));
    fireEvent.click(within(tipsCard).getByRole("menuitemradio", { name: "Wide (2x4)" }));

    expect(tipsCard.getAttribute("data-widget-size")).toBe("wide");
    expect(tipsCard.className).toContain("sm:col-span-4 row-span-2");

    fireEvent.click(within(tipsCard).getByRole("button", { name: "Widget options" }));
    fireEvent.click(within(tipsCard).getByRole("menuitem", { name: /Resize/i }));
    fireEvent.click(within(tipsCard).getByRole("menuitemradio", { name: "Large (4x4)" }));

    expect(tipsCard.getAttribute("data-widget-size")).toBe("large");
    expect(tipsCard.className).toContain("sm:col-span-4 row-span-4");

    const stored = JSON.parse(localStorage.getItem(WIDGETS_STORAGE_KEY) || "{}");
    expect(stored.widgetSizes?.tips).toBe("large");
  });

  it("opens Add widgets as a dedicated window route instead of an inline flyout dialog", () => {
    const onClose = vi.fn();
    const onLaunchRoute = vi.fn();

    render(
      <WindowsWidgetsBoard
        isOpen
        onClose={onClose}
        onLaunchRoute={onLaunchRoute}
        channels={[]}
        onSelectChannel={() => {}}
      />,
    );

    const addBtn = document.getElementById("btn-widgets-add") as HTMLElement;
    expect(addBtn).not.toBeNull();
    fireEvent.click(addBtn);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onLaunchRoute).toHaveBeenCalledWith("/add-widgets");
  });

  it("lets users unpin a widget directly from the widget card menu", () => {
    localStorage.setItem(
      WIDGETS_STORAGE_KEY,
      JSON.stringify({
        enabledWidgets: ["weather", "clock"],
        weatherUnit: "C",
        selectedCityId: "seattle",
        clockMode: "digital",
      }),
    );

    render(
      <WindowsWidgetsBoard
        isOpen
        onClose={() => {}}
        onLaunchRoute={() => {}}
        channels={[]}
        onSelectChannel={() => {}}
      />,
    );

    const grid = screen.getByTestId("pinned-widgets-grid");
    expect(grid.querySelectorAll("[data-widget-id]").length).toBe(2);

    const clockCard = grid.querySelector("[data-widget-id='clock']") as HTMLElement | null;
    expect(clockCard).not.toBeNull();

    const optionsBtn = within(clockCard!).getByRole("button", { name: "Widget options" });
    fireEvent.click(optionsBtn);

    const unpinBtn = within(clockCard!).getByRole("menuitem", { name: "Unpin widget" });
    fireEvent.click(unpinBtn);

    expect(grid.querySelectorAll("[data-widget-id]").length).toBe(1);
    expect(grid.querySelector("[data-widget-id='clock']")).toBeNull();
  });
});
