/**
 * Contrôle d'un ménage par l'IA à partir des photos du nettoyeur : « avant » = ce qu'il y a à nettoyer ; « après » = ce qui est fait, ce qui reste, verdict.
 * Actif seulement si ANTHROPIC_API_KEY est configurée ; sinon le ménage part à la direction avec la mention « analyse automatique indisponible ».
 * L'IA demande les reprises. Elle ne valide seule que si le réglage « validation automatique » est activé et qu'elle n'est pas peu sûre ; sinon la direction valide.
 */
import { PROFILS, pickEvenly, type Ecart, type Profil, type ProfilId } from "@/lib/verif-profil";

export type Img = { content_type: string; b64: string; room?: string | null };
export type ObjFlag = { object: string; room: string; why: string };
export type BeforeReport = { absent?: ObjFlag[]; items: { zone: string; todo: string }[]; level: number | null; summary: string; state?: string; tidy?: string; minutes?: number | null; zones?: string[]; tasks?: string[]; frame_rooms?: string[]; seen?: string; refilm?: { zone: string; why: string }[]; tips?: { surface: string; product: string; how: string }[] };
export type AfterReport = { objects_missing?: ObjFlag[]; damage?: ObjFlag[]; cleaned: string[]; remaining: { zone: string; why: string }[]; verdict: "ok" | "reprise"; summary: string; confidence: "haute" | "moyenne" | "faible"; missing?: string[]; rework_minutes?: number | null;
  /** Écarts non bloquants (profil bureaux / commerce) : notés pour la direction, aucune reprise demandée. */
  noted?: Ecart[]; /** Nombre de reprises déjà demandées pour ce ménage (profil à plafond). */ reprises?: number; profil?: ProfilId };

export const aiConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY?.trim());

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, max) : "");
function json(text: string): any | null {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(text.slice(a, b + 1)); } catch { return null; }
}

export function parseBefore(text: string, profil: Profil = PROFILS.inconnu): BeforeReport | null {
  const j = json(text);
  if (!j || (!Array.isArray(j.items) && !Array.isArray(j.tasks))) return null;
  const items = (Array.isArray(j.items) ? j.items : []).map((x: any) => ({ zone: str(x?.zone, 80), todo: str(x?.todo, 160) })).filter((x: any) => x.zone || x.todo).slice(0, profil.maxItems);
  const lv = Number(j.level);
  const mn = Number(j.minutes);
  // Tâches dans l'ordre à faire : si l'IA n'en donne pas, elles viennent des points relevés.
  const given = (Array.isArray(j.tasks) ? j.tasks : []).map((x: any) => str(x, 160)).filter(Boolean).slice(0, profil.maxTasks);
  const tasks = given.length ? given : items.map((x: any) => (x.zone && x.todo ? `${x.zone} : ${x.todo}` : x.zone || x.todo)).slice(0, profil.maxTasks);
  return { items, level: Number.isFinite(lv) && lv >= 1 && lv <= 5 ? Math.round(lv) : null, summary: str(j.summary, 400), state: str(j.state, 300), tidy: str(j.tidy, 300),
    minutes: Number.isFinite(mn) && mn >= 5 && mn <= 720 ? Math.round(mn) : null, zones: (Array.isArray(j.zones) ? j.zones : []).map((x: any) => str(x, 60)).filter(Boolean).slice(0, 16),
    tasks, seen: str(j.seen, 500), refilm: (Array.isArray(j.refilm) ? j.refilm : []).map((x: any) => ({ zone: str(x?.zone, 60), why: str(x?.why, 120) })).filter((x: any) => x.zone).slice(0, profil.maxRefilm), tips: (Array.isArray(j.tips) ? j.tips : []).map((x: any) => ({ surface: str(x?.surface, 60), product: str(x?.product, 120), how: str(x?.how, 200) })).filter((x: any) => x.surface && (x.product || x.how)).slice(0, profil.maxTips), frame_rooms: (Array.isArray(j.frame_rooms) ? j.frame_rooms : []).map((x: any) => str(x, 40)).slice(0, 16), absent: flags(j.absent_arrivee) };
}

/**
 * Gravité d'un écart (profil tolérant seulement) : « bloquant » si le modèle le dit ou ne dit rien (comportement prudent, comme avant), « a_noter » seulement s'il l'indique.
 * Les zones non refilmées ne bloquent jamais un lieu professionnel.
 */
const grav = (x: any): "bloquant" | "a_noter" => (x?.g === "a_noter" || x?.g === "mineur" ? "a_noter" : "bloquant");

export function parseAfter(text: string, labels: string[] = [], profil: Profil = PROFILS.inconnu): AfterReport | null {
  const j = json(text);
  if (!j || (j.verdict !== "ok" && j.verdict !== "reprise")) return null;
  const tol = profil.tolerant, noted: Ecart[] = [];
  const remaining: { zone: string; why: string; g?: "bloquant" | "a_noter" }[] = (Array.isArray(j.remaining) ? j.remaining : []).map((x: any) => ({ zone: str(x?.zone, 80), why: str(x?.why, 200), g: grav(x) })).filter((x: any) => x.zone || x.why).slice(0, 12);
  // Zones filmées avant mais absentes de la vidéo d'après : le nettoyeur doit les refilmer (3 au plus, pour ne pas le bloquer sur un détail).
  const missing = (Array.isArray(j.missing) ? j.missing : []).map((x: any) => str(x, 60)).filter(Boolean).slice(0, 3);
  for (const z of missing) {
    const why = "zone filmée à l'arrivée mais absente de la vidéo de fin : refilmez-la sous le même angle";
    if (tol) noted.push({ zone: z, why: "zone non refilmée à la fin" });
    else if (remaining.length < 12) remaining.push({ zone: z, why, g: "bloquant" });
  }
  // Tâches données au nettoyeur : celles que la vidéo de fin ne montre pas faites sont à reprendre, avec le numéro de la tâche.
  for (const t of Array.isArray(j.tasks) ? j.tasks : []) {
    const n = Math.round(Number(t?.n));
    if (t?.ok !== false || !(n >= 1) || remaining.length >= 12) continue;
    const zone = labels[n - 1] ? str(labels[n - 1], 80) : `Tâche ${n}`;
    if (!remaining.some((r: any) => r.zone === zone)) remaining.push({ zone, why: str(t?.why, 200) || "pas faite d'après la vidéo de fin", g: grav(t) });
  }
  // Profil tolérant : seuls les écarts « bloquants » restent à reprendre (3 au plus, les plus importants d'abord) ; les autres sont seulement notés.
  const blocking = tol ? remaining.filter((r) => r.g === "bloquant") : [...remaining];
  if (tol) for (const r of remaining) if (r.g === "a_noter") noted.push({ zone: r.zone, why: r.why });
  remaining.length = 0;
  for (const r of blocking.slice(0, tol ? profil.maxRemaining : 12)) remaining.push({ zone: r.zone, why: r.why });
  if (tol) for (const r of blocking.slice(profil.maxRemaining)) noted.push({ zone: r.zone, why: r.why });
  const rw = Number(j.rework_minutes);
  // Cohérence : une « reprise » sans aucun point restant n'a pas de sens ; des points restants sans verdict « reprise » non plus.
  const verdict: "ok" | "reprise" = remaining.length ? "reprise" : "ok";
  return {
    cleaned: (Array.isArray(j.cleaned) ? j.cleaned : []).map((x: any) => str(x, 120)).filter(Boolean).slice(0, 20), remaining, verdict,
    summary: str(j.summary, 500) || (verdict === "ok" ? "Le ménage paraît complet." : "Des points restent à nettoyer."),
    confidence: j.confidence === "haute" || j.confidence === "faible" ? j.confidence : "moyenne",
    objects_missing: flags(j.objects_missing), damage: flags(j.damage),
    missing, rework_minutes: remaining.length && Number.isFinite(rw) && rw >= 1 && rw <= 240 ? Math.round(rw) : null,
    ...(tol ? { noted: noted.slice(0, 8), profil: profil.id } : {})
  };
}

export type Guide = { summary: string; rooms: { room: string; steps: string[] }[]; attention: string[]; objects?: { room: string; items: string[] }[] };
const flags = (v: unknown): ObjFlag[] => (Array.isArray(v) ? v : []).map((x: any) => ({ object: str(x?.object, 80), room: str(x?.room, 60), why: str(x?.why, 160) })).filter((x) => x.object).slice(0, 12);
export type AiResult<T> = { report: T | null; error: string | null };

export function parseGuide(text: string): Guide | null {
  const j = json(text);
  if (!j || !Array.isArray(j.rooms)) return null;
  const rooms = j.rooms.map((r: any) => ({ room: str(r?.room, 60), steps: (Array.isArray(r?.steps) ? r.steps : []).map((x: any) => str(x, 160)).filter(Boolean).slice(0, 10) })).filter((r: any) => r.room && r.steps.length).slice(0, 12);
  if (!rooms.length) return null;
  const objects = (Array.isArray(j.objects) ? j.objects : []).map((r: any) => ({ room: str(r?.room, 60), items: (Array.isArray(r?.items) ? r.items : []).map((x: any) => str(x, 80)).filter(Boolean).slice(0, 25) })).filter((r: any) => r.room && r.items.length).slice(0, 12);
  return { summary: str(j.summary, 300), rooms, attention: (Array.isArray(j.attention) ? j.attention : []).map((x: any) => str(x, 160)).filter(Boolean).slice(0, 8), objects };
}

/** Raison lisible d'un échec de l'IA (affichée au patron, jamais au client). */
export function aiErrorLabel(status: number, body: string): string {
  const detail = str((json(body)?.error?.message as string) ?? "", 140);
  if (/credit balance|billing/i.test(body)) return "le compte Anthropic n'a plus de crédit : ajoutez-en sur console.anthropic.com (Plans & Billing), puis relancez l'analyse";
  if (status === 401 || status === 403) return `clé d'API refusée par Anthropic (${status})${detail ? ` : ${detail}` : ""}`;
  if (status === 404) return `modèle introuvable${detail ? ` : ${detail}` : ""}`;
  if (status === 429) return "quota ou crédit Anthropic dépassé (429)";
  if (status === 413) return "photos trop lourdes pour l'analyse";
  if (status >= 500) return `service Anthropic indisponible (${status})`;
  return `réponse ${status}${detail ? ` : ${detail}` : ""}`;
}

type Part = { type: "text"; text: string } | { type: "image"; source: { type: "base64"; media_type: string; data: string } };
const imgs = (images: Img[]): Part[] => images.flatMap((i): Part[] => [...(i.room ? [{ type: "text" as const, text: `Pièce : ${str(i.room, 60)}` }] : []), { type: "image", source: { type: "base64", media_type: i.content_type, data: i.b64 } }]);

export type AiPart = Part;
export const aiImages = imgs;
const CLEANING_SYSTEM = "Tu contrôles la propreté de lieux (logements, bureaux, commerces, parties communes) pour une entreprise de ménage. Tu regardes attentivement chaque image et tu décris uniquement ce que tu y vois réellement ; tu n'inventes rien et tu ne supposes jamais l'existence d'une pièce ou d'un objet qui n'apparaît sur aucune image. Réponds uniquement par un objet JSON valide, en français.";
/** Modèle plus rapide pour les lieux professionnels (réglage facultatif ANTHROPIC_MODEL_RAPIDE) ; sans lui, le modèle habituel. */
const fastModel = () => process.env.ANTHROPIC_MODEL_RAPIDE?.trim() || undefined;
async function ask(content: Part[], profil: Profil = PROFILS.inconnu, tokens = 4000, timeoutMs?: number) { return askWith(CLEANING_SYSTEM, content, tokens, profil.tolerant ? fastModel() : undefined, timeoutMs); }

/** Appel Anthropic générique (photos + consigne) : même clé, mêmes messages d'erreur que le contrôle des ménages. */
export async function askWith(system: string, content: Part[], maxTokens: number, model?: string, timeoutMs = 50_000): Promise<{ text: string | null; error: string | null }> {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) return { text: null, error: "clé d'API absente du serveur (ANTHROPIC_API_KEY)" };
  if (!content.some((c) => c.type === "image")) return { text: null, error: "aucune photo à analyser" };
  // La base renvoie le base64 coupé par des retours à la ligne : Anthropic le refuse (« invalid base64 data »). On les retire ici, pour toutes les analyses.
  const clean = content.map((c) => (c.type === "image" ? { ...c, source: { ...c.source, data: c.source.data.replace(/\s+/g, "") } } : c));
  const body = JSON.stringify({
    model: model || process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5", max_tokens: maxTokens,
    system,
    messages: [{ role: "user", content: clean }]
  });
  const call = (auth: Record<string, string>) => fetch("https://api.anthropic.com/v1/messages", { method: "POST", signal: AbortSignal.timeout(timeoutMs), headers: { ...auth, "anthropic-version": "2023-06-01", "content-type": "application/json" }, body });
  try {
    let res = await call({ "x-api-key": key });
    // Certaines clés s'envoient en « Bearer » : second essai avant d'abandonner.
    if (res.status === 401 && !key.startsWith("sk-ant-api")) res = await call({ authorization: `Bearer ${key}` });
    if (!res.ok) return { text: null, error: aiErrorLabel(res.status, await res.text().catch(() => "")) };
    const j: any = await res.json();
    const text = (j.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n");
    if (j.stop_reason === "max_tokens") console.error("[ia] réponse coupée (max_tokens)", { model: j.model, fin: text.slice(-200) });
    return text ? { text, error: null } : { text: null, error: "réponse vide de l'IA" };
  } catch (e) { return { text: null, error: (e as Error).name === "TimeoutError" ? "l'IA n'a pas répondu à temps" : "service Anthropic injoignable" }; }
}

/** Relevé à l'arrivée : ce qu'il y a à nettoyer, l'état général, le rangement, et la durée de ménage estimée. `memory` = ce que l'IA sait déjà de ce logement. */
/** Ce que le propriétaire, la conciergerie ou la direction ont déclaré du lieu : l'IA sait quelles pièces doivent apparaître sur le film. */
export function placePrompt(rooms: string[] = [], guide?: { rooms?: { room: string; steps: string[] }[]; attention?: string[]; objects?: { room: string; items: string[] }[] } | null): string {
  const list = rooms.map((r) => str(r, 60)).filter(Boolean).slice(0, 20);
  if (!list.length && !guide?.attention?.length && !guide?.objects?.length) return "";
  const steps = (guide?.rooms ?? []).slice(0, 12).map((r) => `${str(r.room, 60)} — ${r.steps.slice(0, 6).map((x) => str(x, 120)).join(", ")}`).join(" ; ");
  return (list.length ? ` PLAN DU LIEU, déclaré par son responsable — pièces à nettoyer : ${list.join(", ")}. Chacune de ces pièces doit apparaître sur les images : toute pièce de cette liste que tu ne vois sur aucune image va en tête de "refilm" (raison : « pas encore filmée »), avant les autres demandes. Utilise ces noms de pièces. Ne donne aucune tâche pour une pièce non filmée.` : "")
    + (steps ? ` Ce qui est attendu dans chaque pièce : ${steps}.` : "")
    + (guide?.objects?.length ? ` INVENTAIRE DU LOGEMENT (objets présents sur la référence du propriétaire) : ${guide.objects.slice(0, 12).map((o) => `${str(o.room, 60)} — ${o.items.slice(0, 25).map((x) => str(x, 80)).join(", ")}`).join(" ; ")}.` : "")
    + (guide?.attention?.length ? ` Points d'attention du lieu : ${guide.attention.slice(0, 8).map((x) => str(x, 160)).join(" ; ")}.` : "");
}

/** Consigne de l'arrivée pour un lieu professionnel : l'essentiel seulement, une liste de tâches courte, classée par priorité. */
function beforeTolerant(n: number, memory: string, place: string): string {
  return `Ces ${n} images, tirées dans l'ordre de la vidéo du nettoyeur, montrent un lieu PROFESSIONNEL (bureaux ou commerce) À SON ARRIVÉE, avant le ménage.${memory}${place} Regarde chaque image avant de répondre. RÈGLE ABSOLUE : tout ce que tu écris doit venir de ces images ; ne cite aucune pièce ni aucun objet qui n'apparaît pas. Ici le client attend un ménage d'entretien correct, pas la perfection d'un logement de location : ne retiens que l'ESSENTIEL (sols visiblement sales, poubelles, sanitaires, coin cuisine ou café, surfaces de travail sales). Ignore la poussière légère, les traces, le rangement des papiers et des objets personnels : on ne déplace rien sur les bureaux. Fais le compte rendu : (0) "seen" : une phrase de 25 mots au plus, ce que tu vois (type de lieu, mobilier, ce qui est sale) ; (1) "items" : 5 points au plus, l'essentiel seulement, du plus important au moins important, "todo" en 8 mots au plus ; (2) "tasks" : 3 à 6 tâches à l'impératif, 8 mots au plus chacune, CLASSÉES PAR PRIORITÉ (l'essentiel d'abord), chacune nommant un élément visible et ce qu'il faut en faire ; s'il y a peu à faire, donne peu de tâches ; (3) "frame_rooms" : pour CHAQUE image, dans l'ordre, la pièce (Bureau, Open space, Salle de réunion, Cuisine, Sanitaires, Entrée, Accueil, Boutique, Réserve, Autre) — exactement ${n} valeurs ; (4) "level" de 1 (propre) à 5 (très sale), "state" et "tidy" en 12 mots au plus, "zones" réellement visibles, "minutes" estimées pour une personne ; (5) "refilm" : 1 zone au plus, seulement si une pièce entière n'est pas filmée (raison en 10 mots au plus) ; sinon []. Si les images sont floues ou ne montrent presque rien, dis-le dans "seen" et ne donne que les tâches dont tu es sûr. STYLE : le nettoyeur lit sur son téléphone, debout, en quelques secondes : mots simples, aucune phrase longue, "summary" en une phrase de 15 mots au plus. Réponds : {"seen":"...","items":[{"zone":"...","todo":"..."}],"tasks":["..."],"refilm":[],"frame_rooms":["Bureau"],"level":2,"state":"...","tidy":"...","zones":["Bureau"],"minutes":30,"summary":"..."}`;
}

export async function analyzeBefore(images: Img[], memory = "", place = "", profil: Profil = PROFILS.inconnu): Promise<AiResult<BeforeReport>> {
  const t0 = Date.now();
  // Chaque image est numérotée : l'IA indique de quelle pièce elle vient (les captures sont tirées de la vidéo, sans que le nettoyeur ait rien à choisir).
  const shots: Part[] = images.flatMap((im, i): Part[] => [{ type: "text", text: `Image ${i + 1}${im.room ? ` (pièce : ${str(im.room, 60)})` : ""}` }, { type: "image", source: { type: "base64", media_type: im.content_type, data: im.b64 } }]);
  const content: Part[] = [...shots, { type: "text", text: profil.tolerant ? beforeTolerant(images.length, memory, place) : `Ces ${images.length} images, tirées dans l'ordre de la vidéo du nettoyeur, montrent le lieu À SON ARRIVÉE, avant le ménage.${memory}${place} Regarde chaque image en détail avant de répondre. RÈGLE ABSOLUE : tout ce que tu écris doit venir de ces images. Ne cite aucune pièce, aucun meuble, aucun objet qui n'apparaît pas sur une image (pas de cuisine, de lit, de salle de bain ou de WC s'ils ne sont pas filmés) et ne donne aucune tâche « habituelle » ou générique : seulement ce que ces images justifient. Fais le compte rendu : (0) "seen" : en UNE phrase de 25 mots au plus, ce que tu vois précisément — le type de lieu (bureau, chambre, salon, cuisine…), les meubles et objets reconnaissables avec leur nombre et leur position, et ce qui est en désordre (par exemple « Un bureau avec deux écrans et quatre chaises, dont deux écartées de la table ; des papiers et une tasse sur le plateau ; un carton au sol près de la fenêtre ») ; (1) "items" : ce qu'il faut nettoyer ou ranger (l'élément précis vu à l'image, et quoi faire), au maximum 8 points courts, du plus sale au moins sale ; (2) "tasks" : la liste des tâches à donner au nettoyeur, DANS L'ORDRE où il doit les faire (3 à 10 tâches à l'impératif, de 10 mots au plus chacune, sans parenthèses ni explication, chacune nommant un élément visible sur les images et ce qu'il faut en faire, par exemple « Bureau : replacer les quatre chaises autour de la table » ou « Plan de travail : jeter les emballages et essuyer les traces ») ; s'il y a peu à faire, donne peu de tâches ; (3) "frame_rooms" : pour CHAQUE image, dans l'ordre, la pièce ou le lieu (Bureau, Cuisine, Salon, Chambre, Salle de bain, WC, Entrée, Autre) — exactement ${images.length} valeurs ; (4) un niveau de saleté global de 1 (propre) à 5 (très sale), l'état général en une phrase, le rangement en une phrase (ce qui traîne, ce qui est déplacé), la liste des zones réellement visibles, et le temps de ménage estimé pour une personne pour ces seules zones, en minutes. (5) "tips" : 2 à 6 conseils de nettoyage adaptés aux sols et matériaux RÉELLEMENT visibles (carrelage, parquet, stratifié, moquette, tapis, bois verni ou brut, verre, inox, marbre ou pierre, tissu, cuir, écrans…) : pour chacun, la surface vue, le type de produit à utiliser (sans marque : par exemple « nettoyant sol neutre dilué », « microfibre humide sans produit », « vinaigre blanc dilué », « aspirateur brosse douce ») et le geste ou la précaution (par exemple « serpillière bien essorée, jamais d'eau stagnante sur du parquet », « pas de vinaigre ni d'anticalcaire sur le marbre », « pas de produit sur un écran : microfibre sèche »). Ne recommande jamais de mélanger des produits (jamais javel avec un autre produit). Si tu n'es pas sûr du matériau, dis-le et propose le geste le plus doux. (6) "refilm" : les zones que le nettoyeur doit filmer à nouveau pour que le relevé soit précis, 5 au plus, chacune avec la raison en 10 mots au plus : une image floue, trop sombre ou filmée trop vite ; une zone vue seulement en partie (le sol, un coin, un meuble coupé) ; une pièce qu'on devine par une porte ouverte mais qui n'est pas filmée ; une zone connue des visites précédentes absente des images d'aujourd'hui. Nomme la zone clairement (« Coin canapé », « Sol sous la table », « Pièce derrière la porte du fond »). Si tout est bien filmé, renvoie une liste vide : ne demande jamais de refilmer sans raison. Si les images sont floues, trop sombres ou ne montrent presque rien, dis-le dans "seen" et ne donne que les tâches dont tu es sûr. STYLE : le nettoyeur lit sur son téléphone, debout, en quelques secondes. Écris des points clés, des mots simples, aucune phrase longue : "todo" en 8 mots au plus, "product" en 5 mots au plus, "how" en 10 mots au plus, "state" et "tidy" en 12 mots au plus chacun, "summary" en une phrase de 15 mots au plus. Réponds : {"seen":"...","items":[{"zone":"...","todo":"..."}],"tasks":["..."],"refilm":[{"zone":"...","why":"..."}],"tips":[{"surface":"Sol carrelé","product":"...","how":"..."}],"frame_rooms":["Bureau"],"level":3,"state":"...","tidy":"...","zones":["Bureau"],"minutes":30,"summary":"une ou deux phrases"}` }];
  if (!profil.tolerant && place.includes("INVENTAIRE DU LOGEMENT")) content.push({ type: "text", text: ` OBJETS : compare les images à l'INVENTAIRE DU LOGEMENT. Ajoute au même JSON la clé "absent_arrivee" : [{"object":"nom","room":"pièce","why":"pourquoi, 12 mots au plus"}], uniquement pour un objet de l'inventaire dont la pièce est clairement filmée et qui n'apparaît sur aucune image alors qu'il devrait être visible. Si la pièce n'est pas filmée ou si tu hésites, ne le cite pas. Sinon [].` });
  const r = await ask(content, profil, profil.tokensBefore);
  if (!r.text) return { report: null, error: r.error };
  let report = parseBefore(r.text, profil);
  if (!report && Date.now() - t0 > 25_000) return { report: null, error: "réponse de l'IA illisible" }; // pas de second essai : il dépasserait la durée maximale de la page
  if (!report) {
    // Réponse inexploitable du modèle rapide : on la consigne et on redemande une fois au modèle habituel.
    console.error("[ia] relevé d'arrivée illisible", { debut: r.text.slice(0, 300), fin: r.text.slice(-300) });
    const again = await ask(content, profil, profil.tokensBefore, Math.max(10_000, 55_000 - (Date.now() - t0)));
    if (!again.text) return { report: null, error: again.error };
    report = parseBefore(again.text, profil);
    if (!report) console.error("[ia] relevé d'arrivée illisible (second essai)", { debut: again.text.slice(0, 300), fin: again.text.slice(-300) });
  }
  return { report, error: report ? null : "réponse de l'IA illisible" };
}

/** Consigne de fin pour un lieu professionnel : seuls les écarts essentiels demandent une reprise ; le reste est noté pour la direction. */
const AFTER_TOLERANT = ` LIEU PROFESSIONNEL (bureaux ou commerce) : le client attend un ménage d'entretien correct, pas la perfection d'un logement de location. Ne regarde pas le rangement ni les détails. Dis ce qui est propre. Pour chaque point à reprendre (dans "remaining" et pour chaque tâche "ok":false), ajoute "g" : "bloquant" SEULEMENT si c'est essentiel et CLAIREMENT visible (sol non fait ou très sale, poubelles non vidées, sanitaires ou coin cuisine sales, déchets ou produits de ménage oubliés) ; tout le reste (traces légères, poussière, vitres un peu marquées, objets déplacés, angles, détails) est "a_noter" et ne demande AUCUNE reprise. Au plus 3 points "bloquant", les plus importants d'abord. Dans le doute, ou si l'image est peu nette : "a_noter". Le nettoyeur lit ta réponse sur son téléphone : chaque "why" en 10 mots au plus, "summary" en une phrase de 15 mots au plus. Réponds : {"cleaned":["..."],"tasks":[{"n":1,"ok":true,"g":"bloquant","why":""}],"remaining":[{"zone":"...","why":"...","g":"bloquant"}],"rework_minutes":10,"verdict":"ok" ou "reprise","summary":"une phrase","confidence":"haute|moyenne|faible"}`;

/**
 * Contrôle à la fin du ménage. L'IA compare la vidéo de fin aux images de l'arrivée (mêmes zones, mêmes angles) et à la référence du propriétaire
 * (logement propre et rangé) : propreté, rien qui traîne, rangement conforme.
 */
export async function analyzeAfter(images: Img[], before: BeforeReport | null, ref?: { guide: Guide | null; images: Img[] }, beforeImages: Img[] = [], profil: Profil = PROFILS.inconnu): Promise<AiResult<AfterReport>> {
  // Images allégées pour un lieu professionnel : réparties sur tout le film, dans l'ordre chronologique.
  if (profil.tolerant) { images = pickEvenly(images, profil.afterImages); beforeImages = pickEvenly(beforeImages, profil.beforeImages); ref = ref ? { ...ref, images: pickEvenly(ref.images, profil.refImages) } : ref; }
  const list = before?.items.length ? `Points relevés à l'arrivée : ${before.items.map((i) => `${i.zone} (${i.todo})`).join(" ; ")}.` : "Aucun relevé d'arrivée n'est disponible.";
  const guide = ref?.guide ? ` Guide de ce logement : ${ref.guide.rooms.map((r) => `${r.room} — ${r.steps.join(", ")}`).join(" ; ")}.${ref.guide.attention.length ? ` Points d'attention : ${ref.guide.attention.join(" ; ")}.` : ""}${ref.guide.objects?.length ? ` Inventaire des objets du logement : ${ref.guide.objects.map((o) => `${o.room} — ${o.items.join(", ")}`).join(" ; ")}.` : ""}` : "";
  const taskList = before?.tasks?.length ? ` Tâches données au nettoyeur, dans l'ordre : ${before.tasks.map((t, i) => `${i + 1}. ${t}`).join(" ; ")}.` : "";
  const content: Part[] = [];
  if (ref?.images.length) content.push({ type: "text", text: "RÉFÉRENCE DU PROPRIÉTAIRE — le logement propre et rangé, tel qu'il doit être rendu :" }, ...imgs(ref.images));
  if (beforeImages.length) content.push({ type: "text", text: "À L'ARRIVÉE — images de la vidéo du nettoyeur avant le ménage :" }, ...imgs(beforeImages));
  if (ref?.images.length || beforeImages.length) content.push({ type: "text", text: "À LA FIN — images de la vidéo du nettoyeur après le ménage :" });
  content.push(...imgs(images), { type: "text", text: `Ces ${ref?.images.length || beforeImages.length ? "dernières " : ""}images montrent le logement APRÈS le ménage. ${list}${taskList}${guide}`
    + (before?.tasks?.length ? " Pour chaque tâche numérotée, dis si la vidéo de fin la montre faite (« tasks » : n, ok, why) ; ok=false seulement si elle n'est CLAIREMENT pas faite ou si sa zone n'est pas filmée." : "")
    + (beforeImages.length ? " Reprends chaque zone filmée à l'arrivée et vérifie-la sur les images de fin, sous le même angle : ce qui était sale est-il propre ? Si une zone filmée à l'arrivée n'apparaît sur aucune image de fin, cite-la dans \"missing\" (ne la compte pas comme sale)." : " Si une zone n'est pas filmée, ne la compte pas comme sale.")
    + (ref?.images.length && !profil.tolerant ? " Compare aussi à la référence du propriétaire : signale ce qui n'est pas rendu comme sur la référence (lit non fait, coussins ou objets déplacés ou manquants, meuble mal replacé)." : "")
    + (profil.tolerant ? AFTER_TOLERANT : ` Vérifie trois choses : la propreté, que rien ne traîne (linge, déchets, vaisselle, produits ou matériel de ménage oubliés), et que tout est rangé. Dis ce qui est propre, et ce qui ne l'est CLAIREMENT pas. Ne demande une reprise que pour des défauts visibles. Quand une pièce est indiquée avant une image, cite cette pièce. S'il y a des points à reprendre, estime le temps de reprise en minutes. Le nettoyeur lit ta réponse sur son téléphone : chaque \"why\" en 12 mots au plus, \"summary\" en une phrase de 20 mots au plus, des mots simples. Réponds : {"cleaned":["..."],"tasks":[{"n":1,"ok":true,"why":""}],"remaining":[{"zone":"...","why":"..."}],"missing":["zone non refilmée"],"rework_minutes":15,"verdict":"ok" ou "reprise","summary":"une ou deux phrases","confidence":"haute|moyenne|faible"}`) });
  if (!profil.tolerant) content.push({ type: "text", text: ` OBJETS (important, soit irréprochable) : ajoute au même JSON deux clés. "objects_missing" : [{"object":"nom","room":"pièce","why":"12 mots au plus"}] = objet CLAIREMENT visible à l'arrivée (ou dans l'inventaire/la référence) dont la zone est bien refilmée à la fin sous un angle comparable, mais qui n'apparaît sur aucune image de fin. "damage" : [{"object":"nom","room":"pièce","why":"12 mots au plus"}] = objet cassé, taché, abîmé ou rayé visible à la fin et absent des images d'arrivée. Si la zone n'est pas refilmée, si l'angle est différent ou si tu hésites, ne cite rien. Ne mentionne jamais de vol : décris seulement ce que les images montrent. Sinon [].` });
  const r = await ask(content, profil, profil.tokensAfter);
  if (!r.text) return { report: null, error: r.error };
  const report = parseAfter(r.text, before?.tasks ?? [], profil);
  return { report, error: report ? null : "réponse de l'IA illisible" };
}

/** Référence d'un logement : à partir de photos du logement propre, l'IA rédige le guide de ménage (pièce par pièce) et les points d'attention. */
export async function analyzeReference(images: Img[], name: string): Promise<AiResult<Guide>> {
  const r = await ask([...imgs(images), { type: "text", text: `Ces photos montrent le logement « ${name.replace(/[«»"]/g, "")} » propre et prêt pour des voyageurs : c'est l'état de référence. Rédige le guide de ménage pour un nettoyeur qui ne connaît pas les lieux : pour chaque pièce visible, les étapes concrètes dans l'ordre (ce qu'il faut nettoyer, ranger, remettre en place comme sur les photos), puis les points d'attention propres à ce logement (matériaux fragiles, objets à replacer, zones qui se salissent). Fais aussi l'INVENTAIRE des objets visibles, pièce par pièce (télévision, lampes, décoration, vaisselle et petit électroménager, cadres, plantes, télécommandes, linge de maison…), avec leur nombre quand il y en a plusieurs. Ne décris que ce qui est visible. Réponds : {"summary":"une phrase qui décrit le logement","rooms":[{"room":"Cuisine","steps":["..."]}],"attention":["..."],"objects":[{"room":"Cuisine","items":["4 assiettes","bouilloire"]}]}` }]);
  if (!r.text) return { report: null, error: r.error };
  const report = parseGuide(r.text);
  return { report, error: report ? null : "réponse de l'IA illisible" };
}

/** Ce que l'IA lit sur un film de stock : chaque produit, ce qu'il en reste et, faute de mieux, une estimation prudente de sa durée. */
export type StockReport = { items: { name: string; left: number; unit: string; low: boolean; guess_days: number | null }[]; summary: string; unclear: string[] };

export function parseStock(text: string): StockReport | null {
  const j = json(text);
  if (!j || !Array.isArray(j.items)) return null;
  const items = j.items.map((x: any) => ({
    name: str(x?.name, 80), unit: str(x?.unit, 30) || "unité", low: x?.low === true,
    left: Number.isFinite(Number(x?.left)) ? Math.min(999, Math.max(0, Number(x.left))) : 0,
    guess_days: Number.isFinite(Number(x?.guess_days)) && x?.guess_days !== null ? Math.min(720, Math.max(0, Math.round(Number(x.guess_days)))) : null
  })).filter((x: any) => x.name).slice(0, 30);
  return { items, summary: str(j.summary, 300), unclear: (Array.isArray(j.unclear) ? j.unclear : []).map((x: unknown) => str(x, 80)).filter(Boolean).slice(0, 5) };
}

/** Film du stock de produits : l'IA compte ce qui reste, produit par produit. « perWeek » = nombre de ménages par semaine, pour l'estimation de durée. */
export async function analyzeStock(images: Img[], perWeek: number, previous: { name: string; left: number; unit: string }[] = []): Promise<AiResult<StockReport>> {
  const known = previous.length ? ` Au comptage précédent, il y avait : ${previous.map((p) => `${p.name} (${p.left} ${p.unit})`).join(" ; ")}. Reprends EXACTEMENT les mêmes noms pour les mêmes produits ; un produit de cette liste que tu ne vois plus du tout a 0.` : "";
  const r = await askWith(
    "Tu fais l'inventaire des produits et consommables d'une entreprise de ménage à partir d'images. Tu ne comptes que ce que tu vois réellement ; tu n'inventes aucun produit.",
    [...imgs(images), { type: "text", text: `Ces ${images.length} images, tirées d'un film, montrent le stock de produits et de consommables de ménage (placard, chariot, caisse ou coffre).${known} Fais l'inventaire : pour chaque produit ou consommable visible (nettoyant sol, dégraissant, produit vitres, désinfectant, javel, anticalcaire, sacs poubelle, microfibres, éponges, papier toilette, essuie-tout, gants, pastilles, recharges…), donne : "name" (nom simple en français, la marque seulement si elle se lit clairement), "unit" (bouteille, bidon, rouleau, paquet, boîte, pièce…), "left" (nombre de contenants restants, avec une décimale pour un contenant entamé : une bouteille pleine et une à moitié = 1.5 ; un seul contenant presque vide = 0.1), "low" (true s'il en reste très peu), "guess_days" (estimation prudente du nombre de jours avant d'en manquer, sachant qu'il y a environ ${perWeek > 0 ? perWeek : 3} ménage(s) par semaine ; null si tu ne peux pas l'estimer). Un même produit vu sur plusieurs images ne compte qu'une fois. Si une étiquette est illisible ou si un contenant est opaque, mets-le dans "unclear" (« bidon blanc sans étiquette ») plutôt que de deviner. "summary" : une phrase de 20 mots au plus. Réponds : {"items":[{"name":"Nettoyant sol","unit":"bidon","left":1.5,"low":false,"guess_days":30}],"unclear":["..."],"summary":"..."}` }],
    3000);
  if (!r.text) return { report: null, error: r.error };
  const report = parseStock(r.text);
  return { report, error: report ? null : "réponse de l'IA illisible" };
}
