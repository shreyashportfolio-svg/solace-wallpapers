import { useState } from "react";
import {
  Check,
  Download,
  Heart,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import {
  AFFIRMATION_INTENTIONS,
  COLOR_PRESETS,
  INITIAL_WALLPAPERS,
  STUDIO_AESTHETICS,
  STUDIO_GOALS,
} from "../data/catalog";
import {
  DEFAULT_ADJUSTMENTS,
  type ProviderStatus,
  type StudioAesthetic,
  type StudioGoal,
  type TextPreference,
  type VisualMotif,
  type WallpaperItem,
} from "../types/wallpaper";
import { WallpaperCanvasView } from "../components/WallpaperCanvasView";

interface CreateViewProps {
  providerStatus: ProviderStatus | null;
  creations: WallpaperItem[];
  savedIds: Set<string>;
  onCreated: (items: WallpaperItem[]) => void;
  onOpenWallpaper: (item: WallpaperItem) => void;
  onToggleSave: (item: WallpaperItem) => void;
  onQuickDownload: (item: WallpaperItem) => void;
}

const MOTIF_CYCLE: VisualMotif[] = [
  "horizon",
  "orbit",
  "arches",
  "waves",
  "botanical",
  "prism",
  "eclipse",
  "monolith",
  "zen-ripples",
  "aurora",
];

export function CreateView({
  providerStatus,
  creations,
  savedIds,
  onCreated,
  onOpenWallpaper,
  onToggleSave,
  onQuickDownload,
}: CreateViewProps) {
  const [goal, setGoal] = useState<StudioGoal>("Peace and calm");
  const [aesthetic, setAesthetic] = useState<StudioAesthetic>("Minimalist");
  const [selectedColors, setSelectedColors] = useState<string[]>(["warm-beige", "off-white"]);
  const [customHex, setCustomHex] = useState<string>("#C9B8A3");
  const [useCustomHex, setUseCustomHex] = useState<boolean>(false);
  const [customPrompt, setCustomPrompt] = useState<string>("");
  const [textPref, setTextPref] = useState<TextPreference>("no-text");
  const [customText, setCustomText] = useState<string>("");
  const [aspectRatio, setAspectRatio] = useState<"9:16" | "16:9">("9:16");

  const [generating, setGenerating] = useState(false);
  const [remixingId, setRemixingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [latestVariations, setLatestVariations] = useState<WallpaperItem[]>([]);

  const toggleColor = (id: string) => {
    setSelectedColors((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((c) => c !== id)
          : prev
        : [...prev.slice(-2), id]
    );
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setErrorMsg(null);
    const colorNames = selectedColors.map(
      (id) => COLOR_PRESETS.find((p) => p.id === id)?.label || id
    );
    if (useCustomHex && customHex) colorNames.push(customHex);

    try {
      const response = await fetch("/api/studio/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal,
          aesthetic,
          colors: colorNames,
          customPrompt,
          textPreference: textPref,
          customText,
          aspectRatio,
          variationCount: 3,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to generate wallpapers right now.");
      }

      const now = Date.now();
      const built: WallpaperItem[] = (data.variations || []).map(
        (v: {
          title: string;
          description: string;
          category: string;
          tags?: string[];
          dominantColors?: string[];
          tone?: "light" | "dark";
          affirmation?: string;
          subtext?: string;
          showText?: boolean;
          suggestedBackdropId?: string;
          artRecipe: WallpaperItem["artRecipe"];
        }, idx: number) => {
          const matchedPhoto =
            v.suggestedBackdropId && aesthetic === "Fine-art photography"
              ? INITIAL_WALLPAPERS.find((w) => w.id === v.suggestedBackdropId)
              : undefined;

          return {
            id: `gen-${now}-${idx}`,
            title: v.title || `Studio Study ${idx + 1}`,
            description: v.description || `${aesthetic} composition inspired by ${goal.toLowerCase()}.`,
            category: (v.category as WallpaperItem["category"]) || "Minimal",
            tags: Array.isArray(v.tags) ? v.tags : [],
            collectionSlugs: [],
            sourceType: matchedPhoto ? "curated-photo" : "procedural",
            creator: matchedPhoto ? "Solace Archive (Curated)" : "Solace AI Art Direction",
            license: "Personal Use",
            aspectRatio,
            nativeWidth: aspectRatio === "16:9" ? 2560 : 1179,
            nativeHeight: aspectRatio === "16:9" ? 1440 : 2556,
            backdropUrl: matchedPhoto?.backdropUrl,
            affirmation: textPref === "no-text" ? "" : v.affirmation || "",
            subtext: textPref === "no-text" ? "" : v.subtext || "",
            showText: textPref !== "no-text" && Boolean(v.affirmation),
            fontChoice: v.artRecipe?.suggestedFont || "serif",
            textPosition: v.artRecipe?.suggestedPosition || "center",
            tone: v.tone === "dark" ? "dark" : "light",
            dominantColors: Array.isArray(v.dominantColors) ? v.dominantColors : colorNames,
            artRecipe: v.artRecipe,
            adjustments: { ...DEFAULT_ADJUSTMENTS },
            createdAt: new Date().toISOString(),
          };
        }
      );

      setLatestVariations(built);
      onCreated(built);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not reach the Studio generator."
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleCycleMotif = (id: string) => {
    setLatestVariations((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const currIdx = MOTIF_CYCLE.indexOf(item.artRecipe.motif);
        const nextMotif = MOTIF_CYCLE[(currIdx + 1) % MOTIF_CYCLE.length];
        return {
          ...item,
          backdropUrl: undefined,
          sourceType: "procedural",
          artRecipe: {
            ...item.artRecipe,
            motif: nextMotif,
            gradientAngle: (item.artRecipe.gradientAngle + 28) % 360,
            seed: (item.artRecipe.seed || 1) + 1,
          },
        };
      })
    );
  };

  const handleToggleItemText = (id: string) => {
    setLatestVariations((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, showText: !item.showText } : item
      )
    );
  };

  const handleRemixLine = async (item: WallpaperItem) => {
    setRemixingId(item.id);
    try {
      const response = await fetch("/api/affirmations/remix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intention: AFFIRMATION_INTENTIONS[0],
          personalNote: customPrompt || goal,
          tone: "Grounded",
          currentAffirmation: item.affirmation,
        }),
      });
      const data = await response.json();
      if (response.ok && data.affirmation) {
        setLatestVariations((prev) =>
          prev.map((v) =>
            v.id === item.id
              ? {
                  ...v,
                  affirmation: data.affirmation,
                  subtext: data.subtext || v.subtext,
                  showText: true,
                }
              : v
          )
        );
      }
    } finally {
      setRemixingId(null);
    }
  };

  const displayedResults = latestVariations.length > 0 ? latestVariations : creations.slice(0, 3);

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 pt-5 pb-28 lg:pb-24 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-zinc-950 dark:text-white">
            Create
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Art-direct three original variations shaped around your mood, palette, and screen.
          </p>
        </div>

        {/* Truthful provider note */}
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {providerStatus?.imageProviderConfigured
            ? `Image provider: ${providerStatus.activeImageProvider}`
            : "AI art direction + procedural & curated library (no paid image key active)"}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Guided 6-step Studio Flow */}
        <div className="lg:col-span-5 bg-white dark:bg-[#111113] rounded-3xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-7 space-y-7">
          {/* Step 1 */}
          <div className="space-y-2.5">
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              1. What are you looking for?
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {STUDIO_GOALS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGoal(g)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    goal === g
                      ? "bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-950 dark:border-white"
                      : "border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:border-zinc-400"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Step 2 */}
          <div className="space-y-2.5">
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              2. Select a visual aesthetic
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {STUDIO_AESTHETICS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAesthetic(a)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    aesthetic === a
                      ? "bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-950 dark:border-white"
                      : "border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:border-zinc-400"
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          {/* Step 3 */}
          <div className="space-y-2.5">
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              3. Select colours (up to 3)
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {COLOR_PRESETS.map((c) => {
                const active = selectedColors.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleColor(c.id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${
                      active
                        ? "border-[#1D4ED8] bg-[#1D4ED8]/8 text-[#1D4ED8] dark:text-[#93C5FD]"
                        : "border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400"
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full shrink-0 border border-black/10"
                      style={{ background: `linear-gradient(135deg, ${c.swatch}, ${c.secondary})` }}
                    />
                    <span className="truncate flex-1 text-left">{c.label}</span>
                    {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useCustomHex}
                  onChange={(e) => setUseCustomHex(e.target.checked)}
                  className="accent-[#1D4ED8]"
                />
                <span>Include custom colour</span>
              </label>
              {useCustomHex && (
                <input
                  type="color"
                  value={customHex}
                  onChange={(e) => setCustomHex(e.target.value)}
                  className="w-8 h-7 rounded cursor-pointer border-0 bg-transparent"
                  aria-label="Custom colour picker"
                />
              )}
            </div>
          </div>

          {/* Step 4 */}
          <div className="space-y-2">
            <label
              htmlFor="studio-prompt"
              className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100"
            >
              4. Describe the wallpaper you imagine (optional)
            </label>
            <textarea
              id="studio-prompt"
              rows={2}
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="e.g., A dark minimalist wallpaper with a tiny glowing moon..."
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          {/* Step 5 */}
          <div className="space-y-2.5">
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              5. Text preference
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "no-text", label: "No text" },
                  { id: "short-affirmation", label: "Short affirmation" },
                  { id: "motivational-quote", label: "Motivational line" },
                  { id: "personal-affirmation", label: "Personal affirmation" },
                  { id: "custom-text", label: "Custom text" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTextPref(t.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    textPref === t.id
                      ? "bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-950 dark:border-white"
                      : "border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {textPref === "custom-text" && (
              <input
                type="text"
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="Type your exact words..."
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-zinc-900 px-3.5 py-2 text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            )}
          </div>

          {/* Format Toggle */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Screen format
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900">
              {(["9:16", "16:9"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setAspectRatio(r)}
                  className={`py-2 rounded-lg text-xs font-medium transition-colors ${
                    aspectRatio === r
                      ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs"
                      : "text-zinc-500"
                  }`}
                >
                  {r === "9:16" ? "Phone (Portrait)" : "Desktop (Wide)"}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          {/* Step 6: Generate */}
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="w-full h-12 rounded-2xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Directing 3 variations...</span>
              </>
            ) : (
              <span>6. Generate 3 Variations</span>
            )}
          </button>
        </div>

        {/* Right: Variations Output Canvas */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-normal text-zinc-950 dark:text-white">
              {latestVariations.length > 0 ? "Your new variations" : "Recent studio studies"}
            </h2>
            {latestVariations.length > 0 && (
              <button
                type="button"
                onClick={handleGenerate}
                disabled={generating}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${generating ? "animate-spin" : ""}`} />
                <span>Regenerate</span>
              </button>
            )}
          </div>

          {displayedResults.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-zinc-300 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/40 min-h-[420px] flex flex-col items-center justify-center text-center p-8 space-y-3">
              <p className="font-display text-2xl text-zinc-900 dark:text-zinc-100">
                Three distinct directions appear here
              </p>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md">
                Each generation builds three separate compositions with unique motifs, lighting angles, and balanced colour palettes—purely visual or paired with restrained words.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {displayedResults.map((item) => {
                const isSaved = savedIds.has(item.id);
                return (
                  <article
                    key={item.id}
                    className="flex flex-col gap-2.5 bg-white dark:bg-[#111113] rounded-2xl border border-zinc-200 dark:border-zinc-800 p-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenWallpaper(item)}
                      className={`w-full rounded-xl overflow-hidden bg-zinc-200 dark:bg-zinc-900 ${
                        item.nativeWidth > item.nativeHeight ? "aspect-[16/10]" : "aspect-[9/16]"
                      }`}
                    >
                      <WallpaperCanvasView
                        item={item}
                        targetWidth={item.nativeWidth > item.nativeHeight ? 540 : 380}
                        targetHeight={item.nativeWidth > item.nativeHeight ? 338 : 675}
                      />
                    </button>

                    <div className="px-1 space-y-2">
                      <div>
                        <h3 className="text-sm font-medium text-zinc-950 dark:text-white truncate">
                          {item.title}
                        </h3>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {item.sourceType === "curated-photo"
                            ? "Curated Photo"
                            : `Procedural · ${item.artRecipe.motif}`}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => handleCycleMotif(item.id)}
                          className="px-2 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                        >
                          Composition
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleItemText(item.id)}
                          className="px-2 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                        >
                          {item.showText ? "Hide text" : "Add text"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemixLine(item)}
                          disabled={remixingId === item.id}
                          className="px-2 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                        >
                          {remixingId === item.id ? "..." : "New line"}
                        </button>
                      </div>

                      <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => onOpenWallpaper(item)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] dark:text-[#93C5FD]"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>Customize</span>
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onToggleSave(item)}
                            aria-label="Save variation"
                            className={`w-8 h-8 rounded-full flex items-center justify-center ${
                              isSaved
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                            }`}
                          >
                            <Heart className={`w-3.5 h-3.5 ${isSaved ? "fill-current" : ""}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickDownload(item)}
                            aria-label="Download variation"
                            className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
