/**
 * Fabrique, à partir du logo 3D du site lui-même (components/crm/logo-3d + globals.css), tout ce que l'application affiche :
 * les deux animations, l'icône et l'écran de démarrage. À relancer si le logo du site change :
 *   SITE=http://localhost:3100 JETON=<64 caractères d'un compte de démonstration> node scripts/logo.mjs
 * Ajouter « icones » à la fin de la commande pour ne refaire que les images fixes.
 * Trois icônes, trois fonds, pour ne jamais les confondre sur l'écran du téléphone :
 *   le site = blanc (public/icons) ; l'application PCE = bleu roi ; l'application PCE Gestion = bleu nuit, bandeau « GESTION ».
 * (demande Playwright/Chromium et ffmpeg)
 */
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const SITE = process.env.SITE ?? "http://localhost:3100", JETON = process.env.JETON ?? "a".repeat(64), OUT = path.resolve(import.meta.dirname, "../assets");
const FPS = 24, tmp = mkdtempSync(path.join(tmpdir(), "logo-"));
const b = await chromium.launch();
/** Ne garde que le logo sur la page (avec les classes de ses parents, qui portent ses couleurs), sur fond transparent. */
const isole = (page, css = "") => page.evaluate((css) => {
  const t = document.querySelector(".pce-tour"), c = t.cloneNode(true), host = document.createElement("div"), anc = [];
  for (let e = t.parentElement; e && e !== document.body; e = e.parentElement) anc.unshift([...e.classList].filter((x) => /^(agent-app|a-logo|pce-porte)$/.test(x)).join(" "));
  let cur = host; for (const cl of anc) if (cl) { const d = document.createElement("div"); d.className = cl; d.style.background = "transparent"; d.dataset.theme = "light"; cur.appendChild(d); cur = d; }
  cur.appendChild(c);
  document.body.innerHTML = [...document.querySelectorAll("body style")].map((s) => s.outerHTML).join("") + `<style>${css}</style>`;
  document.body.appendChild(host); document.documentElement.style.background = document.body.style.background = "transparent";
  host.style.cssText = "position:absolute;left:60px;top:60px"; document.getAnimations().forEach((a) => a.pause());
  const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height };
}, css);
const anime = async (url, nom, boucle) => {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 })).newPage();
  await p.goto(SITE + url); await p.waitForSelector(".pce-tour", { state: "attached" });
  const r = await isole(p), clip = { x: Math.floor(r.x - 24), y: Math.floor(r.y - 24), width: Math.ceil(r.w + 48), height: Math.ceil(r.h + 48) };
  for (let i = 0; i <= 18 * FPS; i++) { await p.evaluate((t) => document.getAnimations().forEach((a) => { a.currentTime = t; }), (i * 1000) / FPS); await p.screenshot({ path: `${tmp}/${nom}-${String(i).padStart(4, "0")}.png`, omitBackground: true, clip }); }
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", `${tmp}/${nom}-%04d.png`, "-c:v", "libwebp_anim", "-pix_fmt", "yuva420p", "-quality", "72", "-loop", boucle, `${OUT}/logo/${nom}.webp`]);
  console.log(nom, clip);
};
/** Image fixe : le logo en volume, avec ou sans le nom, sur le fond voulu. */
const fixe = async (fichier, { taille, em, fond, nom, app, couleurs = "", dx = 0, dy = 0 }) => {
  const p = await (await b.newContext({ viewport: { width: taille, height: taille }, deviceScaleFactor: 1 })).newPage();
  await p.goto(`${SITE}/connexion`); await p.waitForSelector(".pce-tour", { state: "attached" }); await p.evaluate(() => document.fonts.load('700 20px var(--font-brand)').catch(() => 0));
  const police = await p.evaluate(() => getComputedStyle(document.querySelector(".pce-porte h1")).fontFamily);
  await p.evaluate(({ em, fond, nom, app, couleurs, police, dx, dy }) => {
    const t = document.querySelector(".pce-tour").cloneNode(true), css = [...document.querySelectorAll("body style")].map((s) => s.outerHTML).join("");
    document.body.innerHTML = css + `<style>html,body{margin:0;height:100%;overflow:hidden;background:${fond}}#c{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;transform:translate(${dx}px,${dy}px)}
      .pce-tour{font-size:${em}px!important;margin:0!important}.pce-tour-turn{animation:none!important;transform:rotateY(-34deg)!important}.pce-tour-bar{animation:none!important}${couleurs}
      #n{font-family:${police};font-weight:700;color:#004aad;font-size:${em * 2.55}px;line-height:1;margin-top:${em * 0.9}px;letter-spacing:.01em}#e{font-family:${police};font-weight:700;color:#454a54;font-size:${em * 1.75}px;line-height:1;margin-top:${em * 0.35}px;letter-spacing:.42em;margin-right:-.42em}</style><div id="c"></div>`;
    const c = document.getElementById("c"); c.appendChild(t); if (app) {
      // Logo clair du site (.pce-porte) sur fond foncé, puis le nom court de l'application, lisible en tout petit.
      c.className = "pce-porte"; c.style.background = "none"; c.style.minHeight = "0";
      const bande = app === "GESTION";
      c.insertAdjacentHTML("beforeend", `<div style="position:relative;z-index:1;font-family:${police};font-weight:700;color:#fff;font-size:${em * 5.1}px;line-height:1;margin-top:${em * 0.35}px;letter-spacing:.03em">PCE</div>` + (bande ? `<div style="position:relative;z-index:1;font-family:Inter,Arial,sans-serif;font-weight:700;color:#14213d;background:#fff;border-radius:99em;font-size:${em * 1.75}px;line-height:1;padding:.42em .95em .42em 1.1em;margin-top:${em * 0.35}px;letter-spacing:.15em">GESTION</div>` : ""));
    } else if (nom) c.insertAdjacentHTML("beforeend", '<div id="n">ProClean</div><div id="e">Empire</div>');
  }, { em, fond, nom, app, couleurs, police, dx, dy });
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}/${fichier}`, omitBackground: fond === "transparent" });
};
const CIEL = "radial-gradient(circle at 50% 38%,#ffffff 0%,#f0f4fc 62%,#dfe8f8 100%)";
const ROI = "radial-gradient(circle at 50% 30%,#2f7bea 0%,#0b56bd 48%,#004aad 100%)", NUIT = "radial-gradient(circle at 50% 24%,#2b4478 0%,#14213d 58%,#0b1428 100%)";
// Sur le bleu roi, la petite tour est éclaircie pour rester visible.
const CLAIRE = ".pce-porte .pce-tour-bleu i{background:linear-gradient(#d6e6ff,#8db8ff)!important}.pce-porte .pce-tour-bleu i:nth-child(3),.pce-porte .pce-tour-bleu i:nth-child(4){background:linear-gradient(#a3c6ff,#5b93ea)!important}.pce-porte .pce-tour-bleu i:nth-child(5){background:#fff!important}";
const seules = process.argv.includes("icones");
await Promise.all([
  ...(seules ? [] : [anime(`/nettoyeur/${JETON}`, "entete", "1"), anime("/connexion", "connexion", "0")]),
  fixe("images/icon.png", { taille: 1024, em: 40, fond: ROI, app: "PCE", couleurs: CLAIRE, dy: -4 }),
  fixe("images/android-icon-foreground.png", { taille: 512, em: 14, fond: "transparent", app: "PCE", couleurs: CLAIRE }),
  fixe("images/android-icon-background.png", { taille: 512, em: 0.01, fond: ROI }),
  fixe("images/demarrage.png", { taille: 640, em: 24, fond: "transparent", nom: true }),
  fixe("images/favicon.png", { taille: 48, em: 2.9, fond: "transparent" }),
  fixe("images/icon-gestion.png", { taille: 1024, em: 34, fond: NUIT, app: "GESTION", dy: -4 }),
  fixe("images/android-gestion-foreground.png", { taille: 512, em: 12, fond: "transparent", app: "GESTION" }),
  fixe("images/android-gestion-background.png", { taille: 512, em: 0.01, fond: NUIT }),
  fixe("images/demarrage-gestion.png", { taille: 640, em: 21, fond: "transparent", app: "GESTION" })
]);
await b.close(); rmSync(tmp, { recursive: true });
