import { useEffect, useRef } from "react";
import { Bell, Search, Wifi } from "lucide-react";
import type { WallpaperItem } from "../types/wallpaper";
import { isDarkHex, renderWallpaperToCanvas } from "../utils/wallpaperCanvas";

export type OverlayMode = "none" | "lock" | "home";

interface WallpaperCanvasViewProps {
  item: WallpaperItem;
  targetWidth?: number;
  targetHeight?: number;
  overlayMode?: OverlayMode;
  className?: string;
}

export function WallpaperCanvasView({
  item,
  targetWidth,
  targetHeight,
  overlayMode = "none",
  className = "",
}: WallpaperCanvasViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const renderW = targetWidth ?? (item.nativeWidth >= item.nativeHeight ? 960 : 540);
  const renderH =
    targetHeight ??
    (item.nativeWidth >= item.nativeHeight
      ? Math.round(960 * (item.nativeHeight / item.nativeWidth))
      : Math.round(540 * (item.nativeHeight / item.nativeWidth)));

  useEffect(() => {
    let active = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderWallpaperToCanvas(canvas, item, {
      targetWidth: renderW,
      targetHeight: renderH,
    }).catch(() => {
      if (!active) return;
    });
    return () => {
      active = false;
    };
  }, [item, renderW, renderH]);

  const isLightText =
    item.tone === "dark" || !isDarkHex(item.artRecipe?.palette?.bgMid || "#FFFFFF");
  const uiText = isLightText ? "text-white" : "text-zinc-900";
  const uiGlass = isLightText
    ? "bg-white/18 border-white/20 text-white"
    : "bg-black/10 border-black/10 text-zinc-900";

  return (
    <div className={`relative w-full h-full overflow-hidden select-none bg-zinc-200 dark:bg-zinc-900 ${className}`}>
      <canvas
        ref={canvasRef}
        className="w-full h-full block object-cover"
        aria-label={item.title}
      />

      {overlayMode === "lock" && (
        <div className={`pointer-events-none absolute inset-0 flex flex-col justify-between p-5 ${uiText}`}>
          <div className="pt-[8%] flex flex-col items-center drop-shadow-sm">
            <span className="text-[11px] font-medium tracking-tight opacity-90">
              Friday, December 18
            </span>
            <span className="text-5xl font-semibold tracking-tight leading-none mt-1 tabular-nums">
              9:41
            </span>
          </div>

          <div className="space-y-3 pb-2">
            <div
              className={`rounded-2xl backdrop-blur-md border px-3.5 py-2.5 flex items-center gap-2.5 text-[11px] ${uiGlass}`}
            >
              <Bell className="w-3.5 h-3.5 shrink-0 opacity-85" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-tight truncate">Daily Frame</p>
                <p className="opacity-80 truncate">Today&apos;s edition is ready to save</p>
              </div>
              <span className="opacity-70 text-[10px] tabular-nums">now</span>
            </div>
            <div className="mx-auto w-24 h-1 rounded-full bg-current opacity-60" />
          </div>
        </div>
      )}

      {overlayMode === "home" && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 text-white">
          <div className="flex items-center justify-between text-[10px] font-semibold px-1 opacity-90 drop-shadow-sm">
            <span className="tabular-nums">9:41</span>
            <div className="flex items-center gap-1.5">
              <Wifi className="w-3 h-3" />
              <div className="w-4 h-2 rounded-[2px] border border-current relative">
                <div className="absolute inset-[1px] right-[2px] bg-current" />
              </div>
            </div>
          </div>

          {/* Widget-safe preview grid */}
          <div className="grid grid-cols-4 gap-3 px-1 my-auto opacity-85">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex flex-col items-center gap-1">
                <div className="w-10 h-10 rounded-[12px] bg-white/25 backdrop-blur-md border border-white/25 shadow-sm" />
                <div className="w-7 h-1 rounded bg-white/40" />
              </div>
            ))}
          </div>

          <div className="space-y-2.5 pb-1">
            <div className="mx-auto inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md text-[10px]">
              <Search className="w-2.5 h-2.5" />
              <span>Search</span>
            </div>
            <div className="rounded-3xl bg-white/22 backdrop-blur-lg border border-white/25 px-3 py-2.5 flex items-center justify-between">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="w-10 h-10 rounded-[12px] bg-white/35 border border-white/20" />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
