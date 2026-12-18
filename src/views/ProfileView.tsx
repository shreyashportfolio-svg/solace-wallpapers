import { useState } from "react";
import {
  Check,
  LogOut,
  Monitor,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
} from "lucide-react";
import type { User } from "firebase/auth";
import {
  CURATED_COLLECTIONS,
  DEVICE_PRESETS,
  WALLPAPER_CATEGORIES,
} from "../data/catalog";
import type {
  ProviderStatus,
  SourceType,
  UserPreferences,
  WallpaperCategory,
  WallpaperItem,
} from "../types/wallpaper";
import { DEFAULT_ADJUSTMENTS } from "../types/wallpaper";
import { ADMIN_EMAIL } from "../lib/firebase";

interface ProfileViewProps {
  user: User | null;
  prefs: UserPreferences;
  providerStatus: ProviderStatus | null;
  cmsItems: WallpaperItem[];
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onOpenOnboarding: () => void;
  onPublishCmsItem: (item: WallpaperItem, collectionSlug: string) => Promise<void>;
  onDeleteCmsItem: (id: string) => Promise<void>;
}

export function ProfileView({
  user,
  prefs,
  providerStatus,
  cmsItems,
  onSignIn,
  onSignOut,
  onUpdatePrefs,
  onOpenOnboarding,
  onPublishCmsItem,
  onDeleteCmsItem,
}: ProfileViewProps) {
  const isAdmin =
    Boolean(user?.emailVerified) && user?.email?.toLowerCase() === ADMIN_EMAIL;

  // Admin CMS form state
  const [cmsTitle, setCmsTitle] = useState("");
  const [cmsDesc, setCmsDesc] = useState("");
  const [cmsCategory, setCmsCategory] = useState<WallpaperCategory>("Minimal");
  const [cmsCollection, setCmsCollection] = useState<string>(CURATED_COLLECTIONS[0].slug);
  const [cmsSourceType, setCmsSourceType] = useState<SourceType>("curated-photo");
  const [cmsCreator, setCmsCreator] = useState("Solace Archive");
  const [cmsLicense, setCmsLicense] = useState("Solace Editorial License");
  const [cmsBackdropUrl, setCmsBackdropUrl] = useState("");
  const [cmsTags, setCmsTags] = useState("minimal, calm");
  const [cmsAffirmation, setCmsAffirmation] = useState("");
  const [cmsDaily, setCmsDaily] = useState(false);
  const [cmsFeatured, setCmsFeatured] = useState(false);
  const [cmsBusy, setCmsBusy] = useState(false);
  const [cmsSaved, setCmsSaved] = useState(false);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmsTitle.trim()) return;
    setCmsBusy(true);
    try {
      const id = `cms-${Date.now()}`;
      const item: WallpaperItem = {
        id,
        title: cmsTitle.trim(),
        description: cmsDesc.trim(),
        category: cmsCategory,
        tags: cmsTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 10),
        collectionSlugs: cmsCollection ? [cmsCollection] : [],
        sourceType: cmsSourceType,
        creator: cmsCreator.trim() || "Solace Archive",
        license: cmsLicense.trim() || "Solace Editorial License",
        aspectRatio: "9:16",
        nativeWidth: 1080,
        nativeHeight: 1920,
        backdropUrl: cmsBackdropUrl.trim() || undefined,
        affirmation: cmsAffirmation.trim(),
        subtext: "",
        showText: Boolean(cmsAffirmation.trim()),
        fontChoice: "serif",
        textPosition: "upper",
        isDailyFrame: cmsDaily,
        isFeatured: cmsFeatured,
        dominantColors: [],
        createdAt: new Date().toISOString(),
        artRecipe: {
          motif: "horizon",
          gradientAngle: 180,
          glowX: 0.5,
          glowY: 0.4,
          grainIntensity: 0.03,
          suggestedFont: "serif",
          suggestedPosition: "upper",
          palette: {
            bgTop: "#18181B",
            bgMid: "#27272A",
            bgBottom: "#09090B",
            glowPrimary: "#A1A1AA",
            glowSecondary: "#52525B",
            accentLine: "#E4E4E7",
            textColor: "#FAFAFA",
            scrimColor: "rgba(9,9,11,0.28)",
          },
        },
        adjustments: { ...DEFAULT_ADJUSTMENTS },
      };
      await onPublishCmsItem(item, cmsCollection);
      setCmsTitle("");
      setCmsDesc("");
      setCmsAffirmation("");
      setCmsBackdropUrl("");
      setCmsSaved(true);
      setTimeout(() => setCmsSaved(false), 2000);
    } finally {
      setCmsBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-28 lg:pb-24 space-y-8">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-zinc-950 dark:text-white">
          Profile
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Account sync, display preferences, taste profile, and image engine transparency.
        </p>
      </div>

      {/* Account Card */}
      <section className="rounded-3xl bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || "Profile"}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-zinc-200 dark:border-zinc-700"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center font-display text-xl text-zinc-700 dark:text-zinc-200">
              {user?.displayName?.[0] || "S"}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-white truncate">
              {user ? user.displayName || "Solace Member" : "Guest Browser"}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
              {user
                ? `${user.email} · Cloud sync active`
                : "Sign in to sync saved wallpapers, folders & history"}
            </p>
          </div>
        </div>

        {user ? (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-medium whitespace-nowrap"
          >
            Sign in with Google
          </button>
        )}
      </section>

      {/* Appearance & Device */}
      <section className="rounded-3xl bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800">
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
              Appearance
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Choose Light, Dark, or follow your device theme
            </p>
          </div>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900">
            {(
              [
                { id: "light", label: "Light", icon: Sun },
                { id: "dark", label: "Dark", icon: Moon },
                { id: "system", label: "Auto", icon: Monitor },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onUpdatePrefs({ themePreference: id })}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  prefs.themePreference === id
                    ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs"
                    : "text-zinc-500"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
              Default device size
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Pre-selected whenever you preview or download a wallpaper
            </p>
          </div>
          <select
            value={prefs.defaultDevicePreset}
            onChange={(e) => onUpdatePrefs({ defaultDevicePreset: e.target.value })}
            className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
          >
            {DEVICE_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} ({p.width}×{p.height})
              </option>
            ))}
          </select>
        </div>

        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
              Aesthetic taste profile
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {prefs.preferredStyles.length
                ? prefs.preferredStyles.join(" · ")
                : "No styles selected yet"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {prefs.skippedIds.length > 0 && (
              <button
                type="button"
                onClick={() => onUpdatePrefs({ skippedIds: [] })}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-full border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-600 dark:text-zinc-300"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset skips ({prefs.skippedIds.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenOnboarding}
              className="px-4 py-2 rounded-full bg-zinc-100 dark:bg-zinc-800 text-xs font-medium text-zinc-900 dark:text-white hover:opacity-90"
            >
              Edit taste
            </button>
          </div>
        </div>
      </section>

      {/* AI Provider Transparency */}
      <section className="rounded-3xl bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 p-6 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
            Image &amp; AI engine status
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Solace clearly separates curated photography, procedural artwork, and AI-generated raster images.
          </p>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
          {(providerStatus?.providers || []).map((p) => (
            <div key={p.id} className="py-3 flex items-start justify-between gap-4">
              <div>
                <p className="font-medium text-zinc-900 dark:text-zinc-100">{p.label}</p>
                <p className="text-zinc-500 dark:text-zinc-400 mt-0.5">{p.note}</p>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                {p.configured ? "Active" : "Optional"}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Future-Ready Plan Overview (non-intrusive) */}
      <section className="rounded-3xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl text-zinc-950 dark:text-white">
            Solace {prefs.plan === "plus" ? "Plus" : "Free"}
          </h3>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Current tier
          </span>
        </div>
        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
          Enjoy curated collections, natural-language search, device-optimized downloads, cloud library sync, and AI Studio art direction at no cost. Solace Plus is architected for future exclusive editions and expanded high-resolution packs.
        </p>
      </section>

      {/* Admin CMS Panel (Visible strictly to verified admin email) */}
      {isAdmin && (
        <section className="rounded-3xl bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 p-6 space-y-5">
          <div>
            <p className="text-xs font-medium text-[#1D4ED8] dark:text-[#93C5FD]">
              Admin Content Manager
            </p>
            <h3 className="font-display text-2xl text-zinc-950 dark:text-white mt-0.5">
              Publish to Solace Catalog
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Add new wallpapers, descriptions, credits, tags, and Daily Frame selections to Firestore.
            </p>
          </div>

          <form onSubmit={handlePublish} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input
              type="text"
              required
              value={cmsTitle}
              onChange={(e) => setCmsTitle(e.target.value)}
              placeholder="Wallpaper title"
              className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3 py-2.5 text-sm"
            />
            <select
              value={cmsCategory}
              onChange={(e) => setCmsCategory(e.target.value as WallpaperCategory)}
              className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3 py-2.5 text-sm"
            >
              {WALLPAPER_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={cmsDesc}
              onChange={(e) => setCmsDesc(e.target.value)}
              placeholder="Editorial description"
              className="sm:col-span-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3 py-2.5 text-sm"
            />
            <input
              type="text"
              value={cmsBackdropUrl}
              onChange={(e) => setCmsBackdropUrl(e.target.value)}
              placeholder="Image URL (optional — blank uses procedural)"
              className="sm:col-span-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3 py-2.5 text-sm"
            />
            <select
              value={cmsCollection}
              onChange={(e) => setCmsCollection(e.target.value)}
              className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3 py-2.5 text-sm"
            >
              {CURATED_COLLECTIONS.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.title}
                </option>
              ))}
            </select>
            <select
              value={cmsSourceType}
              onChange={(e) => setCmsSourceType(e.target.value as SourceType)}
              className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3 py-2.5 text-sm"
            >
              <option value="curated-photo">Curated Photography</option>
              <option value="procedural">Procedural Artwork</option>
              <option value="ai-generated">AI Generated</option>
            </select>
            <input
              type="text"
              value={cmsCreator}
              onChange={(e) => setCmsCreator(e.target.value)}
              placeholder="Creator credit"
              className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3 py-2.5 text-sm"
            />
            <input
              type="text"
              value={cmsLicense}
              onChange={(e) => setCmsLicense(e.target.value)}
              placeholder="License info"
              className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3 py-2.5 text-sm"
            />
            <input
              type="text"
              value={cmsTags}
              onChange={(e) => setCmsTags(e.target.value)}
              placeholder="Tags (comma-separated)"
              className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3 py-2.5 text-sm"
            />
            <input
              type="text"
              value={cmsAffirmation}
              onChange={(e) => setCmsAffirmation(e.target.value)}
              placeholder="Optional affirmation text"
              className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[#FAFAFA] dark:bg-zinc-900 px-3 py-2.5 text-sm"
            />
            <div className="sm:col-span-2 flex flex-wrap items-center gap-5 pt-1">
              <label className="inline-flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={cmsFeatured}
                  onChange={(e) => setCmsFeatured(e.target.checked)}
                />
                <span>Featured</span>
              </label>
              <label className="inline-flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={cmsDaily}
                  onChange={(e) => setCmsDaily(e.target.checked)}
                />
                <span>Set as Daily Frame</span>
              </label>
              <button
                type="submit"
                disabled={cmsBusy}
                className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1D4ED8] text-white text-xs font-medium disabled:opacity-60"
              >
                {cmsSaved ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{cmsSaved ? "Published" : cmsBusy ? "Publishing..." : "Publish Entry"}</span>
              </button>
            </div>
          </form>

          {cmsItems.length > 0 && (
            <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Published CMS entries ({cmsItems.length})
              </p>
              {cmsItems.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between text-xs py-2 border-b border-zinc-100 dark:border-zinc-800/70"
                >
                  <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                    {w.title} · {w.category}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteCmsItem(w.id)}
                    aria-label={`Delete ${w.title}`}
                    className="text-zinc-400 hover:text-red-500 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
