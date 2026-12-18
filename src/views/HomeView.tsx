import { ArrowRight, Check, Download, Heart, Share2 } from "lucide-react";
import { useState } from "react";
import type { CuratedCollection, WallpaperCategory, WallpaperItem } from "../types/wallpaper";
import { WallpaperTile } from "../components/WallpaperTile";
import { WallpaperCanvasView } from "../components/WallpaperCanvasView";

interface HomeViewProps {
  dailyFrame: WallpaperItem;
  forYouItems: WallpaperItem[];
  trendingItems: WallpaperItem[];
  recentItems: WallpaperItem[];
  allItems: WallpaperItem[];
  collections: CuratedCollection[];
  savedIds: Set<string>;
  onOpenWallpaper: (item: WallpaperItem) => void;
  onToggleSave: (item: WallpaperItem) => void;
  onQuickDownload: (item: WallpaperItem) => void;
  onSelectCollection: (slug: string) => void;
  onSelectCategory: (category: WallpaperCategory) => void;
  onOpenCreate: () => void;
}

export function HomeView({
  dailyFrame,
  forYouItems,
  trendingItems,
  recentItems,
  allItems,
  collections,
  savedIds,
  onOpenWallpaper,
  onToggleSave,
  onQuickDownload,
  onSelectCollection,
  onSelectCategory,
  onOpenCreate,
}: HomeViewProps) {
  const [sharedDaily, setSharedDaily] = useState(false);

  const handleShareDaily = async () => {
    const text = `${dailyFrame.title} — Today's Daily Frame on Solace`;
    if (navigator.share) {
      try {
        await navigator.share({ title: dailyFrame.title, text });
        return;
      } catch {
        // Fallback copy
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setSharedDaily(true);
      setTimeout(() => setSharedDaily(false), 1800);
    } catch {
      // Ignore
    }
  };

  const shelves: { title: string; subtitle: string; category: WallpaperCategory; items: WallpaperItem[] }[] = [
    {
      title: "Minimalist",
      subtitle: "Quiet surfaces and generous negative space",
      category: "Minimal",
      items: allItems.filter((w) => w.category === "Minimal" || w.tags.includes("minimal")).slice(0, 4),
    },
    {
      title: "After Dark",
      subtitle: "Low-glare OLED compositions",
      category: "Dark & Moody",
      items: allItems.filter((w) => w.tone === "dark").slice(0, 4),
    },
    {
      title: "Nature & Landscapes",
      subtitle: "Horizons, valleys, water, and cedar mist",
      category: "Nature",
      items: allItems.filter((w) =>
        ["Nature", "Mountains & Landscapes", "Ocean & Beaches", "Botanical"].includes(w.category)
      ).slice(0, 4),
    },
    {
      title: "Architecture & Light",
      subtitle: "Sculptural shadow, stone, and concrete",
      category: "Architecture",
      items: allItems.filter((w) =>
        ["Architecture", "Monochrome", "Geometric Art"].includes(w.category)
      ).slice(0, 4),
    },
    {
      title: "Typography & Words",
      subtitle: "Honest reminders without visual noise",
      category: "Positive Affirmations",
      items: allItems.filter((w) =>
        w.category === "Positive Affirmations" || w.category === "Typography" || w.showText
      ).slice(0, 4),
    },
  ];

  const isDailySaved = savedIds.has(dailyFrame.id);

  return (
    <div className="space-y-12 pb-28 lg:pb-24">
      {/* THE DAILY FRAME — Edge-to-edge Featured Hero */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 pt-4">
        <div className="relative w-full min-h-[460px] sm:min-h-[520px] rounded-3xl overflow-hidden bg-zinc-950 grid grid-cols-1 lg:grid-cols-12">
          {/* Background Imagery */}
          <div className="absolute inset-0">
            {dailyFrame.backdropUrl && !dailyFrame.showText ? (
              <img
                src={dailyFrame.backdropUrl}
                alt={dailyFrame.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <WallpaperCanvasView item={dailyFrame} targetWidth={1200} targetHeight={700} />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/15 lg:bg-gradient-to-r lg:from-black/80 lg:via-black/35 lg:to-transparent" />
          </div>

          {/* Left Editorial Overlay */}
          <div className="relative z-10 lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-end lg:justify-between text-white min-h-[460px] sm:min-h-[520px]">
            <div className="flex items-center gap-2 text-xs font-medium text-white/80">
              <span>The Daily Frame</span>
              <span aria-hidden="true">·</span>
              <span>December 18</span>
            </div>

            <div className="mt-auto space-y-4 max-w-xl">
              <h1 className="font-display text-3xl sm:text-5xl font-normal tracking-tight leading-[1.08] text-balance">
                {dailyFrame.title}
              </h1>
              <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-md">
                {dailyFrame.description}
              </p>

              <div className="flex items-center gap-2 text-xs text-white/65">
                <span>{dailyFrame.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {dailyFrame.nativeWidth}×{dailyFrame.nativeHeight}
                </span>
                <span aria-hidden="true">·</span>
                <span>{dailyFrame.creator}</span>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenWallpaper(dailyFrame)}
                  className="px-5 py-2.5 rounded-full bg-white text-zinc-950 text-sm font-medium hover:bg-zinc-100 transition-colors whitespace-nowrap"
                >
                  Preview &amp; Download
                </button>

                <button
                  type="button"
                  onClick={() => onToggleSave(dailyFrame)}
                  className={`w-11 h-11 rounded-full backdrop-blur-md border border-white/20 flex items-center justify-center transition-colors ${
                    isDailySaved ? "bg-white text-rose-600" : "bg-white/15 text-white hover:bg-white/25"
                  }`}
                  aria-label={isDailySaved ? "Remove Daily Frame from saved" : "Save Daily Frame"}
                >
                  <Heart className={`w-4 h-4 ${isDailySaved ? "fill-current" : ""}`} />
                </button>

                <button
                  type="button"
                  onClick={handleShareDaily}
                  className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition-colors"
                  aria-label="Share Daily Frame"
                >
                  {sharedDaily ? <Check className="w-4 h-4 text-emerald-300" /> : <Share2 className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => onSelectCategory(dailyFrame.category)}
                  className="text-xs font-medium text-white/85 hover:text-white underline underline-offset-4 decoration-white/40 ml-1 whitespace-nowrap"
                >
                  Explore similar
                </button>
              </div>
            </div>
          </div>

          {/* Right crisp phone-frame inset preview on desktop */}
          <div className="hidden lg:flex relative z-10 lg:col-span-5 items-center justify-end p-10">
            <button
              type="button"
              onClick={() => onOpenWallpaper(dailyFrame)}
              className="w-[228px] aspect-[9/19] rounded-[30px] overflow-hidden border-[6px] border-white/20 shadow-2xl transition-transform duration-300 hover:-translate-y-1 bg-black"
            >
              <WallpaperCanvasView item={dailyFrame} targetWidth={420} targetHeight={886} overlayMode="lock" />
            </button>
          </div>
        </div>
      </section>

      {/* Handpicked Collections */}
      <section className="space-y-4">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 flex items-baseline justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-normal tracking-tight text-zinc-950 dark:text-white">
              Handpicked collections
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Curated mood editions designed with cohesive light and colour
            </p>
          </div>
        </div>

        <div className="flex gap-4 overflow-x-auto no-scrollbar px-4 sm:px-6 max-w-[1380px] mx-auto snap-x">
          {collections.map((col) => (
            <button
              key={col.slug}
              type="button"
              onClick={() => onSelectCollection(col.slug)}
              className="group relative snap-start shrink-0 w-[235px] sm:w-[270px] aspect-[4/3] rounded-2xl overflow-hidden text-left bg-zinc-900"
            >
              {col.coverUrl ? (
                <img
                  src={col.coverUrl}
                  alt={col.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <div
                  className="w-full h-full"
                  style={{
                    background: `linear-gradient(145deg, ${col.accentHex}, #09090B)`,
                  }}
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                <p className="font-display text-lg leading-tight">{col.title}</p>
                <p className="text-[11px] text-white/75 mt-1 truncate">{col.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Personalized For You */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-normal tracking-tight text-zinc-950 dark:text-white">
              Selected for you
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Shaped quietly by your taste, saves, and colour preferences
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#1D4ED8] dark:text-[#93C5FD] hover:underline underline-offset-4 whitespace-nowrap"
          >
            <span>Create your own</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {forYouItems.slice(0, 8).map((item) => (
            <WallpaperTile
              key={item.id}
              item={item}
              compact
              isSaved={savedIds.has(item.id)}
              onOpen={onOpenWallpaper}
              onToggleSave={onToggleSave}
              onQuickDownload={onQuickDownload}
            />
          ))}
        </div>
      </section>

      {/* Trending Wallpapers */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 space-y-5">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-2xl sm:text-3xl font-normal tracking-tight text-zinc-950 dark:text-white">
            Trending now
          </h2>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Most saved this week
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {trendingItems.slice(0, 4).map((item) => (
            <WallpaperTile
              key={item.id}
              item={item}
              compact
              isSaved={savedIds.has(item.id)}
              onOpen={onOpenWallpaper}
              onToggleSave={onToggleSave}
              onQuickDownload={onQuickDownload}
            />
          ))}
        </div>
      </section>

      {/* Recently Added */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6 space-y-5">
        <h2 className="font-display text-2xl sm:text-3xl font-normal tracking-tight text-zinc-950 dark:text-white">
          Recently added
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {recentItems.slice(0, 4).map((item) => (
            <WallpaperTile
              key={item.id}
              item={item}
              compact
              isSaved={savedIds.has(item.id)}
              onOpen={onOpenWallpaper}
              onToggleSave={onToggleSave}
              onQuickDownload={onQuickDownload}
            />
          ))}
        </div>
      </section>

      {/* Curated Category Shelves */}
      {shelves.map((shelf) =>
        shelf.items.length > 0 ? (
          <section
            key={shelf.title}
            className="max-w-[1380px] mx-auto px-4 sm:px-6 space-y-5"
          >
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-normal tracking-tight text-zinc-950 dark:text-white">
                  {shelf.title}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {shelf.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategory(shelf.category)}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white whitespace-nowrap"
              >
                <span>See all</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {shelf.items.map((item) => (
                <WallpaperTile
                  key={item.id}
                  item={item}
                  compact
                  isSaved={savedIds.has(item.id)}
                  onOpen={onOpenWallpaper}
                  onToggleSave={onToggleSave}
                  onQuickDownload={onQuickDownload}
                />
              ))}
            </div>
          </section>
        ) : null
      )}

      {/* Subtle AI Studio Invitation */}
      <section className="max-w-[1380px] mx-auto px-4 sm:px-6">
        <div className="rounded-3xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-8 sm:p-12 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Solace Studio
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-normal text-zinc-950 dark:text-white">
              Imagine a screen that feels unmistakably yours.
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Choose a feeling, aesthetic, and colour palette—keep it purely visual or add a quiet line of encouragement.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCreate}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Download className="w-4 h-4 hidden" />
            <span>Open Studio</span>
          </button>
        </div>
      </section>
    </div>
  );
}
