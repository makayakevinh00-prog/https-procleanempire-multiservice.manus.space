/**
 * Ouvre une sauvegarde reçue par e-mail et écrit le SQL de restauration. Ne se connecte à aucune base.
 *
 *   BACKUP_KEY='votre phrase' npx tsx scripts/restaurer-sauvegarde.ts fichier.sauvegarde [manquantes|complet]
 *
 * Copie reçue en plusieurs e-mails : donnez toutes les parties, dans n'importe quel ordre.
 * manquantes (par défaut) : remet les lignes disparues sans toucher aux autres. complet : remplace tout.
 * Le fichier .sql produit est EN CLAIR : supprimez-le après usage. Essayez toujours sur la base de test d'abord.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dechiffrer, rassembler, sqlRestauration } from "../src/lib/sauvegarde";

const args = process.argv.slice(2);
const mode = args.includes("complet") ? "complet" : "manquantes";
const fichiers = args.filter((a) => a !== "complet" && a !== "manquantes");
if (!fichiers.length || !process.env.BACKUP_KEY) {
  console.error("Usage : BACKUP_KEY='votre phrase' npx tsx scripts/restaurer-sauvegarde.ts fichier.sauvegarde [autres parties] [manquantes|complet]");
  process.exit(1);
}
const contenu = dechiffrer(rassembler(fichiers.map((nom) => ({ nom, bytes: readFileSync(nom) }))), process.env.BACKUP_KEY);
const sortie = `${fichiers[0]}.${mode}.sql`;
writeFileSync(sortie, sqlRestauration(contenu, mode), { mode: 0o600 });
const tables = Object.entries(JSON.parse(contenu) as Record<string, unknown[]>);
console.log(`${tables.reduce((a, [, r]) => a + r.length, 0)} lignes, ${tables.length} tables → ${sortie}`);
console.log(`À lancer ensuite : psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "${sortie}"`);
