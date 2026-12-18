import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { Moon, SlidersHorizontal, Sun } from "lucide-react";
import {
  auth,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
} from "./lib/firebase";
import {
  createCloudCollection,
  DEFAULT_PREFERENCES,
  deleteCloudCollection,
  deleteCmsWallpaper,
  deleteWallpaperFromCloud,
  ensureCloudUserProfile,
  fetchCloudCollections,
  fetchCloudDownloads,
  fetchCloudSavedWallpapers,
  fetchPublishedCmsCatalog,
  guestStore,
  logDownloadToCloud,
  publishCmsWallpaper,
  rankWallpapersForUser,
  sanitizeId,
  saveWallpaperToCloud,
  updateCloudUserPrefs,
  updateSavedWallpaperCollectionsInCloud,
} from "./lib/solaceStore";
import {
  CURATED_COLLECTIONS,
  DEVICE_PRESETS,
  INITIAL_WALLPAPERS,
} from "./data/catalog";
import type {
  AppTab,
  DownloadEntry,
  ProviderStatus,
  SavedWallpaperEntry,
  UserCollection,
  UserPreferences,
  WallpaperCategory,
  WallpaperItem,
} from "./types/wallpaper";
import {
  renderExportBlob,
  triggerBlobDownload,
} from "./utils/wallpaperCanvas";
import { BottomNav } from "./components/BottomNav";
import { WallpaperViewerModal } from "./components/WallpaperViewerModal";
import { OnboardingModal } from "./components/OnboardingModal";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { HomeView } from "./views/HomeView";
import { ExploreView } from "./views/ExploreView";
import { CreateView } from "./views/CreateView";
import { SavedView } from "./views/SavedView";
import { ProfileView } from "./views/ProfileView";

function SolaceApp() {
  const [activeTab, setActiveTab] = useState<AppTab>("home");
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [prefs, setPrefs] = useState<UserPreferences>(() => guestStore.getPrefs());
  const [savedItems, setSavedItems] = useState<SavedWallpaperEntry[]>(() => guestStore.getSaved());
  const [userCollections, setUserCollections] = useState<UserCollection[]>(() => guestStore.getCollections());
  const [downloads, setDownloads] = useState<DownloadEntry[]>(() => guestStore.getDownloads());
  const [creations, setCreations] = useState<WallpaperItem[]>(() => guestStore.getCreations());
  const [cmsItems, setCmsItems] = useState<WallpaperItem[]>([]);
  const [providerStatus, setProviderStatus] = useState<ProviderStatus | null>(null);

  const [exploreCategory, setExploreCategory] = useState<WallpaperCategory | "All">("All");
  const [exploreCollection, setExploreCollection] = useState<string | null>(null);
  const [viewerItem, setViewerItem] = useState<WallpaperItem | null>(null);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2400);
  };

  // Sync light/dark theme onto <html>
  useEffect(() => {
    const applyTheme = () => {
      const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
      const shouldDark =
        prefs.themePreference === "dark" ||
        (prefs.themePreference === "system" && prefersDark);
      document.documentElement.classList.toggle("dark", shouldDark);
    };
    applyTheme();
    if (prefs.themePreference === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", applyTheme);
      return () => mq.removeEventListener("change", applyTheme);
    }
  }, [prefs.themePreference]);

  // Startup health + provider transparency + CMS catalog
  useEffect(() => {
    testFirestoreConnection();
    fetch("/api/providers/status")
      .then((r) => r.json())
      .then((d) => setProviderStatus(d))
      .catch(() => null);
    fetchPublishedCmsCatalog().then((items) => setCmsItems(items));
  }, []);

  // Auth readiness gate + cloud library hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        try {
          const cloudPrefs = await ensureCloudUserProfile(
            nextUser.uid,
            nextUser.displayName || "Solace Member",
            guestStore.getPrefs()
          );
          setPrefs(cloudPrefs);
          const [cloudSaved, cloudCols, cloudDls] = await Promise.all([
            fetchCloudSavedWallpapers(nextUser.uid),
            fetchCloudCollections(nextUser.uid),
            fetchCloudDownloads(nextUser.uid),
          ]);
          setSavedItems(cloudSaved);
          setUserCollections(cloudCols);
          setDownloads(cloudDls);
        } catch (err) {
          console.error("Cloud hydration error:", err);
        }
      } else {
        setPrefs(guestStore.getPrefs());
        setSavedItems(guestStore.getSaved());
        setUserCollections(guestStore.getCollections());
        setDownloads(guestStore.getDownloads());
      }
    });
    return unsub;
  }, []);

  // Merged catalog: CMS entries appear first alongside curated archive
  const catalogItems = useMemo(() => {
    const merged = [...cmsItems, ...INITIAL_WALLPAPERS];
    const seen = new Set<string>();
    return merged.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [cmsItems]);

  const allItemsMap = useMemo(() => {
    const map = new Map<string, WallpaperItem>();
    [...catalogItems, ...creations, ...savedItems].forEach((w) => map.set(w.id, w));
    return map;
  }, [catalogItems, creations, savedItems]);

  const savedIds = useMemo(() => new Set(savedItems.map((s) => s.id)), [savedItems]);

  const dailyFrame = useMemo(
    () => catalogItems.find((w) => w.isDailyFrame) ?? catalogItems[0],
    [catalogItems]
  );

  const forYouItems = useMemo(
    () => rankWallpapersForUser(catalogItems, prefs, savedItems, downloads),
    [catalogItems, prefs, savedItems, downloads]
  );

  const trendingItems = useMemo(
    () => catalogItems.filter((w) => w.isTrending).concat(catalogItems.filter((w) => !w.isTrending)),
    [catalogItems]
  );

  const recentItems = useMemo(
    () => [...catalogItems].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [catalogItems]
  );

  // Handlers
  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast("Signed in — cloud library synced");
    } catch {
      showToast("Sign-in cancelled");
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    showToast("Signed out — browsing as guest");
  };

  const handleUpdatePrefs = async (patch: Partial<UserPreferences>) => {
    const next: UserPreferences = { ...DEFAULT_PREFERENCES, ...prefs, ...patch };
    setPrefs(next);
    guestStore.setPrefs(next);
    if (user) {
      await updateCloudUserPrefs(user.uid, user.displayName || "Solace Member", next).catch(
        () => null
      );
    }
  };

  const handleToggleSave = async (item: WallpaperItem) => {
    const existing = savedItems.find((s) => s.id === item.id);
    if (existing) {
      const next = savedItems.filter((s) => s.id !== item.id);
      setSavedItems(next);
      guestStore.setSaved(next);
      if (user) {
        await deleteWallpaperFromCloud(user.uid, item.id).catch(() => null);
      }
      showToast("Removed from saved");
    } else {
      const entry: SavedWallpaperEntry = {
        ...item,
        ownerId: user?.uid || "guest",
        collectionIds: [],
        savedAt: new Date().toISOString(),
      };
      const next = [entry, ...savedItems];
      setSavedItems(next);
      guestStore.setSaved(next);
      if (user) {
        await saveWallpaperToCloud(user.uid, entry).catch(() => null);
      }
      showToast("Saved to your library");
    }
  };

  const handleCreateCollection = async (name: string): Promise<UserCollection | null> => {
    const col: UserCollection = {
      id: sanitizeId(`col-${Date.now()}`),
      ownerId: user?.uid || "guest",
      name: name.slice(0, 60),
      description: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const next = [col, ...userCollections];
    setUserCollections(next);
    guestStore.setCollections(next);
    if (user) {
      await createCloudCollection(user.uid, col).catch(() => null);
    }
    showToast(`Created folder "${col.name}"`);
    return col;
  };

  const handleDeleteCollection = async (collectionId: string) => {
    const next = userCollections.filter((c) => c.id !== collectionId);
    setUserCollections(next);
    guestStore.setCollections(next);
    const updatedSaved = savedItems.map((s) => ({
      ...s,
      collectionIds: s.collectionIds.filter((id) => id !== collectionId),
    }));
    setSavedItems(updatedSaved);
    guestStore.setSaved(updatedSaved);
    if (user) {
      await deleteCloudCollection(user.uid, collectionId).catch(() => null);
    }
    showToast("Folder removed");
  };

  const handleAssignCollections = async (item: WallpaperItem, collectionIds: string[]) => {
    const exists = savedItems.find((s) => s.id === item.id);
    if (!exists) {
      const entry: SavedWallpaperEntry = {
        ...item,
        ownerId: user?.uid || "guest",
        collectionIds,
        savedAt: new Date().toISOString(),
      };
      const next = [entry, ...savedItems];
      setSavedItems(next);
      guestStore.setSaved(next);
      if (user) {
        await saveWallpaperToCloud(user.uid, entry).catch(() => null);
      }
    } else {
      const next = savedItems.map((s) =>
        s.id === item.id ? { ...s, collectionIds } : s
      );
      setSavedItems(next);
      guestStore.setSaved(next);
      if (user) {
        await updateSavedWallpaperCollectionsInCloud(user.uid, item.id, collectionIds).catch(
          () => null
        );
      }
    }
  };

  const handleDownloadLogged = async (
    entry: Omit<DownloadEntry, "id" | "ownerId" | "createdAt">
  ) => {
    const record: DownloadEntry = {
      ...entry,
      id: sanitizeId(`dl-${Date.now()}`),
      ownerId: user?.uid || "guest",
      createdAt: new Date().toISOString(),
    };
    const next = [record, ...downloads].slice(0, 60);
    setDownloads(next);
    guestStore.setDownloads(next);
    if (user) {
      await logDownloadToCloud(user.uid, record).catch(() => null);
    }
    showToast(`Downloaded ${entry.width}×${entry.height} ${entry.format.toUpperCase()}`);
  };

  const handleQuickDownload = async (item: WallpaperItem) => {
    const preset =
      item.nativeWidth > item.nativeHeight
        ? DEVICE_PRESETS.find((p) => p.id === "desktop-qhd")!
        : DEVICE_PRESETS.find((p) => p.id === prefs.defaultDevicePreset) ??
          DEVICE_PRESETS[0];

    try {
      const { blob, width, height } = await renderExportBlob(
        item,
        preset.width,
        preset.height,
        "png",
        "original"
      );
      triggerBlobDownload(blob, item.title, width, height, "png");
      await handleDownloadLogged({
        wallpaperId: item.id,
        title: item.title,
        category: item.category,
        sourceType: item.sourceType,
        width,
        height,
        format: "png",
        qualityTier: "original",
        fileSizeBytes: blob.size,
        deviceLabel: preset.label,
      });
    } catch {
      showToast("Unable to export image");
    }
  };

  const handleSkip = (wallpaperId: string) => {
    const nextSkipped = Array.from(new Set([wallpaperId, ...prefs.skippedIds])).slice(0, 50);
    handleUpdatePrefs({ skippedIds: nextSkipped });
    showToast("We’ll show fewer like this");
  };

  const handleCreated = (items: WallpaperItem[]) => {
    const next = [...items, ...creations].slice(0, 30);
    setCreations(next);
    guestStore.setCreations(next);
  };

  const handlePublishCmsItem = async (item: WallpaperItem, collectionSlug: string) => {
    if (!user) return;
    await publishCmsWallpaper(user.uid, item, collectionSlug);
    const refreshed = await fetchPublishedCmsCatalog();
    setCmsItems(refreshed);
    showToast(`Published "${item.title}"`);
  };

  const handleDeleteCmsItem = async (id: string) => {
    await deleteCmsWallpaper(id);
    setCmsItems((prev) => prev.filter((w) => w.id !== id));
    showToast("Removed from catalog");
  };

  const toggleThemeQuick = () => {
    const isDarkNow = document.documentElement.classList.contains("dark");
    handleUpdatePrefs({ themePreference: isDarkNow ? "light" : "dark" });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] dark:bg-[#09090B]">
        <span className="font-display text-2xl tracking-tight text-zinc-900 dark:text-zinc-100">
          Solace
        </span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100 transition-colors">
      {/* Minimal App Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#FAFAFA]/85 dark:bg-[#09090B]/85 backdrop-blur-xl border-b border-zinc-200/70 dark:border-zinc-800/70">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              setActiveTab("home");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="flex items-baseline gap-2.5 whitespace-nowrap shrink-0"
          >
            <span className="font-display text-xl tracking-tight font-medium text-zinc-950 dark:text-white">
              Solace
            </span>
            <span className="hidden sm:inline text-xs text-zinc-400">
              A little more you, on every screen
            </span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOnboardingOpen(true)}
              aria-label="Personalize taste"
              className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/80 transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleThemeQuick}
              aria-label="Toggle light or dark theme"
              className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/80 transition-colors"
            >
              <Sun className="w-4 h-4 hidden dark:block" />
              <Moon className="w-4 h-4 block dark:hidden" />
            </button>
          </div>
        </div>
      </header>

      {/* Active App Screen */}
      <main>
        {activeTab === "home" && (
          <HomeView
            dailyFrame={dailyFrame}
            forYouItems={forYouItems}
            trendingItems={trendingItems}
            recentItems={recentItems}
            allItems={catalogItems}
            collections={CURATED_COLLECTIONS}
            savedIds={savedIds}
            onOpenWallpaper={setViewerItem}
            onToggleSave={handleToggleSave}
            onQuickDownload={handleQuickDownload}
            onSelectCollection={(slug) => {
              setExploreCollection(slug);
              setExploreCategory("All");
              setActiveTab("explore");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onSelectCategory={(cat) => {
              setExploreCategory(cat);
              setExploreCollection(null);
              setActiveTab("explore");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onOpenCreate={() => {
              setActiveTab("create");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {activeTab === "explore" && (
          <ExploreView
            items={catalogItems}
            collections={CURATED_COLLECTIONS}
            savedIds={savedIds}
            initialCategory={exploreCategory}
            initialCollectionSlug={exploreCollection}
            onClearExternalFilter={() => {
              setExploreCategory("All");
              setExploreCollection(null);
            }}
            onOpenWallpaper={setViewerItem}
            onToggleSave={handleToggleSave}
            onQuickDownload={handleQuickDownload}
          />
        )}

        {activeTab === "create" && (
          <CreateView
            providerStatus={providerStatus}
            creations={creations}
            savedIds={savedIds}
            onCreated={handleCreated}
            onOpenWallpaper={setViewerItem}
            onToggleSave={handleToggleSave}
            onQuickDownload={handleQuickDownload}
          />
        )}

        {activeTab === "saved" && (
          <SavedView
            isSignedIn={Boolean(user)}
            savedItems={savedItems}
            collections={userCollections}
            creations={creations}
            downloads={downloads}
            allItemsMap={allItemsMap}
            savedIds={savedIds}
            onSignIn={handleSignIn}
            onOpenWallpaper={setViewerItem}
            onToggleSave={handleToggleSave}
            onQuickDownload={handleQuickDownload}
            onCreateCollection={handleCreateCollection}
            onDeleteCollection={handleDeleteCollection}
            onOpenCreate={() => {
              setActiveTab("create");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {activeTab === "profile" && (
          <ProfileView
            user={user}
            prefs={prefs}
            providerStatus={providerStatus}
            cmsItems={cmsItems}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onUpdatePrefs={handleUpdatePrefs}
            onOpenOnboarding={() => setOnboardingOpen(true)}
            onPublishCmsItem={handlePublishCmsItem}
            onDeleteCmsItem={handleDeleteCmsItem}
          />
        )}
      </main>

      {/* Bottom Navigation Dock */}
      <BottomNav
        activeTab={activeTab}
        savedCount={savedItems.length}
        onSelect={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />

      {/* Fullscreen Wallpaper Preview, Editor & Device-Optimized Export */}
      <WallpaperViewerModal
        wallpaper={viewerItem}
        isSaved={viewerItem ? savedIds.has(viewerItem.id) : false}
        savedCollectionIds={
          viewerItem
            ? savedItems.find((s) => s.id === viewerItem.id)?.collectionIds || []
            : []
        }
        userCollections={userCollections}
        defaultDevicePresetId={prefs.defaultDevicePreset}
        onClose={() => setViewerItem(null)}
        onToggleSave={handleToggleSave}
        onAssignCollections={handleAssignCollections}
        onCreateCollection={handleCreateCollection}
        onDownloadLogged={handleDownloadLogged}
        onSkip={handleSkip}
        onExploreSimilar={(item) => {
          setExploreCategory(item.category);
          setExploreCollection(null);
          setActiveTab("explore");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />

      {/* Personalization Onboarding Modal */}
      <OnboardingModal
        open={onboardingOpen}
        initialStyles={prefs.preferredStyles}
        initialColors={prefs.preferredColors}
        onClose={() => setOnboardingOpen(false)}
        onSave={(styles, colors) => {
          handleUpdatePrefs({
            preferredStyles: styles,
            preferredColors: colors,
            onboardingCompleted: true,
          });
          setOnboardingOpen(false);
          showToast("Recommendations updated");
        }}
      />

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed top-18 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SolaceApp />
    </ErrorBoundary>
  );
}
