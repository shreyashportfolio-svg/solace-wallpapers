import { useState } from "react";
import { Cloud, Download, FolderPlus, Trash2 } from "lucide-react";
import type {
  DownloadEntry,
  SavedWallpaperEntry,
  UserCollection,
  WallpaperItem,
} from "../types/wallpaper";
import { formatBytes } from "../utils/wallpaperCanvas";
import { WallpaperTile } from "../components/WallpaperTile";

interface SavedViewProps {
  isSignedIn: boolean;
  savedItems: SavedWallpaperEntry[];
  collections: UserCollection[];
  creations: WallpaperItem[];
  downloads: DownloadEntry[];
  allItemsMap: Map<string, WallpaperItem>;
  savedIds: Set<string>;
  onSignIn: () => void;
  onOpenWallpaper: (item: WallpaperItem) => void;
  onToggleSave: (item: WallpaperItem) => void;
  onQuickDownload: (item: WallpaperItem) => void;
  onCreateCollection: (name: string) => Promise<UserCollection | null>;
  onDeleteCollection: (collectionId: string) => void;
  onOpenCreate: () => void;
}

type SavedTab = "favorites" | "collections" | "creations" | "history";

export function SavedView({
  isSignedIn,
  savedItems,
  collections,
  creations,
  downloads,
  allItemsMap,
  savedIds,
  onSignIn,
  onOpenWallpaper,
  onToggleSave,
  onQuickDownload,
  onCreateCollection,
  onDeleteCollection,
  onOpenCreate,
}: SavedViewProps) {
  const [tab, setTab] = useState<SavedTab>("favorites");
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState("");

  const handleAddFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    await onCreateCollection(newFolderName.trim());
    setNewFolderName("");
  };

  const displayedSaved = activeCollectionId
    ? savedItems.filter((w) => w.collectionIds.includes(activeCollectionId))
    : savedItems;

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 pt-5 pb-28 lg:pb-24 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-zinc-950 dark:text-white">
            Saved
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            {isSignedIn
              ? "Synced to your private Solace cloud library"
              : "Stored on this device · Sign in to sync across devices"}
          </p>
        </div>

        {!isSignedIn && (
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 self-start"
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>Sync with Google</span>
          </button>
        )}
      </div>

      {/* Library Tabs */}
      <div className="flex gap-1 p-1 rounded-2xl bg-zinc-100 dark:bg-zinc-900 max-w-md">
        {(
          [
            { id: "favorites", label: `Saved (${savedItems.length})` },
            { id: "collections", label: `Folders (${collections.length})` },
            { id: "creations", label: `Studio (${creations.length})` },
            { id: "history", label: `History (${downloads.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setActiveCollectionId(null);
            }}
            className={`flex-1 py-2 px-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
              tab === t.id
                ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs"
                : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Favorites */}
      {tab === "favorites" && (
        <div className="space-y-4">
          {collections.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setActiveCollectionId(null)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap ${
                  activeCollectionId === null
                    ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950"
                    : "bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400"
                }`}
              >
                All saved
              </button>
              {collections.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveCollectionId(c.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap ${
                    activeCollectionId === c.id
                      ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950"
                      : "bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}

          {displayedSaved.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-zinc-300 dark:border-zinc-800 p-12 text-center space-y-3">
              <p className="font-display text-2xl text-zinc-900 dark:text-zinc-100">
                Your library is open
              </p>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                Tap the heart on any wallpaper in Home or Explore to keep it ready here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {displayedSaved.map((item) => (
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
      )}

      {/* Collections */}
      {tab === "collections" && (
        <div className="space-y-6">
          <form onSubmit={handleAddFolder} className="flex gap-2 max-w-md">
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Create a folder (e.g. Lock Screens)"
              className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1D4ED8]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-medium whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>

          {collections.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400 py-8">
              No custom collections yet. Create one above to group wallpapers by mood or device.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {collections.map((col) => {
                const count = savedItems.filter((w) => w.collectionIds.includes(col.id)).length;
                return (
                  <div
                    key={col.id}
                    className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113] p-5 flex items-center justify-between gap-4"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCollectionId(col.id);
                        setTab("favorites");
                      }}
                      className="text-left min-w-0 flex-1"
                    >
                      <h3 className="font-medium text-zinc-950 dark:text-white truncate">
                        {col.name}
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                        {count} {count === 1 ? "wallpaper" : "wallpapers"}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCollection(col.id)}
                      aria-label={`Delete folder ${col.name}`}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-400 hover:text-red-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Creations */}
      {tab === "creations" && (
        <div>
          {creations.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-zinc-300 dark:border-zinc-800 p-12 text-center space-y-3">
              <p className="font-display text-2xl text-zinc-900 dark:text-zinc-100">
                No studio creations yet
              </p>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Generate personalized compositions in the Create tab and they will appear here.
              </p>
              <button
                type="button"
                onClick={onOpenCreate}
                className="mt-2 px-5 py-2.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-medium"
              >
                Open Studio
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {creations.map((item) => (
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
      )}

      {/* Download History */}
      {tab === "history" && (
        <div>
          {downloads.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400 py-8">
              Downloads will appear here with exact dimensions, format, and file size.
            </p>
          ) : (
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border-y border-zinc-200 dark:border-zinc-800">
              {downloads.map((d) => {
                const sourceItem =
                  allItemsMap.get(d.wallpaperId) ||
                  savedItems.find((s) => s.id === d.wallpaperId);
                return (
                  <div
                    key={d.id}
                    className="py-4 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-950 dark:text-white truncate">
                        {d.title}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                        {d.width}×{d.height} · {d.format.toUpperCase()} · {d.qualityTier} ·{" "}
                        {formatBytes(d.fileSizeBytes)} · {d.deviceLabel}
                      </p>
                    </div>

                    {sourceItem && (
                      <button
                        type="button"
                        onClick={() => onQuickDownload(sourceItem)}
                        className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Again</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
