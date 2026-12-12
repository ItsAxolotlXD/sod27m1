import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotesProvider } from "../context/NotesContext";
import { WindowFrame } from "./WindowFrame";

const capturedMotionSectionProps: Array<Record<string, unknown>> = [];

vi.mock("motion/react", async () => {
  const actual = await vi.importActual<typeof import("motion/react")>("motion/react");
  const MotionSection = React.forwardRef<HTMLElement, Record<string, unknown>>((props, ref) => {
    capturedMotionSectionProps.push(props);
    const {
      initial: _initial,
      animate: _animate,
      exit: _exit,
      transition: _transition,
      onAnimationComplete: _onAnimationComplete,
      children,
      ...rest
    } = props;
    return React.createElement("section", { ...rest, ref }, children as React.ReactNode);
  });
  const motionProxy = new Proxy(actual.motion as unknown as Record<string, unknown>, {
    get(target, prop) {
      if (prop === "section") return MotionSection;
      return Reflect.get(target, prop);
    },
  });
  return {
    ...actual,
    motion: motionProxy,
  };
});

describe("WindowFrame launch-origin zoom open animation", () => {
  beforeEach(() => {
    capturedMotionSectionProps.length = 0;
    localStorage.clear();
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: 1280,
    });
    Object.defineProperty(window, "innerHeight", {
      writable: true,
      configurable: true,
      value: 800,
    });
  });

  it("zooms quickly from the clicked icon position with responsive open & exit transitions", () => {
    render(
      <NotesProvider>
        <WindowFrame
          tab={{
            id: "tab-test-1",
            title: "Task Manager",
            route: "/task-manager",
            history: ["/task-manager"],
          }}
          windowState={{
            x: 140,
            y: 60,
            width: 800,
            height: 540,
            isMinimized: false,
            isMaximized: false,
            zIndex: 40,
            launchOrigin: { x: 240, y: 740 },
          }}
          isActive
          sidebarOffset={0}
          isRightSidebar={false}
          onFocus={() => {}}
          onClose={() => {}}
          onMinimize={() => {}}
          onToggleMaximize={() => {}}
          onUpdateBounds={() => {}}
        >
          <div>Body</div>
        </WindowFrame>
      </NotesProvider>,
    );

    const props = capturedMotionSectionProps[capturedMotionSectionProps.length - 1];
    expect(props).toBeDefined();

    const initial = props.initial as Record<string, unknown>;
    const animate = props.animate as Record<string, unknown>;
    const exit = props.exit as Record<string, unknown>;
    const transition = props.transition as Record<string, unknown>;

    // Target window center is (140 + 400 = 540, 60 + 270 = 330); icon center is (240, 740).
    expect(initial.x).toBe(240 - 540);
    expect(initial.y).toBe(740 - 330);
    expect(initial.scale).toBeLessThan(0.2);

    // Zero 3D Y/X rotation so windows are never mirrored backwards
    expect(initial.rotateY).toBeUndefined();
    expect(initial.rotateX).toBeUndefined();
    expect(animate.rotateY).toBeUndefined();
    expect(animate.x).toBe(0);
    expect(animate.y).toBe(0);
    expect(animate.scale).toBe(1);

    // Fast open duration and snappy exit animation
    expect(Number(transition.duration)).toBeLessThanOrEqual(0.25);
    expect(exit).toBeDefined();
    expect(Number((exit.transition as Record<string, unknown>).duration)).toBeLessThanOrEqual(0.18);
  });

  it("allows closing the window immediately while the app splash screen is visible", () => {
    const onClose = vi.fn();
    render(
      <NotesProvider>
        <WindowFrame
          tab={{
            id: "tab-test-splash",
            title: "Clock",
            route: "/clock",
            history: ["/clock"],
          }}
          windowState={{
            x: 100,
            y: 60,
            width: 820,
            height: 540,
            isMinimized: false,
            isMaximized: false,
            zIndex: 42,
          }}
          isActive
          sidebarOffset={0}
          isRightSidebar={false}
          onFocus={() => {}}
          onClose={onClose}
          onMinimize={() => {}}
          onToggleMaximize={() => {}}
          onUpdateBounds={() => {}}
        >
          <div>Clock Content</div>
        </WindowFrame>
      </NotesProvider>,
    );

    const splashOverlay = screen.getByLabelText("Loading Clock");
    expect(splashOverlay).toBeInTheDocument();

    const closeButton = screen.getByRole("button", { name: "Close Clock" });
    const titleBar = closeButton.closest("div.z-\\[110\\]");
    expect(titleBar).not.toBeNull();

    fireEvent.click(closeButton);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
