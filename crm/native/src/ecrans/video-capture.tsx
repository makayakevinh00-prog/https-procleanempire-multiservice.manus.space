import { CameraView, useCameraPermissions } from "expo-camera";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { pieceFilm } from "../pont/piece";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { decode } from "jpeg-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { Linking, StyleSheet } from "react-native";
import { brightness, luma, sharpness, TOO_DARK } from "@/lib/frame-quality";
import type { Image1 } from "../pont/navigateur";

/** Mêmes réglages que sur le site (components/nettoyeur/video-capture) ; un test vérifie qu'ils restent identiques. */
const MAX_FRAMES = 14,
  EVERY_MS = 2500,
  MIN_FRAMES = 4;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const attends = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Prend une image, la réduit (1280 px, JPEG) et la note sur une copie de 192 px : netteté et lumière. */
async function prise(cam: CameraView): Promise<{ image: Image1; score: number; sombre: boolean } | null> {
  const p = await cam.takePictureAsync({ quality: 0.6, skipProcessing: true, shutterSound: false }).catch(() => null);
  if (!p?.uri) return null;
  const long = p.width >= p.height, brut = ImageManipulator.manipulate(p.uri).resize(long ? { width: Math.min(1280, p.width) } : { height: Math.min(1280, p.height) });
  const ref = await brut.renderAsync(), o = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
  let score = 0, sombre = false;
  try {
    const petit = await (await ImageManipulator.manipulate(ref).resize({ width: 192 }).renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.9, base64: true });
    const d = decode(Uint8Array.from(atob(petit.base64!), (c) => c.charCodeAt(0)), { useTArray: true, formatAsRGBA: true }), l = luma(new Uint8ClampedArray(d.data));
    score = sharpness(l, d.width, d.height); sombre = brightness(l) < TOO_DARK;
  } catch { /* mesure impossible : l'image est gardée quand même */ }
  return { image: { uri: o.uri, width: o.width, height: o.height, type: "image/jpeg", name: "image.jpg" }, score, sombre };
}

/** Filme : garde l'image la plus nette de chaque tranche de 2,5 s, et une sur deux quand il y en a trop, pour couvrir tout le tour. */
function useFilm() {
  const cam = useRef<CameraView>(null), images = useRef<Image1[]>([]), tourne = useRef(false), fini = useRef<Promise<void>>(Promise.resolve());
  const [rec, setRec] = useState(false), [secs, setSecs] = useState(0), [count, setCount] = useState(0), [dark, setDark] = useState(false);
  useEffect(() => () => { tourne.current = false; deactivateKeepAwake("film").catch(() => undefined); }, []);
  useEffect(() => { if (!rec) return; const d = Date.now(), t = setInterval(() => setSecs(Math.floor((Date.now() - d) / 1000)), 500); return () => clearInterval(t); }, [rec]);
  const start = () => {
    images.current = []; setCount(0); setSecs(0); setRec(true); tourne.current = true; activateKeepAwakeAsync("film").catch(() => undefined);
    fini.current = (async () => {
      let pas = 1, premier = true;
      while (tourne.current) {
        const fin = Date.now() + (premier ? 0 : EVERY_MS * pas); let mieux: { image: Image1; score: number } | null = null;
        do {
          const c = cam.current; if (!c) { await attends(200); continue; }
          const x = await prise(c).catch(() => null);
          if (x) { setDark(x.sombre); if (!mieux || x.score > mieux.score) mieux = x; }
          await attends(250);
        } while (tourne.current && Date.now() < fin);
        premier = false;
        if (!mieux) continue;
        images.current.push(mieux.image);
        if (images.current.length > MAX_FRAMES) { images.current = images.current.filter((_, i) => i % 2 === 0); pas *= 2; }
        setCount(images.current.length);
      }
    })();
  };
  const stop = async () => { tourne.current = false; await fini.current; setRec(false); deactivateKeepAwake("film").catch(() => undefined); return images.current; };
  const vide = () => { images.current = []; setCount(0); };
  return { cam, rec, secs, count, dark, start, stop, vide };
}

type Vue = { title: string; hint: string; onClose?: () => void; film: ReturnType<typeof useFilm>; sending: string; msg: string; onStop: () => void; onStart: () => void };
/** Même écran que le site : titre, consigne, image de la caméra, durée et captures, bouton bleu puis vert. */
function EcranFilm({ title, hint, onClose, film, sending, msg, onStop, onStart }: Vue) {
  const [droit, demande] = useCameraPermissions(), [ready, setReady] = useState(false), { rec, secs, count, dark } = film;
  useEffect(() => { if (droit && !droit.granted && droit.canAskAgain) void demande(); }, [droit, demande]);
  const refuse = !!droit && !droit.granted && !droit.canAskAgain;
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--a-bg)] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))]" role="dialog" aria-label={title}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-extrabold leading-tight tracking-tight">{title}</h2>
          <p className="mt-0.5 text-[14px] text-[var(--a-mute)]">{hint}</p>
        </div>
        {onClose && !rec && !sending && <button type="button" onClick={onClose} className="shrink-0 rounded-full border border-[var(--a-line)] px-4 py-2 text-[14px] font-bold text-[var(--a-mute)]">Fermer</button>}
      </div>
      {!refuse ? (
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-[28px] border border-[var(--a-line)] bg-[var(--a-card)]">
          {droit?.granted && !sending && <CameraView ref={film.cam} style={StyleSheet.absoluteFill} facing="back" mode="picture" animateShutter={false} onCameraReady={() => setReady(true)} />}
          {!ready && <p className="absolute inset-0 flex items-center justify-center px-8 text-center text-[15px] font-semibold text-[var(--a-mute)]">Ouverture de la caméra… autorisez-la si le téléphone le demande.</p>}
          {rec && (
            <span className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-[var(--a-bg)] px-3 py-1.5 text-[14px] font-extrabold">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--a-bad)]" />
              {mmss(secs)} · {count} captures
            </span>
          )}
          {ready && dark && rec && <p role="status" className="absolute inset-x-3 bottom-3 rounded-2xl bg-[var(--a-warnbg)] p-3 text-center text-[15px] font-extrabold text-[var(--a-warn)]">Il fait trop sombre : allumez la lumière.</p>}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 rounded-[28px] bg-[var(--a-card)] p-6 text-center">
          <p className="text-[16px] font-semibold">La caméra est refusée. Autorisez-la dans les réglages de l&apos;iPhone, puis revenez ici.</p>
          <button type="button" onClick={() => void Linking.openSettings()} className="h-16 w-full rounded-full bg-[var(--a-pri)] text-[18px] font-extrabold text-white active:scale-[0.98] disabled:opacity-60">Ouvrir les réglages</button>
        </div>
      )}
      {msg && <p role="alert" className="mt-3 rounded-2xl bg-[var(--a-badbg)] p-3 text-center text-[14px] font-bold text-[var(--a-bad)]">{msg}</p>}
      {sending && <p role="status" className="mt-3 rounded-2xl bg-[var(--a-soft)] p-3 text-center text-[15px] font-extrabold text-[var(--a-pri)]">{sending}</p>}
      {!refuse && !sending && (
        <div className="mt-4 flex items-center justify-center">
          {!rec ? (
            <button type="button" disabled={!ready} onClick={onStart} className="h-16 w-full max-w-sm rounded-full bg-[var(--a-pri)] text-[19px] font-extrabold text-white active:scale-[0.98] disabled:opacity-50">● Filmer</button>
          ) : (
            <button type="button" onClick={onStop} className="h-16 w-full max-w-sm rounded-full bg-[var(--a-ok)] text-[19px] font-extrabold text-[var(--a-bg)] active:scale-[0.98]">■ Terminer le film</button>
          )}
        </div>
      )}
    </div>
  );
}

/** Caméra de la mission, avec les mêmes propriétés et le même envoi que sur le site ; seule la prise d'image est celle de l'iPhone. */
export function VideoCapture({ token, job, kind, title, hint, onDone, onCancel, endpoint = "/api/nettoyeur/photo", lastLabel, minHint }: { token: string; job: string; kind: "avant" | "apres"; title: string; hint: string; onDone: () => void; onCancel?: () => void; endpoint?: string; lastLabel?: string; minHint?: string }) {
  const film = useFilm(), [sending, setSending] = useState(""), [msg, setMsg] = useState("");
  const upload = useCallback(async (list: Image1[]) => {
    setMsg("");
    try {
      // Les images partent par groupes de 4 en parallèle ; la dernière, qui déclenche l'analyse, part en dernier.
      const send = async (i: number) => {
        const last = i === list.length - 1, fd = new FormData();
        fd.append("token", token); fd.append("job", job); fd.append("kind", kind); fd.append("file", await pieceFilm(list[i]!), "image.jpg"); fd.append("film", "1"); fd.append("index", String(i));
        if (!last) fd.append("defer", "1"); // l'analyse se fait une seule fois, sur la dernière image
        const r = await fetch(endpoint, { method: "POST", body: fd });
        if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "Envoi impossible.");
      };
      for (let i = 0; i < list.length - 1; i += 4) {
        setSending(`Envoi ${Math.min(i + 4, list.length - 1)}/${list.length}…`);
        await Promise.all(Array.from({ length: Math.min(4, list.length - 1 - i) }, (_, k) => send(i + k)));
      }
      setSending(lastLabel ?? (kind === "avant" ? "L'IA analyse le lieu…" : "L'IA contrôle votre travail…"));
      await send(list.length - 1);
      setSending(""); onDone();
    } catch (e) { setSending(""); setMsg((e as Error).message || "Envoi impossible, réessayez."); }
  }, [token, job, kind, onDone, endpoint, lastLabel]);
  const onStop = async () => {
    const l = await film.stop();
    if (l.length < MIN_FRAMES) { setMsg(minHint ?? "Filmez un peu plus longtemps : faites le tour du logement (au moins 10 secondes)."); film.vide(); return; }
    void upload([...l]);
  };
  return <EcranFilm title={title} hint={hint} onClose={onCancel} film={film} sending={sending} msg={msg} onStart={() => { setMsg(""); film.start(); }} onStop={() => void onStop()} />;
}

/** « Vidéo avant / après » de la page Ménages : même caméra ; les images sont rendues au bouton du site, qui les envoie. */
export function FilmSimple({ onFilm, onFerme }: { onFilm: (l: Image1[]) => void; onFerme: () => void }) {
  const film = useFilm(), [msg, setMsg] = useState("");
  const onStop = async () => { const l = await film.stop(); if (l.length < MIN_FRAMES) { setMsg("Filmez un peu plus longtemps : faites le tour du logement (au moins 10 secondes)."); film.vide(); return; } onFilm([...l]); };
  return <EcranFilm title="Filmez le logement" hint="Avancez lentement. Approchez-vous des robinets, des joints, des miroirs et des coins." onClose={onFerme} film={film} sending="" msg={msg} onStart={() => { setMsg(""); film.start(); }} onStop={() => void onStop()} />;
}
