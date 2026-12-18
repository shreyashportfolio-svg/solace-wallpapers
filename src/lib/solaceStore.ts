import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  db,
  handleFirestoreError,
  OperationType,
} from "./firebase";
import type {
  DownloadEntry,
  SavedWallpaperEntry,
  UserCollection,
  UserPreferences,
  WallpaperItem,
} from "../types/wallpaper";

const GUEST_KEYS = {
  saved: "solace_v2_saved",
  collections: "solace_v2_collections",
  downloads: "solace_v2_downloads",
  prefs: "solace_v2_prefs",
  creations: "solace_v2_creations",
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  themePreference: "dark",
  preferredStyles: ["Minimalist", "Nature", "Dark"],
  preferredColors: ["warm-beige", "deep-black", "muted-blue"],
  defaultDevicePreset: "iphone-16-pro",
  onboardingCompleted: false,
  plan: "free",
  skippedIds: [],
};

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 120);
  return cleaned.length > 0 ? cleaned : `id-${Date.now()}`;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

// Guest local helpers
export const guestStore = {
  getSaved: (): SavedWallpaperEntry[] => readJson(GUEST_KEYS.saved, []),
  setSaved: (items: SavedWallpaperEntry[]) => writeJson(GUEST_KEYS.saved, items),
  getCollections: (): UserCollection[] => readJson(GUEST_KEYS.collections, []),
  setCollections: (items: UserCollection[]) => writeJson(GUEST_KEYS.collections, items),
  getDownloads: (): DownloadEntry[] => readJson(GUEST_KEYS.downloads, []),
  setDownloads: (items: DownloadEntry[]) => writeJson(GUEST_KEYS.downloads, items),
  getPrefs: (): UserPreferences => ({
    ...DEFAULT_PREFERENCES,
    ...readJson<Partial<UserPreferences>>(GUEST_KEYS.prefs, {}),
  }),
  setPrefs: (prefs: UserPreferences) => writeJson(GUEST_KEYS.prefs, prefs),
  getCreations: (): WallpaperItem[] => readJson(GUEST_KEYS.creations, []),
  setCreations: (items: WallpaperItem[]) => writeJson(GUEST_KEYS.creations, items),
};

// === Firestore Sync Operations ===

export async function ensureCloudUserProfile(
  uid: string,
  displayName: string,
  seedPrefs: UserPreferences
): Promise<UserPreferences> {
  const ref = doc(db, "users", uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        themePreference:
          data.themePreference === "light" ||
          data.themePreference === "dark" ||
          data.themePreference === "system"
            ? data.themePreference
            : "dark",
        preferredStyles: Array.isArray(data.preferredStyles) ? data.preferredStyles : [],
        preferredColors: Array.isArray(data.preferredColors) ? data.preferredColors : [],
        defaultDevicePreset:
          typeof data.defaultDevicePreset === "string"
            ? data.defaultDevicePreset
            : "iphone-16-pro",
        onboardingCompleted: Boolean(data.onboardingCompleted),
        plan: data.plan === "plus" ? "plus" : "free",
        skippedIds: Array.isArray(data.skippedIds) ? data.skippedIds : [],
      };
    }

    const payload = {
      uid: sanitizeId(uid),
      displayName: (displayName || "Solace Member").slice(0, 80),
      themePreference: seedPrefs.themePreference,
      preferredStyles: seedPrefs.preferredStyles.slice(0, 12),
      preferredColors: seedPrefs.preferredColors.slice(0, 12),
      defaultDevicePreset: seedPrefs.defaultDevicePreset.slice(0, 48),
      onboardingCompleted: Boolean(seedPrefs.onboardingCompleted),
      plan: "free",
      skippedIds: seedPrefs.skippedIds.slice(0, 50),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return { ...seedPrefs, plan: "free" };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateCloudUserPrefs(
  uid: string,
  displayName: string,
  prefs: UserPreferences
): Promise<void> {
  const ref = doc(db, "users", uid);
  try {
    await updateDoc(ref, {
      displayName: (displayName || "Solace Member").slice(0, 80),
      themePreference: prefs.themePreference,
      preferredStyles: prefs.preferredStyles.slice(0, 12),
      preferredColors: prefs.preferredColors.slice(0, 12),
      defaultDevicePreset: prefs.defaultDevicePreset.slice(0, 48),
      onboardingCompleted: Boolean(prefs.onboardingCompleted),
      skippedIds: prefs.skippedIds.slice(0, 50),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchCloudSavedWallpapers(
  uid: string
): Promise<SavedWallpaperEntry[]> {
  const path = `users/${uid}/savedWallpapers`;
  try {
    const q = query(
      collection(db, path),
      where("ownerId", "==", uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        ownerId: data.ownerId,
        title: data.title,
        description: "",
        category: data.category,
        tags: [],
        collectionSlugs: [],
        collectionIds: Array.isArray(data.collectionIds) ? data.collectionIds : [],
        sourceType: data.sourceType,
        creator: data.creator,
        license: "Saved",
        aspectRatio: data.aspectRatio,
        nativeWidth: Number(data.nativeWidth) || 1080,
        nativeHeight: Number(data.nativeHeight) || 1920,
        affirmation: data.affirmation || "",
        subtext: data.subtext || "",
        showText: Boolean(data.showText),
        fontChoice: data.fontChoice || "serif",
        textPosition: data.textPosition || "upper",
        backdropUrl: data.backdropUrl || undefined,
        artRecipe: data.artRecipe,
        adjustments: data.adjustments,
        dominantColors: [],
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        savedAt: data.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      } as SavedWallpaperEntry;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveWallpaperToCloud(
  uid: string,
  entry: SavedWallpaperEntry
): Promise<void> {
  const id = sanitizeId(entry.id);
  const path = `users/${uid}/savedWallpapers/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      ownerId: uid,
      title: entry.title.slice(0, 100),
      category: entry.category.slice(0, 48),
      sourceType: entry.sourceType,
      creator: entry.creator.slice(0, 80),
      aspectRatio: entry.aspectRatio.slice(0, 10),
      nativeWidth: Math.min(10000, Math.max(100, Math.round(entry.nativeWidth))),
      nativeHeight: Math.min(10000, Math.max(100, Math.round(entry.nativeHeight))),
      affirmation: (entry.affirmation || "").slice(0, 240),
      subtext: (entry.subtext || "").slice(0, 80),
      showText: Boolean(entry.showText),
      fontChoice: entry.fontChoice,
      textPosition: entry.textPosition,
      collectionIds: (entry.collectionIds || []).slice(0, 20),
      paletteHex: (entry.artRecipe?.palette?.bgMid || "#18181B").slice(0, 12),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (entry.backdropUrl && entry.backdropUrl.length <= 500) {
      payload.backdropUrl = entry.backdropUrl;
    }
    if (entry.artRecipe) {
      payload.artRecipe = entry.artRecipe;
    }
    if (entry.adjustments) {
      payload.adjustments = entry.adjustments;
    }
    await setDoc(doc(db, "users", uid, "savedWallpapers", id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSavedWallpaperCollectionsInCloud(
  uid: string,
  wallpaperId: string,
  collectionIds: string[]
): Promise<void> {
  const id = sanitizeId(wallpaperId);
  const path = `users/${uid}/savedWallpapers/${id}`;
  try {
    await updateDoc(doc(db, "users", uid, "savedWallpapers", id), {
      collectionIds: collectionIds.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWallpaperFromCloud(
  uid: string,
  wallpaperId: string
): Promise<void> {
  const id = sanitizeId(wallpaperId);
  const path = `users/${uid}/savedWallpapers/${id}`;
  try {
    await deleteDoc(doc(db, "users", uid, "savedWallpapers", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCloudCollections(
  uid: string
): Promise<UserCollection[]> {
  const path = `users/${uid}/collections`;
  try {
    const q = query(
      collection(db, path),
      where("ownerId", "==", uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        ownerId: data.ownerId,
        name: data.name,
        description: data.description || "",
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCloudCollection(
  uid: string,
  col: UserCollection
): Promise<void> {
  const id = sanitizeId(col.id);
  const path = `users/${uid}/collections/${id}`;
  try {
    await setDoc(doc(db, "users", uid, "collections", id), {
      id,
      ownerId: uid,
      name: col.name.slice(0, 60),
      description: col.description.slice(0, 180),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudCollection(
  uid: string,
  collectionId: string
): Promise<void> {
  const id = sanitizeId(collectionId);
  const path = `users/${uid}/collections/${id}`;
  try {
    await deleteDoc(doc(db, "users", uid, "collections", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCloudDownloads(uid: string): Promise<DownloadEntry[]> {
  const path = `users/${uid}/downloads`;
  try {
    const q = query(
      collection(db, path),
      where("ownerId", "==", uid),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: data.id,
          ownerId: data.ownerId,
          wallpaperId: data.wallpaperId,
          title: data.title,
          category: data.category,
          sourceType: data.sourceType,
          width: Number(data.width) || 1080,
          height: Number(data.height) || 1920,
          format: data.format,
          qualityTier: data.qualityTier,
          fileSizeBytes: Number(data.fileSizeBytes) || 0,
          deviceLabel: data.deviceLabel,
          createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        } as DownloadEntry;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function logDownloadToCloud(
  uid: string,
  entry: DownloadEntry
): Promise<void> {
  const id = sanitizeId(entry.id);
  const path = `users/${uid}/downloads/${id}`;
  try {
    await setDoc(doc(db, "users", uid, "downloads", id), {
      id,
      ownerId: uid,
      wallpaperId: sanitizeId(entry.wallpaperId),
      title: entry.title.slice(0, 100),
      category: entry.category.slice(0, 48),
      sourceType: entry.sourceType,
      width: Math.round(entry.width),
      height: Math.round(entry.height),
      format: entry.format,
      qualityTier: entry.qualityTier,
      fileSizeBytes: Math.max(0, Math.round(entry.fileSizeBytes)),
      deviceLabel: entry.deviceLabel.slice(0, 60),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// === CMS Catalog (Public Published Reads / Admin Writes) ===

export async function fetchPublishedCmsCatalog(): Promise<WallpaperItem[]> {
  try {
    const q = query(
      collection(db, "catalog"),
      where("status", "==", "published"),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        title: data.title,
        description: data.description || "",
        category: data.category,
        tags: Array.isArray(data.tags) ? data.tags : [],
        collectionSlugs: data.collectionSlug ? [data.collectionSlug] : [],
        sourceType: data.sourceType,
        creator: data.creator,
        license: data.license,
        aspectRatio: data.aspectRatio,
        nativeWidth: Number(data.nativeWidth) || 1080,
        nativeHeight: Number(data.nativeHeight) || 1920,
        backdropUrl: data.backdropUrl || undefined,
        affirmation: data.affirmation || "",
        subtext: data.subtext || "",
        showText: Boolean(data.affirmation),
        fontChoice: data.artRecipe?.suggestedFont || "serif",
        textPosition: data.artRecipe?.suggestedPosition || "upper",
        artRecipe: data.artRecipe,
        isFeatured: Boolean(data.featured),
        isDailyFrame: Boolean(data.dailyFrame),
        isRecent: true,
        dominantColors: [],
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      } as WallpaperItem;
    });
  } catch {
    return [];
  }
}

export async function publishCmsWallpaper(
  adminUid: string,
  item: WallpaperItem,
  collectionSlug = ""
): Promise<void> {
  const id = sanitizeId(item.id);
  const path = `catalog/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      title: item.title.slice(0, 100),
      description: (item.description || "").slice(0, 300),
      category: item.category.slice(0, 48),
      sourceType: item.sourceType,
      creator: item.creator.slice(0, 80),
      license: (item.license || "Solace Original").slice(0, 120),
      aspectRatio: item.aspectRatio.slice(0, 10),
      nativeWidth: Math.round(item.nativeWidth),
      nativeHeight: Math.round(item.nativeHeight),
      affirmation: (item.affirmation || "").slice(0, 240),
      subtext: (item.subtext || "").slice(0, 80),
      tags: (item.tags || []).slice(0, 10),
      featured: Boolean(item.isFeatured),
      dailyFrame: Boolean(item.isDailyFrame),
      status: "published",
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (collectionSlug) payload.collectionSlug = collectionSlug.slice(0, 60);
    if (item.backdropUrl) payload.backdropUrl = item.backdropUrl.slice(0, 500);
    if (item.artRecipe) payload.artRecipe = item.artRecipe;
    await setDoc(doc(db, "catalog", id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCmsWallpaper(wallpaperId: string): Promise<void> {
  const id = sanitizeId(wallpaperId);
  try {
    await deleteDoc(doc(db, "catalog", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `catalog/${id}`);
  }
}

// === Personalization Ranking Engine ===

export function rankWallpapersForUser(
  items: WallpaperItem[],
  prefs: UserPreferences,
  savedItems: SavedWallpaperEntry[],
  downloads: DownloadEntry[]
): WallpaperItem[] {
  const skipped = new Set(prefs.skippedIds);
  const styleTokens = prefs.preferredStyles.map((s) => s.toLowerCase());
  const colorTokens = prefs.preferredColors.map((c) => c.toLowerCase().replace("-", " "));

  const savedCatCounts = new Map<string, number>();
  savedItems.forEach((s) =>
    savedCatCounts.set(s.category, (savedCatCounts.get(s.category) || 0) + 1)
  );
  downloads.forEach((d) =>
    savedCatCounts.set(d.category, (savedCatCounts.get(d.category) || 0) + 1.2)
  );

  return [...items].sort((a, b) => {
    const score = (w: WallpaperItem) => {
      let pts = 0;
      if (skipped.has(w.id)) pts -= 25;
      if (w.isDailyFrame) pts += 6;
      if (w.isTrending) pts += 4;
      if (w.isFeatured) pts += 3;

      const hay = `${w.category} ${w.tags.join(" ")} ${w.description} ${w.tone || ""}`.toLowerCase();
      for (const st of styleTokens) {
        if (hay.includes(st) || (st === "photography" && w.sourceType === "curated-photo")) {
          pts += 5;
        }
      }
      for (const col of colorTokens) {
        if (w.dominantColors.some((dc) => dc.toLowerCase().includes(col)) || hay.includes(col)) {
          pts += 3.5;
        }
      }
      pts += (savedCatCounts.get(w.category) || 0) * 2.5;
      return pts;
    };
    return score(b) - score(a);
  });
}
