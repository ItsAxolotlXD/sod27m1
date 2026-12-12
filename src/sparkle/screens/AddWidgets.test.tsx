import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WIDGETS_STORAGE_KEY } from "../components/WindowsWidgetsBoard";
import { AddWidgets } from "./AddWidgets";

describe("AddWidgets WinUI 3 window", () => {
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

  it("allows browsing widgets, switching Small/Wide/Large preview sizes, and pinning/unpinning", () => {
    render(<AddWidgets navigate={() => {}} />);

    // Select Watchlist widget (unpinned by default)
    const watchlistItem = document.querySelector(
      "[data-widget-catalog-item='watchlist']",
    ) as HTMLElement;
    expect(watchlistItem).not.toBeNull();
    fireEvent.click(watchlistItem);

    expect(screen.getByRole("heading", { name: "Watchlist" })).toBeInTheDocument();

    // Switch preview size to Large (4x4)
    fireEvent.click(screen.getByRole("radio", { name: "Large (4x4)" }));
    const previewStage = document.querySelector("[data-preview-widget='watchlist']") as HTMLElement;
    expect(previewStage.getAttribute("data-preview-size")).toBe("large");

    // Pin Watchlist widget and persist size + pinned list
    fireEvent.click(screen.getByRole("button", { name: /Pin widget/i }));
    const stored = JSON.parse(localStorage.getItem(WIDGETS_STORAGE_KEY) || "{}");
    expect(stored.enabledWidgets).toContain("watchlist");
    expect(stored.widgetSizes?.watchlist).toBe("large");

    // Button flips to Unpin
    expect(screen.getByRole("button", { name: /Unpin/i })).toBeInTheDocument();
  });
});
