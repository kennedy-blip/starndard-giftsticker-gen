import { FormEvent, useEffect, useMemo, useState } from "react";

type Mode = "all" | "stickers" | "gifs" | "gifts";
type AssetKind = "Sticker" | "GIF loop" | "Gift idea";

type Palette = {
  name: string;
  ink: string;
  primary: string;
  secondary: string;
  accent: string;
  soft: string;
};

type Trend = {
  id: string;
  label: string;
  source: string;
  detail: string;
  score: number;
  url?: string;
};

type Inspiration = {
  id: string;
  title: string;
  thumbnail: string;
  creator: string;
  license: string;
  url: string;
};

type Analysis = {
  raw: string;
  subject: string;
  mood: string;
  style: string;
  audience: string;
  occasion: string;
  icon: IconName;
  palette: Palette;
  tags: string[];
  confidence: number;
};

type GeneratedAsset = {
  id: string;
  title: string;
  subtitle: string;
  kind: AssetKind;
  prompt: string;
  svg: string;
  palette: Palette;
  motion: string;
  tags: string[];
  suggestions: string[];
};

type ApiStatus = "idle" | "loading" | "live" | "fallback" | "error";
type IconName = "star" | "heart" | "cake" | "gift" | "paw" | "game" | "bolt" | "compass" | "coffee" | "chat";

const initialPrompt = "happy birthday sticker and fun GIF for my best friend";

const palettes: Palette[] = [
  { name: "Candy pop", ink: "#26131f", primary: "#ff4f9a", secondary: "#7c3cff", accent: "#ffd166", soft: "#fff3f7" },
  { name: "Electric night", ink: "#f8fbff", primary: "#00d4ff", secondary: "#7c3cff", accent: "#ffde59", soft: "#10172a" },
  { name: "Matcha calm", ink: "#102019", primary: "#52b788", secondary: "#95d5b2", accent: "#f4d35e", soft: "#effaf2" },
  { name: "Sunset retro", ink: "#35150e", primary: "#f76f53", secondary: "#fcbf49", accent: "#2a9d8f", soft: "#fff5e8" },
  { name: "Mono luxe", ink: "#121212", primary: "#111111", secondary: "#d8b85a", accent: "#f2efe6", soft: "#f7f3ea" },
  { name: "Sky soft", ink: "#10213a", primary: "#4ea8de", secondary: "#80ffdb", accent: "#ffafcc", soft: "#edf8ff" },
];

const fallbackTrends: Trend[] = [
  { id: "fallback-1", label: "birthday reactions", source: "curated fallback", detail: "Popular celebratory sticker prompt", score: 980 },
  { id: "fallback-2", label: "cute apology stickers", source: "curated fallback", detail: "High use in chats", score: 860 },
  { id: "fallback-3", label: "weekend party GIFs", source: "curated fallback", detail: "Social reaction loop", score: 820 },
  { id: "fallback-4", label: "cozy gift ideas", source: "curated fallback", detail: "Evergreen gift search", score: 760 },
  { id: "fallback-5", label: "gamer desk gifts", source: "curated fallback", detail: "Gift recommendation seed", score: 700 },
];

const popularPrompts = [
  "cute thank you sticker for a customer",
  "funny weekend reaction GIF for group chat",
  "minimal love sticker for a partner",
  "gift ideas for a gamer under 50 dollars",
  "retro travel sticker for a beach trip",
  "congratulations sticker for a new job",
];

const modes: { id: Mode; label: string }[] = [
  { id: "all", label: "All ideas" },
  { id: "stickers", label: "Stickers" },
  { id: "gifs", label: "GIF loops" },
  { id: "gifts", label: "Gift ideas" },
];

const stopWords = new Set([
  "a",
  "an",
  "and",
  "are",
  "best",
  "for",
  "from",
  "gift",
  "gifts",
  "gif",
  "gifs",
  "idea",
  "ideas",
  "kind",
  "make",
  "my",
  "of",
  "on",
  "please",
  "sticker",
  "stickers",
  "the",
  "to",
  "with",
]);

const intentRules = [
  { words: ["birthday", "bday", "cake", "party"], mood: "celebratory", occasion: "birthday", icon: "cake" as IconName, palette: 0 },
  { words: ["love", "romantic", "partner", "crush", "heart"], mood: "warm", occasion: "love", icon: "heart" as IconName, palette: 5 },
  { words: ["sorry", "apology", "miss", "sad"], mood: "gentle", occasion: "apology", icon: "chat" as IconName, palette: 2 },
  { words: ["win", "congrats", "congratulations", "job", "success"], mood: "hype", occasion: "congratulations", icon: "star" as IconName, palette: 3 },
  { words: ["gamer", "game", "stream", "twitch", "console"], mood: "playful", occasion: "gaming", icon: "game" as IconName, palette: 1 },
  { words: ["cat", "dog", "pet", "puppy", "kitten"], mood: "cute", occasion: "pet", icon: "paw" as IconName, palette: 0 },
  { words: ["travel", "trip", "beach", "city", "vacation"], mood: "adventurous", occasion: "travel", icon: "compass" as IconName, palette: 3 },
  { words: ["coffee", "food", "brunch", "chef", "bakery"], mood: "cozy", occasion: "food", icon: "coffee" as IconName, palette: 2 },
  { words: ["angry", "wild", "fire", "hype", "viral"], mood: "high energy", occasion: "reaction", icon: "bolt" as IconName, palette: 1 },
  { words: ["present", "surprise", "holiday", "christmas", "anniversary"], mood: "thoughtful", occasion: "gift", icon: "gift" as IconName, palette: 4 },
];

const styleRules = [
  { words: ["minimal", "simple", "clean", "premium", "luxury"], style: "minimal" },
  { words: ["cute", "soft", "kawaii", "adorable"], style: "cute" },
  { words: ["retro", "vintage", "old", "classic"], style: "retro" },
  { words: ["neon", "cyber", "glow", "electric"], style: "neon" },
  { words: ["funny", "meme", "reaction", "viral"], style: "meme" },
  { words: ["hand", "drawn", "doodle", "sketch"], style: "doodle" },
];

const escapeXml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const compactTitle = (value: string, fallback: string) => {
  const cleaned = value
    .replace(/[^a-z0-9\s-]/gi, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4)
    .join(" ");

  return (cleaned || fallback).toUpperCase();
};

const wordsFrom = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

const pickSubject = (prompt: string, fallback: string) => {
  const forMatch = prompt.match(/for\s+([a-z0-9\s]{2,48})/i);
  const phrase = forMatch?.[1] || prompt;
  const keywords = wordsFrom(phrase).filter((word) => !stopWords.has(word));

  return keywords.slice(0, 3).join(" ") || fallback;
};

const analyzePrompt = (prompt: string, trends: Trend[]): Analysis => {
  const raw = prompt.trim() || initialPrompt;
  const words = wordsFrom(raw);
  const trendWords = trends.slice(0, 3).flatMap((trend) => wordsFrom(trend.label));
  const allWords = new Set([...words, ...trendWords]);
  const intent = intentRules.find((rule) => rule.words.some((word) => allWords.has(word))) || intentRules[0];
  const style = styleRules.find((rule) => rule.words.some((word) => allWords.has(word)))?.style || "bold clean";
  const audienceMatch = raw.match(/for\s+(my\s+)?([a-z0-9\s]{2,36})/i);
  const audience = audienceMatch?.[2]?.trim() || "someone special";
  const subject = pickSubject(raw, intent.occasion);
  const tags = Array.from(new Set([intent.mood, intent.occasion, style, subject, ...trendWords.slice(0, 2)])).slice(0, 6);
  const confidence = Math.min(96, 68 + tags.length * 4 + (words.length > 3 ? 8 : 0));

  return {
    raw,
    subject,
    mood: intent.mood,
    style,
    audience,
    occasion: intent.occasion,
    icon: intent.icon,
    palette: palettes[intent.palette],
    tags,
    confidence,
  };
};

const iconSvg = (icon: IconName, palette: Palette, animated: boolean) => {
  const animation = animated ? '<animateTransform attributeName="transform" type="rotate" values="-5 120 112; 5 120 112; -5 120 112" dur="1.4s" repeatCount="indefinite" />' : "";
  const common = `stroke="${palette.ink}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="${palette.accent}"`;
  const fillOnly = `fill="${palette.accent}" stroke="${palette.ink}" stroke-width="8"`;

  const icons: Record<IconName, string> = {
    star: `<path ${fillOnly} d="M120 54l18 38 42 6-30 29 7 41-37-20-37 20 7-41-30-29 42-6 18-38z" />`,
    heart: `<path ${fillOnly} d="M120 171s-58-32-58-76c0-20 15-36 35-36 12 0 22 6 29 16 7-10 17-16 29-16 20 0 35 16 35 36 0 44-70 76-70 76z" />`,
    cake: `<path ${common} d="M72 105h96v64H72z" /><path ${common} d="M64 105c16-20 34 8 50-9 14-14 27 8 42-4 13-10 24 13 28 13" /><path ${common} d="M96 82V61M120 82V54M144 82V64" />`,
    gift: `<path ${common} d="M70 93h100v80H70z" /><path ${common} d="M120 93v80M70 120h100" /><path ${common} d="M120 93c-32-6-42-32-22-38 16-4 22 16 22 38zm0 0c32-6 42-32 22-38-16-4-22 16-22 38z" />`,
    paw: `<circle ${fillOnly} cx="92" cy="90" r="15" /><circle ${fillOnly} cx="120" cy="78" r="16" /><circle ${fillOnly} cx="148" cy="90" r="15" /><path ${fillOnly} d="M84 143c0-22 18-39 36-39s36 17 36 39c0 20-15 28-36 28s-36-8-36-28z" />`,
    game: `<path ${common} d="M65 112c0-22 16-38 38-38h34c22 0 38 16 38 38v28c0 17-12 29-28 29-14 0-20-12-27-22-7 10-13 22-27 22-16 0-28-12-28-29v-28z" /><path ${common} d="M91 117h28M105 103v28M143 110h1M160 128h1" />`,
    bolt: `<path ${fillOnly} d="M132 48 72 126h42l-8 66 62-84h-42l6-60z" />`,
    compass: `<circle ${common} cx="120" cy="120" r="58" /><path ${fillOnly} d="M142 78l-17 52-45 28 17-52 45-28z" />`,
    coffee: `<path ${common} d="M75 93h84v48c0 22-18 40-40 40h-4c-22 0-40-18-40-40V93z" /><path ${common} d="M159 106h13c13 0 23 10 23 22s-10 22-23 22h-13" /><path ${common} d="M94 66c-5 9-5 16 0 24M120 60c-5 10-5 18 0 27M145 66c-5 9-5 16 0 24" />`,
    chat: `<path ${common} d="M63 77h114v75H109l-35 29 9-29H63z" /><path ${common} d="M91 113h58M91 135h38" />`,
  };

  return `<g transform-origin="120 120">${animation}${icons[icon]}</g>`;
};

const stickerPath = (index: number) => {
  const paths = [
    "M59 45c32-29 103-25 130 7 25 29 20 91-7 121-29 33-96 40-130 8-36-33-31-105 7-136z",
    "M55 67c25-35 103-38 133-5 27 30 24 96-8 125-31 28-99 27-127-5-28-31-25-78 2-115z",
    "M120 38c13 21 33 25 58 25-7 24 3 41 22 57-20 15-29 34-22 57-25 0-45 5-58 25-13-20-33-25-58-25 7-23-2-42-22-57 20-16 29-33 22-57 25 0 45-4 58-25z",
  ];

  return paths[index % paths.length];
};

const makeSvg = (assetTitle: string, subtitle: string, analysis: Analysis, kind: AssetKind, index: number, palette: Palette) => {
  const animated = kind === "GIF loop";
  const title = escapeXml(compactTitle(assetTitle, analysis.occasion));
  const small = escapeXml(subtitle.slice(0, 36));
  const bg = kind === "Gift idea" ? palette.soft : "#ffffff";
  const motionRings = animated
    ? `<g opacity="0.34" fill="none" stroke="${palette.accent}" stroke-width="6"><path d="M48 78c-16 18-21 47-10 72"><animate attributeName="opacity" values="0.1;0.7;0.1" dur="1.1s" repeatCount="indefinite" /></path><path d="M192 78c16 18 21 47 10 72"><animate attributeName="opacity" values="0.7;0.1;0.7" dur="1.1s" repeatCount="indefinite" /></path></g>`
    : "";

  return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" role="img" aria-label="${title}">
  <defs>
    <linearGradient id="g" x1="28" y1="24" x2="210" y2="220" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${palette.primary}"/>
      <stop offset="1" stop-color="${palette.secondary}"/>
    </linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="9" stdDeviation="7" flood-color="#000000" flood-opacity="0.18"/></filter>
  </defs>
  <rect width="240" height="240" rx="38" fill="${bg}"/>
  <path d="${stickerPath(index)}" fill="#fff" stroke="#fff" stroke-width="26" filter="url(#shadow)"/>
  <path d="${stickerPath(index)}" fill="url(#g)" stroke="${palette.ink}" stroke-width="5"/>
  ${motionRings}
  <g transform="translate(0 -11) scale(.82) translate(26 22)">
    ${iconSvg(analysis.icon, palette, animated)}
  </g>
  <rect x="42" y="170" width="156" height="38" rx="19" fill="#ffffff" opacity="0.94"/>
  <text x="120" y="194" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="19" font-weight="900" fill="${palette.ink}" letter-spacing="1.2">${title}</text>
  <text x="120" y="222" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="10" font-weight="700" fill="${palette.ink}" opacity="0.72">${small}</text>
</svg>`.trim();
};

const gifMotion = ["Bounce on beat", "Pulse and wink", "Spin reveal", "Slide pop", "Shake reaction", "Glow loop"];

const suggestionCopy = (analysis: Analysis, kind: AssetKind, index: number) => {
  if (kind === "Gift idea") {
    const base = analysis.occasion === "gaming" ? "desk light, thumb grips, snack crate" : analysis.occasion === "travel" ? "packing cubes, map print, instant camera strap" : analysis.occasion === "coffee" ? "blend sampler, ceramic mug, brew card" : "mini bundle, handwritten note, useful add-on";
    return [
      `Bundle: ${base}`,
      `Tone: ${analysis.mood} and ${analysis.style}`,
      `Personalize with: ${analysis.subject}`,
    ];
  }

  if (kind === "GIF loop") {
    return [
      `Motion: ${gifMotion[index % gifMotion.length]}`,
      "Best use: comments, stories, group chats",
      `Caption hook: ${compactTitle(analysis.subject, analysis.occasion)}`,
    ];
  }

  return [
    `Cut line: thick white border for chat visibility`,
    `Style: ${analysis.style} with ${analysis.palette.name.toLowerCase()} colors`,
    `Best use: DMs, sticker packs, creator replies`,
  ];
};

const generateAssets = (prompt: string, mode: Mode, trends: Trend[]) => {
  const analysis = analyzePrompt(prompt, trends);
  const order: AssetKind[] =
    mode === "all"
      ? ["Sticker", "GIF loop", "Gift idea", "Sticker", "GIF loop", "Gift idea"]
      : Array.from({ length: 6 }, () => (mode === "stickers" ? "Sticker" : mode === "gifs" ? "GIF loop" : "Gift idea"));

  return order.map((kind, index): GeneratedAsset => {
    const palette = palettes[(palettes.indexOf(analysis.palette) + index) % palettes.length];
    const trendSeed = trends[index % Math.max(1, trends.length)]?.label || analysis.occasion;
    const titleBase = kind === "Gift idea" ? `${analysis.subject} gift kit` : kind === "GIF loop" ? `${analysis.occasion} reaction` : `${analysis.subject} sticker`;
    const subtitle = kind === "Gift idea" ? `For ${analysis.audience}` : `${analysis.mood} ${analysis.style}`;
    const svg = makeSvg(titleBase, subtitle, analysis, kind, index, palette);

    return {
      id: `${kind}-${index}-${analysis.occasion}`,
      title: titleBase,
      subtitle,
      kind,
      prompt: `Create a ${analysis.style} ${kind.toLowerCase()} about ${analysis.subject}. Mood: ${analysis.mood}. Trend reference: ${trendSeed}.`,
      svg,
      palette,
      motion: kind === "GIF loop" ? gifMotion[index % gifMotion.length] : kind === "Sticker" ? "Static sticker" : "Gift recommendation",
      tags: Array.from(new Set([...analysis.tags, trendSeed])).slice(0, 5),
      suggestions: suggestionCopy(analysis, kind, index),
    };
  });
};

const svgDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

const assetFileName = (asset: GeneratedAsset, extension: "svg" | "png") => {
  const safeName = asset.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "stickergift-asset";
  return `${safeName}.${extension}`;
};

const clickDownload = (href: string, fileName: string) => {
  const link = document.createElement("a");
  link.href = href;
  link.download = fileName;
  link.rel = "noopener noreferrer";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

const openBlobFallback = (blob: Blob) => {
  const url = URL.createObjectURL(blob);
  const popup = window.open(url, "_blank", "noopener,noreferrer");
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  return Boolean(popup);
};

const downloadSvg = (asset: GeneratedAsset) => {
  const blob = new Blob([asset.svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  try {
    clickDownload(url, assetFileName(asset, "svg"));
    return "saved" as const;
  } catch {
    return openBlobFallback(blob) ? ("opened" as const) : ("error" as const);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
};

const svgToPngBlob = (svg: string, size = 1024) =>
  new Promise<Blob>((resolve, reject) => {
    const source = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const sourceUrl = URL.createObjectURL(source);
    const image = new Image();

    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");

      if (!context) {
        URL.revokeObjectURL(sourceUrl);
        reject(new Error("Canvas is not available"));
        return;
      }

      context.clearRect(0, 0, size, size);
      context.drawImage(image, 0, 0, size, size);
      URL.revokeObjectURL(sourceUrl);
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("PNG export failed"));
        }
      }, "image/png");
    };

    image.onerror = () => {
      URL.revokeObjectURL(sourceUrl);
      reject(new Error("SVG preview could not be loaded"));
    };

    image.src = sourceUrl;
  });

const downloadPng = async (asset: GeneratedAsset) => {
  const blob = await svgToPngBlob(asset.svg);
  const url = URL.createObjectURL(blob);

  try {
    clickDownload(url, assetFileName(asset, "png"));
    return "saved" as const;
  } catch {
    return openBlobFallback(blob) ? ("opened" as const) : ("error" as const);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
};

const openAssetPreview = (asset: GeneratedAsset) => {
  const blob = new Blob([asset.svg], { type: "image/svg+xml;charset=utf-8" });
  return openBlobFallback(blob);
};

const fetchJson = async (url: string) => {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json();
};

const fetchRedditUrl = async (url: string) => {
  try {
    return await fetchJson(url);
  } catch {
    const proxy = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
    return fetchJson(proxy);
  }
};

const fetchSocialTrends = async (): Promise<Trend[]> => {
  const subreddits = ["reactiongifs", "stickers", "GiftIdeas"];
  const settled = await Promise.allSettled(
    subreddits.map(async (subreddit) => {
      const json = await fetchRedditUrl(`https://www.reddit.com/r/${subreddit}/hot.json?limit=5&raw_json=1`);
      const posts = json?.data?.children || [];
      return posts.map((post: { data: { id: string; title: string; ups?: number; permalink?: string; subreddit?: string } }) => ({
        id: post.data.id,
        label: post.data.title,
        source: `r/${post.data.subreddit || subreddit}`,
        detail: "Hot social post",
        score: post.data.ups || 0,
        url: post.data.permalink ? `https://reddit.com${post.data.permalink}` : undefined,
      }));
    }),
  );

  const trends = settled
    .flatMap((result) => (result.status === "fulfilled" ? result.value : []))
    .filter((trend) => trend.label && trend.label.length > 4)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  if (!trends.length) {
    throw new Error("No social trends returned");
  }

  return trends;
};

const fetchOpenverse = async (query: string): Promise<Inspiration[]> => {
  const url = new URL("https://api.openverse.org/v1/images/");
  url.searchParams.set("q", `${query} sticker gif gift illustration`);
  url.searchParams.set("per_page", "6");
  url.searchParams.set("mature", "false");

  const json = await fetchJson(url.toString());
  const results = json?.results || [];

  return results.map((item: { id: string; title?: string; thumbnail?: string; creator?: string; license?: string; foreign_landing_url?: string }) => ({
    id: item.id,
    title: item.title || "Open licensed visual",
    thumbnail: item.thumbnail || "",
    creator: item.creator || "Unknown creator",
    license: item.license || "open license",
    url: item.foreign_landing_url || "https://openverse.org/",
  }));
};

const formatTime = (date: Date | null) => (date ? date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "not synced yet");

function AssetTile({ asset }: { asset: GeneratedAsset }) {
  const [copied, setCopied] = useState(false);
  const [downloadState, setDownloadState] = useState<"idle" | "working" | "saved" | "opened" | "error">("idle");

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(asset.prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  };

  const updateDownloadState = (state: "saved" | "opened" | "error") => {
    setDownloadState(state);
    window.setTimeout(() => setDownloadState("idle"), 1800);
  };

  const saveSvg = () => {
    setDownloadState("working");
    updateDownloadState(downloadSvg(asset));
  };

  const savePng = async () => {
    setDownloadState("working");
    try {
      updateDownloadState(await downloadPng(asset));
    } catch {
      updateDownloadState("error");
    }
  };

  const openPreview = () => {
    setDownloadState(openAssetPreview(asset) ? "opened" : "error");
    window.setTimeout(() => setDownloadState("idle"), 1800);
  };

  const downloadLabel =
    downloadState === "working" ? "Preparing" : downloadState === "saved" ? "Saved" : downloadState === "opened" ? "Opened" : downloadState === "error" ? "Try preview" : "Download SVG";

  return (
    <article className="result-card group flex h-full flex-col justify-between overflow-hidden rounded-[2rem] border border-black/10 bg-white/82 p-4 shadow-[0_24px_60px_rgba(28,22,13,0.10)] backdrop-blur">
      <div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em] text-black/45">{asset.kind}</p>
            <h3 className="mt-1 text-xl font-black tracking-tight text-[#17120e]">{asset.title}</h3>
            <p className="mt-1 text-sm text-black/55">{asset.subtitle}</p>
          </div>
          <span className="rounded-full border border-black/10 px-3 py-1 text-xs font-bold text-black/55">{asset.motion}</span>
        </div>

        <div className={`preview-shell mt-5 ${asset.kind === "GIF loop" ? "gif-loop" : "sticker-float"}`} style={{ background: asset.palette.soft }}>
          <img src={svgDataUrl(asset.svg)} alt={asset.title} className="h-full w-full object-contain p-6" />
        </div>

        <div className="mt-5 space-y-2 text-sm text-black/62">
          {asset.suggestions.map((suggestion) => (
            <p key={suggestion} className="leading-relaxed">
              {suggestion}
            </p>
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button onClick={saveSvg} className="rounded-full bg-[#17120e] px-4 py-2 text-sm font-black text-white transition hover:-translate-y-0.5 hover:bg-black">
          {downloadLabel}
        </button>
        <button onClick={savePng} className="rounded-full border border-black/15 px-4 py-2 text-sm font-black text-[#17120e] transition hover:-translate-y-0.5 hover:bg-black/5">
          PNG
        </button>
        <button onClick={openPreview} className="rounded-full border border-black/15 px-4 py-2 text-sm font-black text-[#17120e] transition hover:-translate-y-0.5 hover:bg-black/5">
          Preview
        </button>
        <button onClick={copyPrompt} className="rounded-full border border-black/15 px-4 py-2 text-sm font-black text-[#17120e] transition hover:-translate-y-0.5 hover:bg-black/5">
          {copied ? "Copied" : "Copy prompt"}
        </button>
      </div>
    </article>
  );
}

function App() {
  const [query, setQuery] = useState(initialPrompt);
  const [submittedQuery, setSubmittedQuery] = useState(initialPrompt);
  const [mode, setMode] = useState<Mode>("all");
  const [trends, setTrends] = useState<Trend[]>(fallbackTrends);
  const [trendStatus, setTrendStatus] = useState<ApiStatus>("idle");
  const [trendSyncedAt, setTrendSyncedAt] = useState<Date | null>(null);
  const [inspiration, setInspiration] = useState<Inspiration[]>([]);
  const [inspirationStatus, setInspirationStatus] = useState<ApiStatus>("idle");

  const assets = useMemo(() => generateAssets(submittedQuery, mode, trends), [submittedQuery, mode, trends]);
  const analysis = useMemo(() => analyzePrompt(submittedQuery, trends), [submittedQuery, trends]);

  const refreshTrends = async () => {
    setTrendStatus("loading");
    try {
      const liveTrends = await fetchSocialTrends();
      setTrends(liveTrends);
      setTrendStatus("live");
      setTrendSyncedAt(new Date());
    } catch {
      setTrends(fallbackTrends);
      setTrendStatus("fallback");
      setTrendSyncedAt(new Date());
    }
  };

  const refreshInspiration = async (prompt: string) => {
    setInspirationStatus("loading");
    try {
      const results = await fetchOpenverse(prompt);
      setInspiration(results);
      setInspirationStatus(results.length ? "live" : "fallback");
    } catch {
      setInspiration([]);
      setInspirationStatus("error");
    }
  };

  useEffect(() => {
    refreshTrends();
  }, []);

  useEffect(() => {
    refreshInspiration(submittedQuery);
  }, [submittedQuery]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmittedQuery(query.trim() || initialPrompt);
  };

  const usePrompt = (prompt: string) => {
    setQuery(prompt);
    setSubmittedQuery(prompt);
  };

  return (
    <main className="min-h-screen overflow-hidden bg-[#fbf4e8] text-[#17120e]">
      <section className="hero-plane relative min-h-screen px-5 py-6 sm:px-8 lg:px-12">
        <nav className="relative z-10 mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#17120e] text-sm font-black text-white shadow-xl shadow-black/15">SG</div>
            <div>
              <p className="text-lg font-black tracking-tight">StickerGift AI</p>
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-black/45">No key prototype</p>
            </div>
          </div>
          <button onClick={refreshTrends} className="rounded-full border border-black/15 bg-white/45 px-4 py-2 text-sm font-black text-[#17120e] backdrop-blur transition hover:-translate-y-0.5 hover:bg-white">
            Refresh trends
          </button>
        </nav>

        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 pt-20 lg:grid-cols-[1.02fr_0.98fr] lg:pt-24">
          <div>
            <p className="text-sm font-black uppercase tracking-[0.32em] text-black/48">Stickers, GIF loops, and gift ideas</p>
            <h1 className="mt-5 max-w-4xl text-6xl font-black leading-[0.9] tracking-[-0.08em] text-[#17120e] sm:text-7xl lg:text-8xl">
              StickerGift AI
            </h1>
            <p className="mt-6 max-w-2xl text-lg font-medium leading-8 text-black/62 sm:text-xl">
              Describe the vibe you want. The app reads the intent, checks live social signals when available, generates sticker concepts, GIF-style loops, and practical gift bundles.
            </p>

            <form onSubmit={handleSubmit} className="search-panel mt-9 overflow-hidden rounded-[2rem] border border-black/10 bg-white/78 p-3 shadow-[0_28px_80px_rgba(49,35,12,0.16)] backdrop-blur-xl">
              <label htmlFor="generator-search" className="sr-only">
                Search for a sticker, GIF, or gift idea
              </label>
              <div className="flex flex-col gap-3 md:flex-row">
                <input
                  id="generator-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Try: funny coffee reaction GIF for Monday"
                  className="min-h-16 flex-1 rounded-[1.4rem] border border-black/10 bg-[#fffaf1] px-5 text-base font-bold outline-none transition placeholder:text-black/35 focus:border-black/25 focus:bg-white"
                />
                <button type="submit" className="rounded-[1.4rem] bg-[#17120e] px-7 py-4 text-base font-black text-white transition hover:-translate-y-0.5 hover:bg-black">
                  Generate
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {modes.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className={`rounded-full px-4 py-2 text-sm font-black transition ${mode === item.id ? "bg-[#ffcf4a] text-[#17120e]" : "bg-black/5 text-black/58 hover:bg-black/10"}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </form>

            <div className="mt-6 flex flex-wrap gap-2">
              {popularPrompts.slice(0, 4).map((prompt) => (
                <button key={prompt} onClick={() => usePrompt(prompt)} className="rounded-full bg-white/55 px-4 py-2 text-sm font-bold text-black/58 backdrop-blur transition hover:-translate-y-0.5 hover:bg-white">
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          <div className="visual-stage relative min-h-[520px] lg:min-h-[640px]" aria-label="Generated preview collage">
            <div className="orbit orbit-one">
              <img src={svgDataUrl(assets[0].svg)} alt="Generated sticker preview" />
            </div>
            <div className="orbit orbit-two">
              <img src={svgDataUrl(assets[1].svg)} alt="Generated GIF preview" />
            </div>
            <div className="orbit orbit-three">
              <img src={svgDataUrl(assets[2].svg)} alt="Generated gift preview" />
            </div>
            <div className="insight-strip absolute bottom-8 left-3 right-3 rounded-[2rem] border border-white/35 bg-white/70 p-5 shadow-[0_24px_70px_rgba(26,20,12,0.18)] backdrop-blur-xl sm:left-10 sm:right-10">
              <p className="text-xs font-black uppercase tracking-[0.25em] text-black/42">Intent match</p>
              <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-3xl font-black tracking-tight">{analysis.confidence}%</p>
                  <p className="mt-1 text-sm font-bold text-black/58">
                    {analysis.mood} / {analysis.style} / {analysis.occasion}
                  </p>
                </div>
                <div className="max-w-xs text-sm font-semibold leading-6 text-black/58">Using a local intent matcher plus public trend and open-media API hooks.</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-black/10 bg-[#17120e] py-5 text-white">
        <div className="ticker-track flex min-w-max gap-5 whitespace-nowrap text-sm font-black uppercase tracking-[0.18em] text-white/72">
          {[...trends, ...trends].map((trend, index) => (
            <span key={`${trend.id}-${index}`}>Trending: {trend.label.slice(0, 64)}</span>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-sm font-black uppercase tracking-[0.28em] text-black/42">Generated workspace</p>
            <h2 className="mt-3 max-w-3xl text-4xl font-black tracking-[-0.05em] sm:text-5xl">Best matches for your search</h2>
          </div>
          <div className="rounded-[1.5rem] border border-black/10 bg-white/68 px-5 py-4 text-sm font-bold text-black/58 backdrop-blur">
            Social trends: <span className="text-[#17120e]">{trendStatus}</span> / synced {formatTime(trendSyncedAt)}
          </div>
        </div>

        <div className="mt-9 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {assets.map((asset) => (
            <AssetTile key={asset.id} asset={asset} />
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-8 px-5 pb-20 sm:px-8 lg:grid-cols-[0.92fr_1.08fr] lg:px-12">
        <div>
          <p className="text-sm font-black uppercase tracking-[0.28em] text-black/42">Live social signals</p>
          <h2 className="mt-3 text-4xl font-black tracking-[-0.05em]">Popular now</h2>
          <p className="mt-4 max-w-xl text-base font-medium leading-7 text-black/58">
            The app attempts to read public Reddit hot feeds for GIF, sticker, and gift communities through no-key endpoints. If the browser blocks them, curated fallback prompts keep the generator usable.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {trends.slice(0, 8).map((trend) => (
              <button key={trend.id} onClick={() => usePrompt(trend.label)} className="rounded-full border border-black/10 bg-white/68 px-4 py-2 text-left text-sm font-bold text-black/62 transition hover:-translate-y-0.5 hover:bg-white">
                {trend.label.slice(0, 42)}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-[2rem] border border-black/10 bg-white/70 p-5 shadow-[0_24px_70px_rgba(26,20,12,0.08)] backdrop-blur">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-black uppercase tracking-[0.22em] text-black/42">Open licensed inspiration</p>
              <h3 className="mt-2 text-2xl font-black tracking-tight">Public API references</h3>
            </div>
            <span className="rounded-full bg-black/5 px-4 py-2 text-sm font-black text-black/56">Openverse: {inspirationStatus}</span>
          </div>

          {inspiration.length ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {inspiration.map((item) => (
                <a key={item.id} href={item.url} target="_blank" rel="noreferrer" className="group grid grid-cols-[96px_1fr] gap-4 rounded-[1.5rem] border border-black/10 bg-[#fffaf1] p-3 transition hover:-translate-y-0.5 hover:bg-white">
                  <img src={item.thumbnail} alt={item.title} className="h-24 w-24 rounded-[1.1rem] object-cover" loading="lazy" />
                  <span className="min-w-0">
                    <span className="line-clamp-2 block text-sm font-black leading-5 text-[#17120e]">{item.title}</span>
                    <span className="mt-2 block text-xs font-bold text-black/48">{item.creator}</span>
                    <span className="mt-1 block text-xs font-bold uppercase tracking-[0.12em] text-black/38">{item.license}</span>
                  </span>
                </a>
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-[1.5rem] bg-[#fffaf1] p-6 text-sm font-bold leading-7 text-black/58">
              No online inspiration loaded yet. Generated assets still work locally, and the app will retry Openverse whenever you submit a new search.
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default App;