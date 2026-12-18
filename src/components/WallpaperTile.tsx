import { Download, Heart } from "lucide-react";
import type { WallpaperItem } from "../types/wallpaper";
import { WallpaperCanvasView } from "./WallpaperCanvasView";

interface WallpaperTileProps {
  item: WallpaperItem;
  isSaved: boolean;
  onOpen: (item: WallpaperItem) => void;
  onToggleSave: (item: WallpaperItem) => void;
  onQuickDownload: (item: WallpaperItem) => void;
  compact?: boolean;
}

export function WallpaperTile({
  item,
  isSaved,
  onOpen,
  onToggleSave,
  onQuickDownload,
  compact = false,
}: WallpaperTileProps) {
  const isWide = item.nativeWidth > item.nativeHeight;
  const aspectClass = compact
    ? "aspect-[9/16]"
    : isWide
      ? "aspect-[16/10]"
      : "aspect-[9/16]";

  const useFastImg =
    Boolean(item.backdropUrl) &&
    !item.showText &&
    (!item.adjustments ||
      (item.adjustments.zoom === 1 &&
        item.adjustments.blur === 0 &&
        item.adjustments.brightness === 1 &&
        item.adjustments.contrast === 1 &&
        item.adjustments.saturation === 1));

  return (
    <article className="group flex flex-col gap-2">
      <div
        className={`relative w-full ${aspectClass} rounded-2xl overflow-hidden bg-zinc-200 dark:bg-zinc-900 cursor-pointer`}
      >
        <button
          type="button"
          onClick={() => onOpen(item)}
          className="block w-full h-full focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
          aria-label={`Inspect ${item.title}`}
        >
          {useFastImg ? (
            <img
              src={item.backdropUrl}
              alt={item.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.03]">
              <WallpaperCanvasView
                item={item}
                targetWidth={isWide ? 640 : 380}
                targetHeight={isWide ? 400 : 675}
              />
            </div>
          )}
        </button>

        {/* Subtle bottom scrim only on hover/desktop for crisp legibility */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/55 via-black/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

        {/* Quick actions: minimum 40px touch hitbox */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave(item);
            }}
            aria-label={isSaved ? `Remove ${item.title} from saved` : `Save ${item.title}`}
            className={`w-10 h-10 rounded-full backdrop-blur-md flex items-center justify-center transition-colors ${
              isSaved
                ? "bg-white text-rose-600 shadow-sm"
                : "bg-black/35 text-white hover:bg-black/55"
            }`}
          >
            <Heart className={`w-4 h-4 ${isSaved ? "fill-current" : ""}`} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickDownload(item);
            }}
            aria-label={`Download ${item.title}`}
            className="w-10 h-10 rounded-full bg-black/35 backdrop-blur-md text-white hover:bg-black/55 flex items-center justify-center transition-colors"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>

        {/* Quiet provenance label on hover */}
        <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-medium text-white/95 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <span className="truncate">{item.creator}</span>
          <span className="font-mono tabular-nums shrink-0 ml-2">
            {item.nativeWidth}×{item.nativeHeight}
          </span>
        </div>
      </div>

      {/* Minimal unboxed metadata — wallpaper remains the hero */}
      <div className="px-0.5 flex items-baseline justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpen(item)}
          className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate hover:underline underline-offset-4 text-left"
        >
          {item.title}
        </button>
        <span className="text-[11px] text-zinc-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
          {item.category}
        </span>
      </div>
    </article>
  );
}
