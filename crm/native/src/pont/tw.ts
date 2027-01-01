
/** Couleurs du thème du nettoyeur (components/agent/theme.ts du site). Un test vérifie qu'elles restent identiques. */
export const VARS: Record<string, string> = {
  "--a-bg": "#ffffff", "--a-card": "#f0f4fc", "--a-ink": "#14213d", "--a-mute": "#667085", "--a-line": "#e3e8f2", "--a-pri": "#004aad", "--a-soft": "#e3edfb",
  "--a-ok": "#0f7a4d", "--a-okbg": "#dcf7e8", "--a-bad": "#b42318", "--a-badbg": "#fde4e1", "--a-warn": "#b54708", "--a-warnbg": "#fef0c7", "--a-dock": "#ffffff", "--a-deep": "#14213d"
};
export type Texte = { size: number; weight: number; lh: number; lhPx?: number; ls: number; lsPx?: number; color: string; align?: "left" | "center" | "right"; upper?: boolean; deco?: "underline" | "line-through"; brand?: boolean; num?: boolean; nowrap?: boolean; pre?: boolean };
export type Tw = {
  s: Record<string, any>; t: Partial<Texte>; press: Record<string, any>;
  disp?: "block" | "flex" | "grid" | "inline" | "inline-flex" | "inline-block" | "hidden";
  cols?: (number | string)[]; space?: number; divide?: string; truncate?: boolean; minScreen?: boolean; screen?: boolean; center?: boolean; pos?: "absolute" | "fixed" | "sticky" | "relative";
  fx: string[]; fit?: "cover" | "contain"; marker?: "disc" | "decimal"; offOpacity?: number; openRotate?: boolean; blur?: boolean; accent?: string; minZero?: boolean; wAuto?: boolean; fitW?: boolean; rang?: number; span?: number; ring?: { w: number; c: string }; placeholder?: string;
};
const SIZES: Record<string, [number, number]> = { xs: [12, 16], sm: [14, 20], base: [16, 24], lg: [18, 28], xl: [20, 28], "2xl": [24, 32], "3xl": [30, 36] };
const WEIGHTS: Record<string, number> = { normal: 400, medium: 500, semibold: 600, bold: 700, extrabold: 800 };
const LEAD: Record<string, number> = { none: 1, tight: 1.25, snug: 1.375, normal: 1.5, relaxed: 1.625 };
const TRACK: Record<string, number> = { tight: -0.025, tighter: -0.05, normal: 0, wide: 0.025, wider: 0.05, widest: 0.1 };
const RADIUS: Record<string, number> = { "": 4, sm: 2, md: 6, lg: 8, xl: 12, "2xl": 16, "3xl": 24, full: 9999, none: 0 };
const MAXW: Record<string, number> = { xs: 320, sm: 384, md: 448, lg: 512, xl: 576, "2xl": 672, "3xl": 768, "5xl": 1024 };
const NAMED: Record<string, string> = {
  white: "#ffffff", black: "#000000", transparent: "transparent",
  // Espace client : les noms de couleurs du CRM prennent ici les couleurs de l'application, pour que tous les espaces se ressemblent.
  background: "#ffffff", foreground: "#14213d", card: "#f0f4fc", "card-foreground": "#14213d", "muted-foreground": "#667085", muted: "#e3edfb", primary: "#004aad", "primary-foreground": "#ffffff", secondary: "#e3edfb", "secondary-foreground": "#14213d", border: "#e3e8f2",
  "orange-50": "#fff7ed", "orange-500": "#f97316", "orange-600": "#ea580c", "orange-700": "#c2410c", "emerald-50": "#ecfdf5", "emerald-500": "#10b981", "emerald-600": "#059669", "emerald-700": "#047857",
  "red-50": "#fef2f2", "red-600": "#dc2626", "red-700": "#b91c1c", "violet-500": "#8b5cf6", "slate-100": "#f1f5f9", "slate-400": "#94a3b8", "slate-700": "#334155"
};

const rgba = (hex: string, a: number) => { const h = hex.replace("#", ""), f = h.length === 3 ? [...h].map((c) => c + c).join("") : h; return `rgba(${parseInt(f.slice(0, 2), 16)},${parseInt(f.slice(2, 4), 16)},${parseInt(f.slice(4, 6), 16)},${a})`; };
/** « var(--a-pri) », « #abc », « white/20 », « [var(--a-bg)]/90 »… */
export function couleur(v: string, cur = VARS["--a-ink"]!): string | null {
  let m = /^(.*)\/(\d+)$/.exec(v), a = 1;
  if (m) { v = m[1]!; a = Number(m[2]) / 100; }
  v = v.replace(/^\[|\]$/g, "");
  if (v === "current" || v === "currentColor") return cur;
  m = /^var\((--[a-z-]+)(?:,[^)]*)?\)$/.exec(v);
  const c = m ? VARS[m[1]!] : NAMED[v] ?? (/^#|^rgba?\(/.test(v) ? v : undefined);
  if (!c) return null;
  return a < 1 && c.startsWith("#") ? rgba(c, a) : c;
}
export const vars = (css: string) => css.replace(/var\((--[a-z-]+)\)/g, (x, n) => VARS[n] ?? x);

/** Longueur Tailwind : 4 → 16 ; 1/2 → 50 % ; [22px], [.6rem], [85%], [calc(1rem+env(safe-area-inset-top))]. */
function longueur(v: string, safe: { top: number; bottom: number }): number | string | null {
  if (v === "px") return 1; if (v === "full") return "100%"; if (v === "auto") return "auto";
  let m = /^(\d+)\/(\d+)$/.exec(v); if (m) return `${(Number(m[1]) / Number(m[2])) * 100}%`;
  if (/^\d+(\.\d+)?$/.test(v)) return Number(v) * 4;
  if (!v.startsWith("[")) return null;
  const i = v.slice(1, -1);
  m = /^(-?[\d.]+)(px|rem|%)$/.exec(i); if (m) return m[2] === "%" ? `${m[1]}%` : Number(m[1]) * (m[2] === "rem" ? 16 : 1);
  m = /^calc\(([\d.]+)rem\+env\(safe-area-inset-(top|bottom)\)\)$/.exec(i); if (m) return Number(m[1]) * 16 + safe[m[2] as "top" | "bottom"];
  m = /^calc\(100%-([\d.]+)rem\)$/.exec(i); if (m) return "100%";
  return null;
}
const neg = (x: number | string | null) => (typeof x === "number" ? -x : typeof x === "string" ? `-${x}` : x);
const SIDES: Record<string, string[]> = { "": [""], x: ["Left", "Right"], y: ["Top", "Bottom"], t: ["Top"], b: ["Bottom"], l: ["Left"], r: ["Right"] };

export function tw(cls: string, safe = { top: 0, bottom: 0 }): Tw {
  const k: Tw = { s: {}, t: {}, press: {}, fx: [] }, s = k.s, t = k.t;
  for (const raw of cls.split(/\s+/)) {
    if (!raw) continue;
    if (/^(sm|md|lg|xl|print|hover|focus-visible|focus|motion-reduce|dark):/.test(raw)) continue;
    let c = raw.startsWith("!") ? raw.slice(1) : raw;
    if (c.startsWith("placeholder:text-")) { k.placeholder = couleur(c.slice(17)) ?? undefined; continue; }
    if (c.startsWith("disabled:")) { const m = /opacity-(\d+)/.exec(c); if (m) k.offOpacity = Number(m[1]) / 100; continue; }
    if (c.startsWith("active:")) { c = c.slice(7); let m = /^opacity-(\d+)$/.exec(c); if (m) k.press.opacity = Number(m[1]) / 100; m = /^scale-\[?([\d.]+)\]?$/.exec(c); if (m) k.press.scale = Number(m[1]) > 2 ? Number(m[1]) / 100 : Number(m[1]); if (c.startsWith("bg-")) k.press.bg = couleur(c.slice(3)); continue; }
    if (c === "group-open:rotate-180") { k.openRotate = true; continue; }
    if (c.includes(":")) continue;
    const moins = c.startsWith("-"); if (moins) c = c.slice(1);
    // Mots entiers
    switch (c) {
      case "block": case "flex": case "grid": case "inline": case "inline-flex": case "inline-block": case "hidden": k.disp = c; continue;
      case "flex-col": s.flexDirection = "column"; continue; case "flex-row": s.flexDirection = "row"; continue; case "flex-wrap": s.flexWrap = "wrap"; continue;
      case "flex-1": s.flexGrow = 1; s.flexShrink = 1; s.flexBasis = 0; continue; case "shrink-0": s.flexShrink = 0; continue;
      case "items-center": s.alignItems = "center"; continue; case "items-start": s.alignItems = "flex-start"; continue; case "items-end": s.alignItems = "flex-end"; continue; case "items-baseline": s.alignItems = "baseline"; continue;
      case "justify-center": s.justifyContent = "center"; continue; case "justify-between": s.justifyContent = "space-between"; continue; case "justify-end": s.justifyContent = "flex-end"; continue; case "justify-start": s.justifyContent = "flex-start"; continue;
      case "absolute": case "fixed": case "sticky": case "relative": k.pos = c; if (c === "absolute") s.position = "absolute"; continue;
      case "overflow-hidden": s.overflow = "hidden"; continue; case "truncate": k.truncate = true; continue; case "pointer-events-none": s.pointerEvents = "none"; continue;
      case "uppercase": t.upper = true; continue; case "underline": t.deco = "underline"; continue; case "line-through": t.deco = "line-through"; continue;
      case "text-left": t.align = "left"; continue; case "text-center": t.align = "center"; continue; case "text-right": t.align = "right"; continue;
      case "whitespace-nowrap": t.nowrap = true; continue; case "whitespace-pre-wrap": t.pre = true; continue;
      case "num": t.num = true; continue; case "pce-title": t.brand = true; t.weight = 700; t.ls = -0.005; continue; case "a-brand": case "pce-brand": t.brand = true; t.weight = 700; t.ls = c === "a-brand" ? -0.005 : 0.02; if (c === "pce-brand") { t.lh = 1.15; (t as any)._lh = 1; } continue; case "a-brand-sub": case "pce-brand-sub": t.ls = 0.42; continue;
      case "border": s.borderWidth = 1; s.borderColor ??= VARS["--a-line"]; continue; case "divide-y": k.divide ??= VARS["--a-line"]; continue;
      case "object-cover": k.fit = "cover"; continue; case "object-contain": k.fit = "contain"; continue;
      case "list-disc": k.marker = "disc"; continue; case "list-decimal": k.marker = "decimal"; continue;
      case "min-h-screen": k.minScreen = true; continue; case "h-screen": k.screen = true; continue; case "w-fit": k.fitW = true; s.alignSelf ??= "flex-start"; continue; case "w-auto": k.wAuto = true; continue; case "w-px": s.width = 1; continue;
      case "min-w-0": k.minZero = true; s.minWidth = 0; continue; case "min-h-0": k.minZero = true; s.minHeight = 0; continue;
      case "animate-pulse": case "animate-ping": k.fx.push(c); continue; case "shadow-sm": s.boxShadow = "0 1px 2px rgba(0,0,0,0.05)"; continue; case "shadow": s.boxShadow = "0 1px 3px rgba(0,0,0,0.1)"; continue; case "shadow-lg": s.boxShadow = "0 10px 15px -3px rgba(0,0,0,0.1)"; continue;
      case "ring-2": case "ring-8": k.ring = { w: Number(c.slice(5)), c: k.ring?.c ?? VARS["--a-pri"]! }; continue; case "mx-auto": k.center = true; continue; case "ml-auto": s.marginLeft = "auto"; continue; case "rotate-180": s.transform = [{ rotate: "180deg" }]; continue;
      case "blur-2xl": case "blur-3xl": k.blur = true; continue; case "pce-hero": k.fx.push(c); s.boxShadow = "0 24px 48px -24px rgba(0,46,120,0.65)"; s.zIndex = 1; continue;
    }
    if (c.startsWith("fx-")) { k.fx.push(c); continue; }
    let m: RegExpExecArray | null;
    if ((m = /^(p|m)([xytblr]?)-(.+)$/.exec(c))) { const l = longueur(m[3]!, safe); if (l != null) { for (const side of SIDES[m[2]!]!) s[(m[1] === "p" ? "padding" : "margin") + side] = moins ? neg(l) : l; continue; } }
    if ((m = /^(w|h|min-w|min-h|max-w|max-h)-(.+)$/.exec(c))) {
      const key = { w: "width", h: "height", "min-w": "minWidth", "min-h": "minHeight", "max-w": "maxWidth", "max-h": "maxHeight" }[m[1]!]!;
      const l = m[1] === "max-w" && MAXW[m[2]!] ? MAXW[m[2]!]! : /^\[\d+vh\]$/.test(m[2]!) ? null : longueur(m[2]!, safe);
      if (l != null) s[key] = l; else if (/vh\]$/.test(m[2]!)) k.minScreen = true; continue;
    }
    if ((m = /^gap-(x-|y-)?(.+)$/.exec(c))) { const l = longueur(m[2]!, safe); if (l != null) { if (m[1] !== "y-") s.columnGap = l; if (m[1] !== "x-") s.rowGap = l; } continue; }
    if ((m = /^space-y-(.+)$/.exec(c))) { k.space = longueur(m[1]!, safe) as number; continue; }
    if ((m = /^inset-(x-|y-)?(.+)$/.exec(c))) { const l = longueur(m[2]!, safe), v = (moins ? neg(l) : l) as number; if (m[1] !== "y-") { s.left = v; s.right = v; } if (m[1] !== "x-") { s.top = v; s.bottom = v; } continue; }
    if ((m = /^(top|bottom|left|right)-(.+)$/.exec(c))) { const l = longueur(m[2]!, safe); s[m[1]!] = moins ? neg(l) : l; continue; }
    if ((m = /^z-(\d+)$/.exec(c))) { s.zIndex = Number(m[1]); continue; }
    if ((m = /^opacity-(?:(\d+)|\[([\d.]+)\])$/.exec(c))) { s.opacity = m[1] ? Number(m[1]) / 100 : Number(m[2]); continue; }
    if ((m = /^rounded(-t|-b)?(?:-(.+))?$/.exec(c))) { const a = /^\[([\d.]+)(px|rem)\]$/.exec(m[2] ?? ""), r = a ? Number(a[1]) * (a[2] === "rem" ? 16 : 1) : RADIUS[m[2] ?? ""]; if (r != null) { if (m[1] === "-t") { s.borderTopLeftRadius = r; s.borderTopRightRadius = r; } else if (m[1] === "-b") { s.borderBottomLeftRadius = r; s.borderBottomRightRadius = r; } else s.borderRadius = r; } continue; }
    if ((m = /^border(?:-(t|b|l|r))?-?(\d)?$/.exec(c)) ) { const w = m[2] ? Number(m[2]) : 1; const side = m[1] ? { t: "Top", b: "Bottom", l: "Left", r: "Right" }[m[1]] : ""; s[`border${side}Width`] = w; s.borderColor ??= VARS["--a-line"]; continue; }
    if ((m = /^border-(.+)$/.exec(c))) { const v = couleur(m[1]!); if (v) s.borderColor = v; continue; }
    if ((m = /^divide-(.+)$/.exec(c))) { k.divide = couleur(m[1]!) ?? k.divide; continue; }
    if ((m = /^ring-(.+)$/.exec(c))) { const v = couleur(m[1]!); if (v) k.ring = { w: k.ring?.w ?? 2, c: v }; continue; }
    if ((m = /^accent-(.+)$/.exec(c))) { k.accent = couleur(m[1]!) ?? undefined; continue; }
    if ((m = /^bg-\[(linear-gradient\(.+\))\]$/.exec(c))) { s.backgroundImage = vars(m[1]!.replace(/_/g, " ")).replace("transparent", "rgba(240,244,252,0)"); continue; }
    if ((m = /^bg-(.+)$/.exec(c))) { const v = couleur(m[1]!); if (v) s.backgroundColor = v; continue; }
    if ((m = /^shadow-\[(.+)\]$/.exec(c))) { s.boxShadow = vars(m[1]!.replace(/_/g, " ")); continue; }
    if ((m = /^font-(.+)$/.exec(c)) && WEIGHTS[m[1]!]) { t.weight = WEIGHTS[m[1]!]; continue; }
    if ((m = /^leading-(?:\[([\d.]+)\]|(.+))$/.exec(c))) { t.lh = m[1] ? Number(m[1]) : LEAD[m[2]!] ?? 1.5; t.lhPx = undefined; (t as any)._lh = 1; continue; }
    if ((m = /^tracking-(?:\[([\d.]+)em\]|(.+))$/.exec(c))) { t.ls = m[1] ? Number(m[1]) : TRACK[m[2]!] ?? 0; continue; }
    if ((m = /^text-(.+)$/.exec(c))) {
      const z = SIZES[m[1]!]; if (z) { t.size = z[0]; if (!(t as any)._lh) t.lhPx = z[1]; continue; }
      const px = /^\[(?:clamp\()?([\d.]+)px(?:,.*\))?\]$/.exec(m[1]!); if (px) { t.size = Number(px[1]); continue; }
      const v = couleur(m[1]!); if (v) t.color = v; continue;
    }
    if ((m = /^col-span-(\d+)$/.exec(c))) { k.span = Number(m[1]); continue; }
    if ((m = /^grid-cols-(?:(\d+)|\[(.+)\])$/.exec(c))) { k.cols = m[1] ? Array(Number(m[1])).fill(1) : m[2]!.split("_").map((x) => (/^(\d+)px$/.test(x) ? `${parseInt(x)}` : Number(/([\d.]+)fr/.exec(x)?.[1] ?? 1))); continue; }
  }
  return k;
}

const FAMILY: Record<number, string> = { 400: "Inter_400Regular", 500: "Inter_500Medium", 600: "Inter_600SemiBold", 700: "Inter_700Bold", 800: "Inter_800ExtraBold" };
export function styleTexte(t: Texte): Record<string, any> {
  return {
    color: t.color, fontSize: t.size, fontFamily: t.brand ? (t.weight >= 700 ? "Cinzel_700Bold" : "Cinzel_600SemiBold") : FAMILY[t.weight] ?? FAMILY[400],
    lineHeight: Math.round((t.lhPx ?? t.lh * t.size) * 10) / 10, letterSpacing: Math.round((t.lsPx ?? t.ls * t.size) * 1000) / 1000, textAlign: t.align ?? "left",
    ...(t.upper ? { textTransform: "uppercase" } : { textTransform: "none" }), textDecorationLine: t.deco ?? "none", ...(t.num ? { fontVariant: ["tabular-nums"] } : {})
  };
}
