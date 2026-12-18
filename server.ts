import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in the server environment.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function getProviderStatus() {
  const geminiTextConfigured = Boolean(process.env.GEMINI_API_KEY);
  const geminiImagesEnabled =
    Boolean(process.env.GEMINI_API_KEY) &&
    process.env.ENABLE_GEMINI_IMAGES === "true";
  const externalProvider = process.env.IMAGE_PROVIDER || "none";

  return {
    textProviderConfigured: geminiTextConfigured,
    imageProviderConfigured: geminiImagesEnabled || externalProvider !== "none",
    activeImageProvider: geminiImagesEnabled
      ? "gemini-3.1-flash-lite-image"
      : externalProvider !== "none"
        ? externalProvider
        : "procedural-and-curated",
    providers: [
      {
        id: "gemini-text",
        label: "Gemini 4 Hydrogen (Art Direction, Semantic Search & Affirmations)",
        configured: geminiTextConfigured,
        note: geminiTextConfigured
          ? "Active server-side"
          : "Missing GEMINI_API_KEY secret",
      },
      {
        id: "gemini-image",
        label: "Gemini Image Generation (Optional Paid Tier)",
        configured: geminiImagesEnabled,
        note: geminiImagesEnabled
          ? "Active for original raster image generation"
          : "Not enabled — Solace uses curated photography and original procedural compositions",
      },
    ],
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/providers/status", (_req, res) => {
    res.json(getProviderStatus());
  });

  // Natural-language semantic wallpaper search
  app.post("/api/search/semantic", async (req, res) => {
    const { query = "", items = [] } = req.body ?? {};
    const trimmed = String(query).trim();
    if (!trimmed) {
      return res.json({ matchedIds: [], intent: "", mode: "empty" });
    }

    try {
      const ai = getGeminiClient();
      const summary = (Array.isArray(items) ? items.slice(0, 60) : [])
        .map(
          (w: {
            id: string;
            title: string;
            category: string;
            description: string;
            tags?: string[];
            dominantColors?: string[];
            tone?: string;
            showText?: boolean;
          }) =>
            `- id:${w.id} | title:${w.title} | cat:${w.category} | tone:${w.tone || "neutral"} | text:${w.showText ? "yes" : "no"} | colors:${(w.dominantColors || []).join(",")} | tags:${(w.tags || []).join(",")} | desc:${w.description}`
        )
        .join("\n");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: [
          `User wallpaper search query: "${trimmed}"`,
          ``,
          `Catalog:`,
          summary,
          ``,
          `Return the IDs of the most visually and emotionally relevant wallpapers ordered from best match to weakest match (up to 12 IDs). Understand visual mood, colour intent, dark/light preference, and whether the user wants words/affirmations or pure imagery.`,
        ].join("\n"),
        config: {
          systemInstruction:
            "You are a visual search engine for a premium minimalist wallpaper app. Match user visual intent, mood, lighting, color palette, and subject strictly against the provided catalog IDs.",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              matchedIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Ranked list of matching wallpaper IDs from the catalog",
              },
              intent: {
                type: Type.STRING,
                description: "Concise 5 to 12 word summary of the visual mood understood",
              },
            },
            required: ["matchedIds", "intent"],
          },
        },
      });

      const raw = response.text?.trim();
      if (!raw) throw new Error("Empty semantic search response.");
      const parsed = JSON.parse(raw);
      return res.json({
        matchedIds: Array.isArray(parsed.matchedIds) ? parsed.matchedIds : [],
        intent: parsed.intent || "",
        mode: "semantic",
      });
    } catch (err) {
      console.error("Semantic search fallback:", err);
      const tokens = trimmed
        .toLowerCase()
        .split(/\s+/)
        .filter((t) => t.length > 1);
      const scored = (Array.isArray(items) ? items : [])
        .map((w: { id: string; title: string; category: string; description: string; tags?: string[]; dominantColors?: string[]; tone?: string }) => {
          const hay = [
            w.title,
            w.category,
            w.description,
            w.tone || "",
            ...(w.tags || []),
            ...(w.dominantColors || []),
          ]
            .join(" ")
            .toLowerCase();
          let score = 0;
          for (const t of tokens) {
            if (hay.includes(t)) score += 2;
          }
          return { id: w.id, score };
        })
        .filter((x: { score: number }) => x.score > 0)
        .sort((a: { score: number }, b: { score: number }) => b.score - a.score)
        .map((x: { id: string }) => x.id);

      return res.json({
        matchedIds: scored,
        intent: "Keyword match",
        mode: "keyword",
      });
    }
  });

  // Multi-variation Personalized Studio Generator
  app.post("/api/studio/generate", async (req, res) => {
    try {
      const {
        goal = "Peace and calm",
        aesthetic = "Minimalist",
        colors = ["Warm beige"],
        customPrompt = "",
        textPreference = "no-text",
        customText = "",
        aspectRatio = "9:16",
        variationCount = 3,
      } = req.body ?? {};

      const safeCount = Math.min(4, Math.max(1, Number(variationCount) || 3));
      const colorList = Array.isArray(colors) && colors.length ? colors.join(", ") : "Warm beige";

      const ai = getGeminiClient();

      const textInstruction =
        textPreference === "no-text"
          ? `The user chose NO TEXT. Set showText=false, affirmation="", subtext="" (still write a poetic 2-4 word artwork title).`
          : textPreference === "custom-text" && customText.trim()
            ? `Use the user's exact custom text as affirmation: "${customText.trim()}". Set showText=true and supply a quiet 2-word subtext.`
            : textPreference === "motivational-quote"
              ? `Write a sharp, grounded, non-cliché motivational line (4 to 10 words, zero exclamation marks). Set showText=true.`
              : `Write a deeply honest, understated, human positive affirmation (4 to 12 words, zero exclamation marks, e.g. "Become someone you can rely on." or "Quiet progress is still progress."). Set showText=true.`;

      const prompt = [
        `Design ${safeCount} visually DISTINCT, museum-grade wallpaper compositions for a premium mobile wallpaper app.`,
        `- Goal / feeling: ${goal}`,
        `- Aesthetic direction: ${aesthetic}`,
        `- Colour preference: ${colorList}`,
        `- User visual description: ${customPrompt.trim() || "Surprise me with calm, refined composition"}`,
        `- Format ratio: ${aspectRatio}`,
        `- Text directive: ${textInstruction}`,
        ``,
        `IMPORTANT: Each of the ${safeCount} variations MUST use a DIFFERENT motif from this list:`,
        `horizon, orbit, arches, waves, botanical, prism, eclipse, monolith, zen-ripples, aurora`,
        `And each variation MUST have genuinely distinct color hex balance, lighting position (glowX/glowY), and gradient angle—never simple clones.`,
        `Ensure strong WCAG AA contrast between textColor and background colors.`,
        `If the aesthetic/description is naturally photographic (e.g. moon, mountains, forest, beach, concrete, desert, olive, sunset, zen garden, silk), optionally set suggestedBackdropId to one of: w-obsidian-moon, w-sand-dune, w-brutalist-light, w-obsidian-silk, w-emerald-canopy, w-zen-stone, w-retro-sunset, w-starfield-ridge, w-dawn-horizon, w-botanical-sunlight, w-coastal-stillness, w-solar-arches, w-alpine-meadow, w-celestial-dusk (leave empty string if pure procedural art fits better).`,
      ].join("\n");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction:
            "You are a senior visual art director at an Apple Design Award wallpaper studio. You compose restrained, ultra-minimal, high-craft color studies and honest, non-cheesy affirmations.",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              variations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    category: { type: Type.STRING },
                    tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                    dominantColors: { type: Type.ARRAY, items: { type: Type.STRING } },
                    tone: { type: Type.STRING, description: "light or dark" },
                    affirmation: { type: Type.STRING },
                    subtext: { type: Type.STRING },
                    showText: { type: Type.BOOLEAN },
                    suggestedBackdropId: { type: Type.STRING },
                    artRecipe: {
                      type: Type.OBJECT,
                      properties: {
                        motif: { type: Type.STRING },
                        gradientAngle: { type: Type.NUMBER },
                        glowX: { type: Type.NUMBER },
                        glowY: { type: Type.NUMBER },
                        grainIntensity: { type: Type.NUMBER },
                        suggestedFont: { type: Type.STRING },
                        suggestedPosition: { type: Type.STRING },
                        palette: {
                          type: Type.OBJECT,
                          properties: {
                            bgTop: { type: Type.STRING },
                            bgMid: { type: Type.STRING },
                            bgBottom: { type: Type.STRING },
                            glowPrimary: { type: Type.STRING },
                            glowSecondary: { type: Type.STRING },
                            accentLine: { type: Type.STRING },
                            textColor: { type: Type.STRING },
                            scrimColor: { type: Type.STRING },
                          },
                          required: [
                            "bgTop",
                            "bgMid",
                            "bgBottom",
                            "glowPrimary",
                            "glowSecondary",
                            "accentLine",
                            "textColor",
                            "scrimColor",
                          ],
                        },
                      },
                      required: [
                        "motif",
                        "gradientAngle",
                        "glowX",
                        "glowY",
                        "grainIntensity",
                        "suggestedFont",
                        "suggestedPosition",
                        "palette",
                      ],
                    },
                  },
                  required: [
                    "title",
                    "description",
                    "category",
                    "tags",
                    "dominantColors",
                    "tone",
                    "affirmation",
                    "subtext",
                    "showText",
                    "artRecipe",
                  ],
                },
              },
            },
            required: ["variations"],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: "Gemini returned an empty response." });
      }
      const parsed = JSON.parse(rawText);
      const validMotifs = [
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

      const variations = (parsed.variations || []).map(
        (v: { artRecipe?: { motif?: string; suggestedFont?: string; suggestedPosition?: string } }, idx: number) => {
          const recipe = v.artRecipe ?? {};
          const motif =
            recipe.motif && validMotifs.includes(recipe.motif)
              ? recipe.motif
              : validMotifs[idx % validMotifs.length];
          const font =
            recipe.suggestedFont === "sans" || recipe.suggestedFont === "mono"
              ? recipe.suggestedFont
              : "serif";
          const pos =
            recipe.suggestedPosition === "center" || recipe.suggestedPosition === "lower"
              ? recipe.suggestedPosition
              : "upper";
          return {
            ...v,
            sourceType: "procedural",
            artRecipe: {
              ...recipe,
              motif,
              suggestedFont: font,
              suggestedPosition: pos,
              seed: idx + 1 + Math.floor(Math.random() * 50),
            },
          };
        }
      );

      return res.json({
        variations,
        providerInfo: getProviderStatus(),
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Failed to generate wallpaper variations.";
      console.error("Studio generation error:", error);
      const status =
        message.includes("API_KEY") || message.includes("403")
          ? 403
          : message.includes("429")
            ? 429
            : 500;
      return res.status(status).json({ error: message });
    }
  });

  // Affirmation Engine remix
  app.post("/api/affirmations/remix", async (req, res) => {
    try {
      const {
        intention = "Calm & Grounding",
        personalNote = "",
        tone = "Grounded",
        currentAffirmation = "",
      } = req.body ?? {};

      const ai = getGeminiClient();

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: [
          `Write ONE honest, natural, understated positive affirmation for a minimalist phone wallpaper.`,
          `Intention: ${intention}`,
          `Personal context: ${personalNote.trim() || "Everyday calm and self-trust"}`,
          `Tone direction: ${tone}`,
          currentAffirmation ? `Different from: "${currentAffirmation}"` : "",
          `Quality bar: Think "Become someone you can rely on.", "Quiet progress is still progress.", "Give yourself room to grow.", "Your pace is still a pace.", "Let today be enough."`,
          `Banned: cringe quotes, fake positivity, hustle culture, exclamation marks, long sentences.`,
        ]
          .filter(Boolean)
          .join("\n"),
        config: {
          systemInstruction:
            "You write deeply grounded, restrained affirmations that belong in a minimalist editorial design studio.",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              affirmation: { type: Type.STRING },
              subtext: { type: Type.STRING },
            },
            required: ["title", "affirmation", "subtext"],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: "Gemini returned an empty response." });
      }
      return res.json(JSON.parse(rawText));
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Failed to remix affirmation.";
      console.error("Affirmation remix error:", error);
      return res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === "production") {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Solace server running on http://localhost:${PORT}`);
  });
}

startServer();
