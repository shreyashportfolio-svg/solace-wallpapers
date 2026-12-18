import { useEffect, useState } from "react";
import {
  Check,
  Download,
  EyeOff,
  FolderPlus,
  Heart,
  Home as HomeIcon,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Smartphone,
  Type as TypeIcon,
  X,
} from "lucide-react";
import {
  DEFAULT_ADJUSTMENTS,
  type DownloadEntry,
  type DownloadQualityTier,
  type ImageAdjustments,
  type ImageExportFormat,
  type UserCollection,
  type WallpaperItem,
} from "../types/wallpaper";
import { DEVICE_PRESETS } from "../data/catalog";
import {
  formatBytes,
  getExportDimensions,
  renderExportBlob,
  triggerBlobDownload,
} from "../utils/wallpaperCanvas";
import { WallpaperCanvasView, type OverlayMode } from "./WallpaperCanvasView";

interface WallpaperViewerModalProps {
  wallpaper: WallpaperItem | null;
  isSaved: boolean;
  savedCollectionIds: string[];
  userCollections: UserCollection[];
  defaultDevicePresetId: string;
  onClose: () => void;
  onToggleSave: (item: WallpaperItem) => void;
  onAssignCollections: (item: WallpaperItem, collectionIds: string[]) => void;
  onCreateCollection: (name: string) => Promise<UserCollection | null>;
  onDownloadLogged: (entry: Omit<DownloadEntry, "id" | "ownerId" | "createdAt">) => void;
  onSkip: (wallpaperId: string) => void;
  onExploreSimilar: (item: WallpaperItem) => void;
}

type InspectorTab = "export" | "adjust" | "text" | "save";

export function WallpaperViewerModal({
  wallpaper,
  isSaved,
  savedCollectionIds,
  userCollections,
  defaultDevicePresetId,
  onClose,
  onToggleSave,
  onAssignCollections,
  onCreateCollection,
  onDownloadLogged,
  onSkip,
  onExploreSimilar,
}: WallpaperViewerModalProps) {
  const [draft, setDraft] = useState<WallpaperItem | null>(wallpaper);
  const [overlayMode, setOverlayMode] = useState<OverlayMode>("lock");
  const [activeTab, setActiveTab] = useState<InspectorTab>("export");
  const [presetId, setPresetId] = useState<string>(defaultDevicePresetId || "iphone-16-pro");
  const [customW, setCustomW] = useState<number>(1179);
  const [customH, setCustomH] = useState<number>(2556);
  const [format, setFormat] = useState<ImageExportFormat>("png");
  const [qualityTier, setQualityTier] = useState<DownloadQualityTier>("original");
  const [estimatedSize, setEstimatedSize] = useState<number | null>(null);
  const [estimating, setEstimating] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [shareFeedback, setShareFeedback] = useState(false);
  const [newColName, setNewColName] = useState("");
  const [selectedCols, setSelectedCols] = useState<string[]>(savedCollectionIds);

  useEffect(() => {
    setDraft(wallpaper ? { ...wallpaper, adjustments: { ...DEFAULT_ADJUSTMENTS, ...(wallpaper.adjustments ?? {}) } } : null);
    setSelectedCols(savedCollectionIds);
    if (wallpaper) {
      if (wallpaper.nativeWidth > wallpaper.nativeHeight) {
        setPresetId("desktop-qhd");
      } else {
        setPresetId(defaultDevicePresetId || "iphone-16-pro");
      }
    }
  }, [wallpaper, savedCollectionIds, defaultDevicePresetId]);

  useEffect(() => {
    if (!wallpaper) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [wallpaper, onClose]);

  const activePreset = DEVICE_PRESETS.find((p) => p.id === presetId);
  const baseWidth = presetId === "custom" ? Math.max(360, Math.min(4096, customW)) : (activePreset?.width ?? 1179);
  const baseHeight = presetId === "custom" ? Math.max(360, Math.min(4096, customH)) : (activePreset?.height ?? 2556);
  const actualDims = getExportDimensions(baseWidth, baseHeight, qualityTier);

  // Compute true real blob size when export tab is open (debounced)
  useEffect(() => {
    if (!draft || activeTab !== "export") return;
    let cancelled = false;
    setEstimating(true);
    const timer = setTimeout(async () => {
      try {
        const res = await renderExportBlob(draft, baseWidth, baseHeight, format, qualityTier);
        if (!cancelled) {
          setEstimatedSize(res.blob.size);
        }
      } catch {
        if (!cancelled) setEstimatedSize(null);
      } finally {
        if (!cancelled) setEstimating(false);
      }
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [draft, activeTab, baseWidth, baseHeight, format, qualityTier]);

  if (!draft) return null;

  const adj: ImageAdjustments = { ...DEFAULT_ADJUSTMENTS, ...(draft.adjustments ?? {}) };

  const updateAdj = (patch: Partial<ImageAdjustments>) => {
    setDraft((prev) =>
      prev ? { ...prev, adjustments: { ...DEFAULT_ADJUSTMENTS, ...(prev.adjustments ?? {}), ...patch } } : prev
    );
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const { blob, width, height } = await renderExportBlob(
        draft,
        baseWidth,
        baseHeight,
        format,
        qualityTier
      );
      triggerBlobDownload(blob, draft.title, width, height, format);
      onDownloadLogged({
        wallpaperId: draft.id,
        title: draft.title,
        category: draft.category,
        sourceType: draft.sourceType,
        width,
        height,
        format,
        qualityTier,
        fileSizeBytes: blob.size,
        deviceLabel: presetId === "custom" ? `Custom ${width}×${height}` : (activePreset?.label ?? "Device"),
      });
    } finally {
      setDownloading(false);
    }
  };

  const handleShare = async () => {
    const shareText = draft.showText && draft.affirmation
      ? `${draft.title} — "${draft.affirmation}" via Solace`
      : `${draft.title} via Solace`;
    if (navigator.share) {
      try {
        await navigator.share({ title: draft.title, text: shareText });
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setShareFeedback(true);
      setTimeout(() => setShareFeedback(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleAddCollection = async () => {
    if (!newColName.trim()) return;
    const created = await onCreateCollection(newColName.trim());
    if (created) {
      const next = Array.from(new Set([...selectedCols, created.id]));
      setSelectedCols(next);
      onAssignCollections(draft, next);
      setNewColName("");
    }
  };

  const toggleCol = (colId: string) => {
    const next = selectedCols.includes(colId)
      ? selectedCols.filter((c) => c !== colId)
      : [...selectedCols, colId];
    setSelectedCols(next);
    onAssignCollections(draft, next);
  };

  const isPortraitExport = actualDims.height >= actualDims.width;
  const sourceLabel =
    draft.sourceType === "ai-generated"
      ? "AI Generated"
      : draft.sourceType === "curated-photo"
        ? "Curated Photography"
        : "Procedural Artwork";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/80 backdrop-blur-md lg:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={draft.title}
      onClick={onClose}
    >
      <div
        className="relative w-full lg:max-w-6xl h-[94vh] lg:h-[88vh] bg-[#FAFAFA] dark:bg-[#0C0C0E] text-zinc-900 dark:text-zinc-100 rounded-t-3xl lg:rounded-3xl overflow-hidden flex flex-col lg:grid lg:grid-cols-12 shadow-2xl border border-zinc-200 dark:border-zinc-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close preview"
          className="absolute top-3.5 right-3.5 z-20 w-10 h-10 rounded-full bg-white/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 flex items-center justify-center backdrop-blur-md hover:scale-105 transition-transform"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left: Live Accurate Device Preview Stage */}
        <div className="lg:col-span-7 bg-[#ECECEF] dark:bg-[#060607] flex flex-col items-center justify-center p-5 lg:p-8 min-h-[42vh] lg:min-h-0 relative overflow-hidden">
          <div
            className={
              isPortraitExport
                ? "h-[36vh] lg:h-[68vh] rounded-[30px] overflow-hidden border-[6px] border-zinc-900 dark:border-zinc-800 shadow-2xl bg-black"
                : "w-full max-w-[560px] rounded-xl overflow-hidden border-[4px] border-zinc-900 dark:border-zinc-800 shadow-2xl bg-black"
            }
            style={{
              aspectRatio: `${actualDims.width} / ${actualDims.height}`,
            }}
          >
            <WallpaperCanvasView
              item={draft}
              targetWidth={Math.min(720, actualDims.width)}
              targetHeight={Math.min(1280, Math.round(Math.min(720, actualDims.width) * (actualDims.height / actualDims.width)))}
              overlayMode={isPortraitExport ? overlayMode : "none"}
            />
          </div>

          {/* Preview Mode Switcher */}
          <div className="mt-4 flex items-center gap-1 p-1 rounded-full bg-white/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 shadow-sm">
            {(
              [
                { id: "none", label: "Full Art" },
                { id: "lock", label: "Lock Screen" },
                { id: "home", label: "Home Screen" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setOverlayMode(m.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                  overlayMode === m.id
                    ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Inspector & Export Controls */}
        <div className="lg:col-span-5 flex flex-col min-h-0 flex-1 border-t lg:border-t-0 lg:border-l border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113]">
          {/* Header Meta */}
          <div className="px-5 pt-5 pb-4 pr-14 border-b border-zinc-100 dark:border-zinc-800/80">
            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <span>{draft.category}</span>
              <span aria-hidden="true">·</span>
              <span>{sourceLabel}</span>
            </div>
            <h2 className="mt-1 font-display text-2xl font-normal tracking-tight text-zinc-950 dark:text-white truncate">
              {draft.title}
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2">
              {draft.description || `By ${draft.creator} · ${draft.license}`}
            </p>

            {/* Quick Icon Actions */}
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-medium">
              <button
                type="button"
                onClick={() => onToggleSave(draft)}
                className={`inline-flex items-center gap-1.5 transition-colors ${
                  isSaved ? "text-rose-600 dark:text-rose-400" : "text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white"
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isSaved ? "fill-current" : ""}`} />
                <span>{isSaved ? "Saved" : "Save"}</span>
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white"
              >
                {shareFeedback ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{shareFeedback ? "Copied" : "Share"}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onExploreSimilar(draft);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white"
              >
                <HomeIcon className="w-3.5 h-3.5" />
                <span>Similar</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSkip(draft.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Less like this</span>
              </button>
            </div>
          </div>

          {/* Inspector Segmented Tabs */}
          <div className="px-5 pt-3">
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900">
              {(
                [
                  { id: "export", label: "Device", icon: Smartphone },
                  { id: "adjust", label: "Adjust", icon: SlidersHorizontal },
                  { id: "text", label: "Words", icon: TypeIcon },
                  { id: "save", label: "Folder", icon: FolderPlus },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    activeTab === id
                      ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Tab Panels */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            {activeTab === "export" && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                    Target device size
                  </label>
                  <select
                    value={presetId}
                    onChange={(e) => setPresetId(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#1D4ED8]"
                  >
                    {DEVICE_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label} — {p.width} × {p.height} ({p.aspectLabel})
                      </option>
                    ))}
                    <option value="custom">Custom resolution...</option>
                  </select>

                  {presetId === "custom" && (
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <label className="block text-xs text-zinc-500">
                        Width (px)
                        <input
                          type="number"
                          min={360}
                          max={4096}
                          value={customW}
                          onChange={(e) => setCustomW(Number(e.target.value))}
                          className="mt-1 w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3 py-2 text-sm font-mono tabular-nums"
                        />
                      </label>
                      <label className="block text-xs text-zinc-500">
                        Height (px)
                        <input
                          type="number"
                          min={360}
                          max={4096}
                          value={customH}
                          onChange={(e) => setCustomH(Number(e.target.value))}
                          className="mt-1 w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3 py-2 text-sm font-mono tabular-nums"
                        />
                      </label>
                    </div>
                  )}
                </div>

                <div>
                  <span className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                    Quality tier
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-zinc-100 dark:bg-zinc-900 rounded-xl">
                    {(["standard", "high", "original"] as const).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setQualityTier(tier)}
                        className={`py-2 rounded-lg text-xs font-medium capitalize transition-colors ${
                          qualityTier === tier
                            ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs"
                            : "text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        {tier}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                    Image format
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-zinc-100 dark:bg-zinc-900 rounded-xl">
                    {(
                      [
                        { id: "png", label: "PNG Lossless" },
                        { id: "jpeg", label: "JPEG Photo" },
                        { id: "webp", label: "WebP Modern" },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFormat(f.id)}
                        className={`py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          format === f.id
                            ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs"
                            : "text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Truthful Measured Output Specifications */}
                <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                  <div>
                    <p className="text-zinc-500 dark:text-zinc-400">Actual output size</p>
                    <p className="mt-0.5 font-mono font-medium text-zinc-900 dark:text-zinc-100 tabular-nums">
                      {actualDims.width} × {actualDims.height} px · {format.toUpperCase()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-zinc-500 dark:text-zinc-400">Estimated file</p>
                    <p className="mt-0.5 font-mono font-medium text-zinc-900 dark:text-zinc-100 tabular-nums">
                      {estimating ? "Measuring..." : estimatedSize ? formatBytes(estimatedSize) : "—"}
                    </p>
                  </div>
                </div>
              </>
            )}

            {activeTab === "adjust" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Optical crop &amp; tone
                  </span>
                  <button
                    type="button"
                    onClick={() => updateAdj(DEFAULT_ADJUSTMENTS)}
                    className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                </div>

                {(
                  [
                    { key: "zoom", label: "Zoom", min: 1, max: 2.2, step: 0.02, val: adj.zoom, fmt: (v: number) => `${v.toFixed(2)}×` },
                    { key: "panX", label: "Horizontal position", min: -1, max: 1, step: 0.05, val: adj.panX, fmt: (v: number) => `${Math.round(v * 100)}%` },
                    { key: "panY", label: "Vertical position", min: -1, max: 1, step: 0.05, val: adj.panY, fmt: (v: number) => `${Math.round(v * 100)}%` },
                    { key: "blur", label: "Soft blur (home screen)", min: 0, max: 16, step: 1, val: adj.blur, fmt: (v: number) => `${v}px` },
                    { key: "brightness", label: "Brightness", min: 0.65, max: 1.35, step: 0.02, val: adj.brightness, fmt: (v: number) => `${Math.round(v * 100)}%` },
                    { key: "contrast", label: "Contrast", min: 0.75, max: 1.35, step: 0.02, val: adj.contrast, fmt: (v: number) => `${Math.round(v * 100)}%` },
                    { key: "saturation", label: "Saturation", min: 0, max: 1.5, step: 0.02, val: adj.saturation, fmt: (v: number) => `${Math.round(v * 100)}%` },
                  ] as const
                ).map((s) => (
                  <label key={s.key} className="block space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-600 dark:text-zinc-400">{s.label}</span>
                      <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                        {s.fmt(s.val)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      value={s.val}
                      onChange={(e) => updateAdj({ [s.key]: Number(e.target.value) })}
                      className="w-full accent-[#1D4ED8]"
                    />
                  </label>
                ))}
              </div>
            )}

            {activeTab === "text" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Overlay words
                  </span>
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, showText: !draft.showText })}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                      draft.showText
                        ? "bg-[#1D4ED8] text-white"
                        : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
                    }`}
                  >
                    {draft.showText ? "Words On" : "Pure Visual"}
                  </button>
                </div>

                {draft.showText && (
                  <>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      Affirmation or note
                      <textarea
                        rows={3}
                        value={draft.affirmation}
                        onChange={(e) => setDraft({ ...draft, affirmation: e.target.value })}
                        placeholder="Write something quiet and meaningful..."
                        className="mt-1.5 w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </label>

                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      Sub-caption (optional)
                      <input
                        type="text"
                        value={draft.subtext}
                        onChange={(e) => setDraft({ ...draft, subtext: e.target.value })}
                        className="mt-1.5 w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3.5 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <span className="block text-xs text-zinc-500 mb-1.5">Typography</span>
                        <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 rounded-lg">
                          {(["serif", "sans", "mono"] as const).map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => setDraft({ ...draft, fontChoice: f })}
                              className={`py-1.5 rounded text-xs font-medium capitalize ${
                                draft.fontChoice === f
                                  ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs"
                                  : "text-zinc-500"
                              }`}
                            >
                              {f}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <span className="block text-xs text-zinc-500 mb-1.5">Placement</span>
                        <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 rounded-lg">
                          {(["upper", "center", "lower"] as const).map((pos) => (
                            <button
                              key={pos}
                              type="button"
                              onClick={() => setDraft({ ...draft, textPosition: pos })}
                              className={`py-1.5 rounded text-xs font-medium capitalize ${
                                draft.textPosition === pos
                                  ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs"
                                  : "text-zinc-500"
                              }`}
                            >
                              {pos}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === "save" && (
              <div className="space-y-4">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Organize this wallpaper into your personal collections.
                </p>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newColName}
                    onChange={(e) => setNewColName(e.target.value)}
                    placeholder="New collection name..."
                    className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3 py-2 text-sm focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <button
                    type="button"
                    onClick={handleAddCollection}
                    className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-medium whitespace-nowrap"
                  >
                    Create
                  </button>
                </div>

                {userCollections.length === 0 ? (
                  <p className="text-xs text-zinc-400 py-4 text-center">
                    Create your first folder above (e.g., &ldquo;Morning&rdquo; or &ldquo;Dark OLED&rdquo;).
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {userCollections.map((col) => {
                      const active = selectedCols.includes(col.id);
                      return (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => toggleCol(col.id)}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm transition-colors ${
                            active
                              ? "border-[#1D4ED8] bg-[#1D4ED8]/5 text-[#1D4ED8] dark:text-[#93C5FD]"
                              : "border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300"
                          }`}
                        >
                          <span className="font-medium truncate">{col.name}</span>
                          {active && <Check className="w-4 h-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Pinned Bottom Export Button */}
          <div className="p-4 lg:p-5 border-t border-zinc-100 dark:border-zinc-800 bg-white dark:bg-[#111113]">
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="w-full h-12 rounded-2xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              <span>
                {downloading
                  ? `Rendering ${actualDims.width}×${actualDims.height}...`
                  : `Download ${actualDims.width}×${actualDims.height} ${format.toUpperCase()}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
