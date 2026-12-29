import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";

/** Copie de sauvegarde chiffrée (AES-256-GCM). Sans la phrase secrète, le fichier est illisible, y compris pour nous. */
const ENTETE = Buffer.from("PCSAUV1\n");
const PHRASE_MIN = 20;
/** Au-delà, une boîte mail risque de refuser la pièce jointe : la copie part en plusieurs e-mails. */
const TAILLE_MAX = 15 * 1024 * 1024;
const ENVOIS_MAX = 10;

const cle = (phrase: string, sel: Buffer) => scryptSync(phrase.trim(), sel, 32);

export function chiffrer(texte: string, phrase: string): Buffer {
  const sel = randomBytes(16), iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", cle(phrase, sel), iv);
  const corps = Buffer.concat([c.update(gzipSync(Buffer.from(texte, "utf8"))), c.final()]);
  return Buffer.concat([ENTETE, sel, iv, c.getAuthTag(), corps]);
}

export function dechiffrer(fichier: Buffer, phrase: string): string {
  const n = ENTETE.length;
  if (!fichier.subarray(0, n).equals(ENTETE)) throw new Error("Ce fichier n'est pas une sauvegarde du CRM.");
  const d = createDecipheriv("aes-256-gcm", cle(phrase, fichier.subarray(n, n + 16)), fichier.subarray(n + 16, n + 28));
  d.setAuthTag(fichier.subarray(n + 28, n + 44));
  let clair: Buffer;
  try { clair = Buffer.concat([d.update(fichier.subarray(n + 44)), d.final()]); }
  catch { throw new Error("Phrase secrète incorrecte, ou fichier abîmé."); }
  return gunzipSync(clair).toString("utf8");
}

/** Remet dans l'ordre les parties d'une copie reçue en plusieurs e-mails. */
export function rassembler(parties: { nom: string; bytes: Buffer }[]): Buffer {
  if (parties.length === 1 && !/\.\d+sur\d+\./.test(parties[0].nom)) return parties[0].bytes;
  const lues = parties.map((p) => { const m = /\.(\d+)sur(\d+)\./.exec(p.nom); return { k: Number(m?.[1]), n: Number(m?.[2]), bytes: p.bytes }; }).sort((a, b) => a.k - b.k);
  const n = lues[0].n;
  if (lues.length !== n || lues.some((p, i) => p.k !== i + 1 || p.n !== n)) throw new Error("Il manque une partie de la copie, ou les fichiers ne vont pas ensemble.");
  return Buffer.concat(lues.map((p) => p.bytes));
}

type Export = { lignes: Record<string, number>; contenu: string };
type Mail = { subject: string; text: string; attachment: { filename: string; bytes: Uint8Array } };

/** Exporte, chiffre, relit pour contrôle, puis envoie. Ne lève jamais : tout échec est rendu à l'appelant. */
export async function sauvegarder(d: {
  phrase: string | undefined; jour: string; photos: boolean; tailleMax?: number;
  exporter: (photos: boolean) => Promise<Export>;
  envoyer: (m: Mail) => Promise<{ sent: boolean; reason?: string }>;
}): Promise<{ fichier: string; octets: number; lignes: number; envois: number } | { error: string }> {
  try {
    if (!d.phrase || d.phrase.trim().length < PHRASE_MIN) return { error: `Sauvegarde inactive : BACKUP_KEY absente ou trop courte (${PHRASE_MIN} caractères au moins).` };
    const { lignes, contenu } = await d.exporter(d.photos);
    const total = Object.values(lignes).reduce((a, b) => a + b, 0);
    if (!total && !d.photos) return { error: "Copie vide : rien n'a été envoyé." };
    const bytes = chiffrer(contenu, d.phrase);
    if (dechiffrer(bytes, d.phrase) !== contenu) return { error: "Contrôle de relecture échoué." };
    const max = d.tailleMax ?? TAILLE_MAX, envois = Math.ceil(bytes.length / max);
    if (envois > ENVOIS_MAX) return { error: `Copie trop lourde pour l'e-mail (${Math.round(bytes.length / 1048576)} Mo) : un autre rangement est nécessaire.` };
    const nom = `proclean-${d.jour}${d.photos ? "-photos" : ""}`, date = d.jour.split("-").reverse().join("/");
    for (let k = 1; k <= envois; k++) {
      const part = envois > 1 ? ` (${k} sur ${envois})` : "";
      const res = await d.envoyer({
        subject: `Sauvegarde du CRM${d.photos ? ", photos" : ""}, ${date}${part}`,
        text: `Copie chiffrée du CRM : ${total} lignes, ${Object.keys(lignes).length} tables${part}.\n\nGardez cet e-mail${envois > 1 ? " et les autres parties : il les faut toutes" : ""}. Le fichier ne s'ouvre qu'avec votre phrase secrète (BACKUP_KEY).`,
        attachment: { filename: `${nom}${envois > 1 ? `.${k}sur${envois}` : ""}.sauvegarde`, bytes: bytes.subarray((k - 1) * max, k * max) },
      });
      if (!res.sent) return { error: `${res.reason ?? "envoi refusé"}${part}` };
    }
    return { fichier: `${nom}.sauvegarde`, octets: bytes.length, lignes: total, envois };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/**
 * SQL de restauration, en une seule transaction.
 *  - manquantes : remet les lignes disparues, sans modifier celles qui existent ;
 *  - complet : remplace le contenu de toutes les tables de la copie (base neuve ou perdue).
 */
export function sqlRestauration(contenu: string, mode: "manquantes" | "complet"): string {
  let b = "$sauvegarde$";
  while (contenu.includes(b)) b = `$s${randomBytes(6).toString("hex")}$`;
  return `begin;
set local session_replication_role = replica;
create function pg_temp.restaurer(p jsonb, p_complet boolean) returns void language plpgsql as $f$
declare t text; cols text; s record;
begin
  if p_complet then
    for t in select jsonb_object_keys(p) loop execute format('delete from public.%I where true', t); end loop;
  end if;
  for t in select jsonb_object_keys(p) loop
    if jsonb_array_length(p -> t) > 0 then
      select string_agg(quote_ident(c.column_name), ', ' order by c.ordinal_position) into cols
        from information_schema.columns c
       where c.table_schema = 'public' and c.table_name = t and c.is_generated = 'NEVER' and (p -> t -> 0) ? c.column_name;
      execute format('insert into public.%I (%s) overriding system value select %s from jsonb_populate_recordset(null::public.%I, $1) on conflict do nothing', t, cols, cols, t) using p -> t;
    end if;
    for s in select c.column_name as col, pg_get_serial_sequence(format('public.%I', t), c.column_name) as seq
               from information_schema.columns c where c.table_schema = 'public' and c.table_name = t loop
      if s.seq is not null then
        execute format('select setval(%L, greatest((select coalesce(max(%I), 0) from public.%I), 1))', s.seq, s.col, t);
      end if;
    end loop;
  end loop;
end $f$;
select pg_temp.restaurer(${b}${contenu}${b}::jsonb, ${mode === "complet"});
commit;
`;
}
