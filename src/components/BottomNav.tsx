import { Compass, Heart, Home, Plus, User } from "lucide-react";
import type { AppTab } from "../types/wallpaper";

interface BottomNavProps {
  activeTab: AppTab;
  savedCount: number;
  onSelect: (tab: AppTab) => void;
}

export function BottomNav({ activeTab, savedCount, onSelect }: BottomNavProps) {
  const items: { id: AppTab; label: string; icon: typeof Home }[] = [
    { id: "home", label: "Home", icon: Home },
    { id: "explore", label: "Explore", icon: Compass },
    { id: "create", label: "Create", icon: Plus },
    { id: "saved", label: "Saved", icon: Heart },
    { id: "profile", label: "Profile", icon: User },
  ];

  return (
    <nav
      aria-label="Primary"
      className="fixed bottom-0 inset-x-0 z-40 pb-safe bg-white/92 dark:bg-[#0C0C0E]/92 backdrop-blur-xl border-t border-zinc-200/80 dark:border-zinc-800/80 lg:bottom-5 lg:inset-x-auto lg:left-1/2 lg:-translate-x-1/2 lg:rounded-full lg:border lg:px-3 lg:py-1.5 lg:shadow-xl lg:shadow-black/10"
    >
      <div className="grid grid-cols-5 items-center h-16 lg:h-12 lg:flex lg:gap-1 max-w-md mx-auto lg:max-w-none">
        {items.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          const isCreate = id === "create";

          if (isCreate) {
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelect(id)}
                aria-label="Create wallpaper"
                className="flex flex-col items-center justify-center min-h-[44px] lg:mx-2"
              >
                <span
                  className={`w-11 h-11 lg:w-10 lg:h-10 rounded-full flex items-center justify-center transition-transform active:scale-95 ${
                    isActive
                      ? "bg-[#1D4ED8] text-white shadow-md shadow-[#1D4ED8]/30"
                      : "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950"
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={2.2} />
                </span>
                <span className="lg:hidden text-[10px] font-medium mt-0.5 text-zinc-600 dark:text-zinc-400">
                  {label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              className={`relative flex flex-col lg:flex-row lg:gap-1.5 items-center justify-center min-h-[44px] lg:px-4 lg:py-2 lg:rounded-full transition-colors whitespace-nowrap ${
                isActive
                  ? "text-zinc-950 dark:text-white lg:bg-zinc-100 lg:dark:bg-zinc-800/90"
                  : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
              }`}
            >
              <Icon
                className={`w-[21px] h-[21px] lg:w-4 lg:h-4 ${isActive && id === "saved" ? "fill-current" : ""}`}
                strokeWidth={isActive ? 2.2 : 1.75}
              />
              <span className="text-[10px] lg:text-xs font-medium mt-0.5 lg:mt-0">
                {label}
                {id === "saved" && savedCount > 0 ? (
                  <span className="hidden lg:inline ml-1 opacity-60 tabular-nums">
                    {savedCount}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
