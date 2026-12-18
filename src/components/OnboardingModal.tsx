import { useState } from "react";
import { X } from "lucide-react";
import { COLOR_PRESETS, ONBOARDING_STYLES } from "../data/catalog";

interface OnboardingModalProps {
  open: boolean;
  initialStyles: string[];
  initialColors: string[];
  onClose: () => void;
  onSave: (styles: string[], colors: string[]) => void;
}

export function OnboardingModal({
  open,
  initialStyles,
  initialColors,
  onClose,
  onSave,
}: OnboardingModalProps) {
  const [styles, setStyles] = useState<string[]>(initialStyles);
  const [colors, setColors] = useState<string[]>(initialColors);

  if (!open) return null;

  const toggleStyle = (style: string) => {
    setStyles((prev) =>
      prev.includes(style) ? prev.filter((s) => s !== style) : [...prev, style]
    );
  };

  const toggleColor = (colorId: string) => {
    setColors((prev) =>
      prev.includes(colorId) ? prev.filter((c) => c !== colorId) : [...prev, colorId]
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Personalize your taste"
    >
      <div className="relative w-full max-w-lg rounded-3xl bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 p-6 sm:p-8 shadow-2xl space-y-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close personalization"
          className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          <X className="w-4 h-4" />
        </button>

        <div>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Personalize Solace
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-normal text-zinc-950 dark:text-white">
            Tune what greets you
          </h2>
          <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
            Pick a few visual aesthetics and tones so Home and Explore lean toward your taste.
          </p>
        </div>

        <div>
          <span className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2.5">
            Visual aesthetics
          </span>
          <div className="flex flex-wrap gap-2">
            {ONBOARDING_STYLES.map((style) => {
              const active = styles.includes(style);
              return (
                <button
                  key={style}
                  type="button"
                  onClick={() => toggleStyle(style)}
                  className={`px-3.5 py-2 rounded-full text-xs font-medium border transition-colors ${
                    active
                      ? "bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-950 dark:border-white"
                      : "border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400"
                  }`}
                >
                  {style}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2.5">
            Colour palette mood
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {COLOR_PRESETS.map((c) => {
              const active = colors.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleColor(c.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${
                    active
                      ? "border-[#1D4ED8] bg-[#1D4ED8]/8 text-[#1D4ED8] dark:text-[#93C5FD]"
                      : "border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300"
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full shrink-0 border border-black/10"
                    style={{ background: `linear-gradient(135deg, ${c.swatch}, ${c.secondary})` }}
                  />
                  <span className="truncate">{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={() => onSave(styles, colors)}
            className="px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium"
          >
            Save Preferences
          </button>
        </div>
      </div>
    </div>
  );
}
