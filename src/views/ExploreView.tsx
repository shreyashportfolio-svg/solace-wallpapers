import { useEffect, useMemo, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import type { CuratedCollection, WallpaperCategory, WallpaperItem } from "../types/wallpaper";
import { WALLPAPER_CATEGORIES } from "../data/catalog";
import { WallpaperTile } from "../components/WallpaperTile";

interface ExploreViewProps {
  items: WallpaperItem[];
  collections: CuratedCollection[];
  savedIds: Set<string>;
  initialCategory: WallpaperCategory | "All";
  initialCollectionSlug: string | null;
  onClearExternalFilter: () => void;
  onOpenWallpaper: (item: WallpaperItem) => void;
  onToggleSave: (item: WallpaperItem) => void;
  onQuickDownload: (item: WallpaperItem) => void;
}

const EXAMPLE_QUERIES = [
  "Minimal beige wallpaper",
  "Dark wallpaper with a lonely moon",
  "Mountains with cinematic lighting",
  "Black and white architectural photography",
  "Something peaceful and calming",
  "Motivational wallpaper without looking cheesy",
];

export function ExploreView({
  items,
  collections,
  savedIds,
  initialCategory,
  initialCollectionSlug,
  onClearExternalFilter,
  onOpenWallpaper,
  onToggleSave,
  onQuickDownload,
}: ExploreViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<WallpaperCategory | "All">(initialCategory);
  const [collectionSlug, setCollectionSlug] = useState<string | null>(initialCollectionSlug);
  const [queryText, setQueryText] = useState("");
  const [activeSearchLabel, setActiveSearchLabel] = useState("");
  const [semanticIds, setSemanticIds] = useState<string[] | null>(null);
  const [searchMode, setSearchMode] = useState<"none" | "semantic" | "keyword">("none");
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    setSelectedCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    setCollectionSlug(initialCollectionSlug);
  }, [initialCollectionSlug]);

  const activeCollection = useMemo(
    () => collections.find((c) => c.slug === collectionSlug) ?? null,
    [collections, collectionSlug]
  );

  const runSemanticSearch = async (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      setSemanticIds(null);
      setActiveSearchLabel("");
      setSearchMode("none");
      return;
    }

    setQueryText(trimmed);
    setSearching(true);
    setCollectionSlug(null);
    setSelectedCategory("All");
    try {
      const response = await fetch("/api/search/semantic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: trimmed,
          items: items.map((w) => ({
            id: w.id,
            title: w.title,
            category: w.category,
            description: w.description,
            tags: w.tags,
            dominantColors: w.dominantColors,
            tone: w.tone,
            showText: w.showText,
          })),
        }),
      });
      const data = await response.json();
      setSemanticIds(Array.isArray(data.matchedIds) ? data.matchedIds : []);
      setActiveSearchLabel(data.intent || trimmed);
      setSearchMode(data.mode === "semantic" ? "semantic" : "keyword");
    } catch {
      const tokens = trimmed.toLowerCase().split(/\s+/);
      const localMatches = items
        .filter((w) => {
          const hay = `${w.title} ${w.category} ${w.description} ${w.tags.join(" ")} ${w.dominantColors.join(" ")}`.toLowerCase();
          return tokens.some((t) => hay.includes(t));
        })
        .map((w) => w.id);
      setSemanticIds(localMatches);
      setActiveSearchLabel("Keyword match");
      setSearchMode("keyword");
    } finally {
      setSearching(false);
    }
  };

  const clearAll = () => {
    setQueryText("");
    setSemanticIds(null);
    setActiveSearchLabel("");
    setSearchMode("none");
    setSelectedCategory("All");
    setCollectionSlug(null);
    onClearExternalFilter();
  };

  const filteredItems = useMemo(() => {
    if (semanticIds !== null) {
      const map = new Map(items.map((w) => [w.id, w]));
      return semanticIds
        .map((id) => map.get(id))
        .filter((w): w is WallpaperItem => Boolean(w));
    }

    let list = items;
    if (collectionSlug) {
      list = list.filter((w) => w.collectionSlugs.includes(collectionSlug));
    }
    if (selectedCategory !== "All") {
      list = list.filter(
        (w) =>
          w.category === selectedCategory ||
          w.tags.some((t) => t.toLowerCase().includes(selectedCategory.toLowerCase().split(" ")[0]))
      );
    }
    return list;
  }, [items, semanticIds, collectionSlug, selectedCategory]);

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 pt-5 pb-28 lg:pb-24 space-y-6">
      <div className="space-y-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-zinc-950 dark:text-white">
            Explore
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Search by feeling, lighting, colour, or browse 17 curated aesthetics
          </p>
        </div>

        {/* Natural-language Search Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSemanticSearch(queryText);
          }}
          className="relative max-w-2xl"
        >
          <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Try “dark wallpaper with a lonely moon” or “minimal beige”..."
            className="w-full h-12 pl-11 pr-24 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-[#1D4ED8] transition-colors"
          />
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {(queryText || semanticIds !== null) && (
              <button
                type="button"
                onClick={clearAll}
                aria-label="Clear search"
                className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-800 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              disabled={searching}
              className="px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-medium disabled:opacity-60"
            >
              {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Search"}
            </button>
          </div>
        </form>

        {/* Quiet natural-language prompt suggestions */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {EXAMPLE_QUERIES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => runSemanticSearch(example)}
              className="shrink-0 px-3 py-1.5 rounded-full text-xs text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap"
            >
              {example}
            </button>
          ))}
        </div>
      </div>

      {/* 17 Categories Scrollable Strip */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-1 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        {(["All", ...WALLPAPER_CATEGORIES] as const).map((cat) => {
          const active = selectedCategory === cat && !collectionSlug && semanticIds === null;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCategory(cat);
                setCollectionSlug(null);
                setSemanticIds(null);
                setActiveSearchLabel("");
                setSearchMode("none");
              }}
              className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Active Collection Banner */}
      {activeCollection && (
        <div className="rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Collection</p>
            <h2 className="font-display text-2xl font-normal text-zinc-950 dark:text-white mt-0.5">
              {activeCollection.title}
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              {activeCollection.description}
            </p>
          </div>
          <button
            type="button"
            onClick={clearAll}
            className="shrink-0 px-3.5 py-2 rounded-full border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white"
          >
            All wallpapers
          </button>
        </div>
      )}

      {/* Search Intent Feedback */}
      {semanticIds !== null && (
        <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <span>
            {filteredItems.length} {filteredItems.length === 1 ? "result" : "results"}
            {activeSearchLabel ? ` · ${activeSearchLabel}` : ""}
            {searchMode === "semantic" ? " · AI visual intent" : ""}
          </span>
          <button
            type="button"
            onClick={clearAll}
            className="font-medium text-[#1D4ED8] dark:text-[#93C5FD] hover:underline"
          >
            Reset
          </button>
        </div>
      )}

      {/* Results Grid */}
      {filteredItems.length === 0 ? (
        <div className="py-20 text-center space-y-3">
          <p className="font-display text-2xl text-zinc-900 dark:text-zinc-100">
            No exact matches yet
          </p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Try a broader mood like &ldquo;calm&rdquo;, &ldquo;dark&rdquo;, or &ldquo;beige&rdquo;, or clear filters to view the full library.
          </p>
          <button
            type="button"
            onClick={clearAll}
            className="mt-2 px-5 py-2.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-medium"
          >
            Show all wallpapers
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {filteredItems.map((item) => (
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
      )}
    </div>
  );
}
