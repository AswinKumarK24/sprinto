"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { DuneBackground } from "@/components/ui/dune-background";
import { cn } from "@/lib/utils";

type RoutePresetKey = "auth" | "home" | "phases" | "activity" | "board";

interface RoutePreset {
  key: RoutePresetKey;
  amplitude: number;
  swell: number;
  speed: number;
  opacity: number;
}

const PRESETS: Record<RoutePresetKey, RoutePreset> = {
  auth: {
    key: "auth",
    amplitude: 3.6,
    swell: 42,
    speed: 1.15,
    opacity: 0.85,
  },
  home: {
    key: "home",
    amplitude: 3.2,
    swell: 40,
    speed: 0.85,
    opacity: 0.45,
  },
  board: {
    key: "board",
    amplitude: 1.9,
    swell: 56,
    speed: 0.45,
    opacity: 0.24,
  },
  phases: {
    key: "phases",
    amplitude: 2.8,
    swell: 68,
    speed: 0.7,
    opacity: 0.34,
  },
  activity: {
    key: "activity",
    amplitude: 1.5,
    swell: 30,
    speed: 0.35,
    opacity: 0.2,
  },
};

function resolvePreset(pathname: string): RoutePreset {
  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password")
  ) {
    return PRESETS.auth;
  }
  if (pathname === "/") {
    return PRESETS.home;
  }
  if (pathname.includes("/phases") || pathname.includes("/sprints")) {
    return PRESETS.phases;
  }
  if (pathname.includes("/activity")) {
    return PRESETS.activity;
  }
  return PRESETS.board;
}

export function AdaptiveBackground() {
  const pathname = usePathname() || "/";
  const preset = React.useMemo(() => resolvePreset(pathname), [pathname]);

  return (
    <>
      {/* Persistent WebGL Dune Canvas with smooth physics interpolation */}
      <DuneBackground
        amplitude={preset.amplitude}
        swell={preset.swell}
        speed={preset.speed}
        opacity={preset.opacity}
        waveColor="#D97706"
      />

      {/* Auth: centered warm amber radial spotlight */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none fixed inset-0 -z-10 transition-all duration-700 ease-out bg-[radial-gradient(ellipse_60%_50%_at_50%_50%,rgba(245,158,11,0.22),transparent)]",
          preset.key === "auth" ? "opacity-100" : "opacity-0"
        )}
      />

      {/* Home (/): top-center terracotta/amber horizon glow + radial-masked dot matrix */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none fixed inset-0 -z-10 transition-all duration-700 ease-out",
          preset.key === "home" ? "opacity-100" : "opacity-0"
        )}
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-15%,rgba(245,158,11,0.16),transparent)]" />
        <div className="absolute inset-0 opacity-[0.16] [background-image:radial-gradient(rgba(250,250,249,0.5)_1px,transparent_1px)] [background-size:20px_20px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_20%,#000_40%,transparent_100%)]" />
      </div>

      {/* Tasks & Board: 28px architectural square grid + warm top-right corner sheen */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none fixed inset-0 -z-10 transition-all duration-700 ease-out",
          preset.key === "board" ? "opacity-100" : "opacity-0"
        )}
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_40%_at_90%_0%,rgba(245,158,11,0.12),transparent)]" />
        <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(to_right,rgba(168,162,158,0.6)_1px,transparent_1px),linear-gradient(to_bottom,rgba(168,162,158,0.6)_1px,transparent_1px)] [background-size:28px_28px] [mask-image:radial-gradient(ellipse_80%_75%_at_50%_40%,#000_35%,transparent_100%)]" />
      </div>

      {/* Phases & Upcoming: warm gold-sandstone top-left glow + horizontal contour bands */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none fixed inset-0 -z-10 transition-all duration-700 ease-out",
          preset.key === "phases" ? "opacity-100" : "opacity-0"
        )}
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_65%_50%_at_15%_10%,rgba(217,119,6,0.14),transparent)]" />
        <div className="absolute inset-0 opacity-[0.08] [background-image:repeating-linear-gradient(to_bottom,rgba(245,158,11,0.35)_0px,rgba(245,158,11,0.35)_1px,transparent_1px,transparent_36px)] [mask-image:radial-gradient(ellipse_80%_70%_at_50%_35%,#000_30%,transparent_100%)]" />
      </div>

      {/* Activity Log: deep obsidian vignette + subtle vertical amber-stone timeline accent */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none fixed inset-0 -z-10 transition-all duration-700 ease-out",
          preset.key === "activity" ? "opacity-100" : "opacity-0"
        )}
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_70%_at_50%_50%,transparent_30%,rgba(12,10,9,0.75)_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,transparent_22%,rgba(217,119,6,0.08)_28%,transparent_36%)]" />
      </div>
    </>
  );
}
