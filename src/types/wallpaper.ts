export type AppTab = "home" | "explore" | "create" | "saved" | "profile";

export type AspectRatio = "9:16" | "9:19.5" | "16:9" | "4:3" | "1:1" | "custom";

export type SourceType = "ai-generated" | "curated-photo" | "procedural";

export type WallpaperCategory =
  | "Minimal"
  | "Abstract"
  | "Nature"
  | "Architecture"
  | "Cinematic"
  | "Dark & Moody"
  | "Space & Astronomy"
  | "Typography"
  | "Positive Affirmations"
  | "Luxury"
  | "Retro & Vintage"
  | "Monochrome"
  | "Gradient Art"
  | "Mountains & Landscapes"
  | "Ocean & Beaches"
  | "Botanical"
  | "Geometric Art";

export type IntentionCategory =
  | "Calm & Grounding"
  | "Self-Belief"
  | "Deep Focus"
  | "Gratitude"
  | "Joy & Light"
  | "Rest & Renewal"
  | "Discipline"
  | "Courage"
  | "Consistency"
  | "Personal Growth";

export type StudioGoal =
  | "Peace and calm"
  | "Confidence"
  | "Motivation"
  | "Focus"
  | "Happiness"
  | "Gratitude"
  | "Discipline"
  | "Creativity"
  | "Emotional reset"
  | "Just something beautiful";

export type StudioAesthetic =
  | "Minimalist"
  | "Cinematic"
  | "Fine-art photography"
  | "Abstract"
  | "Nature"
  | "Dark aesthetic"
  | "Luxury"
  | "Soft and dreamy"
  | "Futuristic"
  | "Typography"
  | "Japanese-inspired minimalism";

export type TextPreference =
  | "no-text"
  | "short-affirmation"
  | "motivational-quote"
  | "personal-affirmation"
  | "custom-text";

export type VisualMotif =
  | "horizon"
  | "orbit"
  | "arches"
  | "waves"
  | "botanical"
  | "prism"
  | "eclipse"
  | "monolith"
  | "zen-ripples"
  | "aurora";

export type FontChoice = "serif" | "sans" | "mono";
export type TextPosition = "upper" | "center" | "lower";
export type ImageExportFormat = "png" | "jpeg" | "webp";
export type DownloadQualityTier = "standard" | "high" | "original";
export type ThemeMode = "light" | "dark";

export interface ImageAdjustments {
  zoom: number; // 1.0 - 2.2
  panX: number; // -1.0 - 1.0
  panY: number; // -1.0 - 1.0
  blur: number; // 0 - 18 px
  brightness: number; // 0.6 - 1.4
  contrast: number; // 0.7 - 1.4
  saturation: number; // 0.0 - 1.6
}

export const DEFAULT_ADJUSTMENTS: ImageAdjustments = {
  zoom: 1,
  panX: 0,
  panY: 0,
  blur: 0,
  brightness: 1,
  contrast: 1,
  saturation: 1,
};

export interface ArtPalette {
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  glowPrimary: string;
  glowSecondary: string;
  accentLine: string;
  textColor: string;
  scrimColor: string;
}

export interface ArtRecipe {
  palette: ArtPalette;
  motif: VisualMotif;
  gradientAngle: number;
  glowX: number;
  glowY: number;
  grainIntensity: number;
  suggestedFont: FontChoice;
  suggestedPosition: TextPosition;
  seed?: number;
}

export interface WallpaperItem {
  id: string;
  title: string;
  description: string;
  category: WallpaperCategory;
  tags: string[];
  collectionSlugs: string[];
  sourceType: SourceType;
  creator: string;
  license: string;
  aspectRatio: string; // e.g. "9:16", "16:9", "1179:2556"
  nativeWidth: number;
  nativeHeight: number;
  backdropUrl?: string;
  affirmation: string;
  subtext: string;
  showText: boolean;
  fontChoice: FontChoice;
  textPosition: TextPosition;
  artRecipe: ArtRecipe;
  adjustments?: ImageAdjustments;
  isTrending?: boolean;
  isRecent?: boolean;
  isDailyFrame?: boolean;
  isFeatured?: boolean;
  isPlus?: boolean;
  tone?: "light" | "dark";
  dominantColors: string[]; // descriptive keywords for recommendation & search
  createdAt: string;
}

export interface CuratedCollection {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  coverUrl?: string;
  coverWallpaperId: string;
  accentHex: string;
  isPlus?: boolean;
}

export interface DevicePreset {
  id: string;
  label: string;
  category: "iPhone" | "Android" | "Tablet" | "Desktop" | "Custom";
  width: number;
  height: number;
  aspectLabel: string;
}

export interface UserCollection {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedWallpaperEntry extends WallpaperItem {
  ownerId: string;
  collectionIds: string[];
  savedAt: string;
}

export interface DownloadEntry {
  id: string;
  ownerId: string;
  wallpaperId: string;
  title: string;
  category: string;
  sourceType: SourceType;
  width: number;
  height: number;
  format: ImageExportFormat;
  qualityTier: DownloadQualityTier;
  fileSizeBytes: number;
  deviceLabel: string;
  createdAt: string;
}

export interface UserPreferences {
  themePreference: "light" | "dark" | "system";
  preferredStyles: string[];
  preferredColors: string[];
  defaultDevicePreset: string;
  onboardingCompleted: boolean;
  plan: "free" | "plus";
  skippedIds: string[];
}

export interface ProviderStatus {
  textProviderConfigured: boolean;
  imageProviderConfigured: boolean;
  activeImageProvider: string;
  providers: {
    id: string;
    label: string;
    configured: boolean;
    note: string;
  }[];
}
