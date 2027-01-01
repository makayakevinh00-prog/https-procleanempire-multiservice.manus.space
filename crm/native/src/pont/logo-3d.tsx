import { Image } from "expo-image";
import { useContext } from "react";
import { EcranCtx } from "./ecran";
import { GESTION } from "./theme";

/**
 * L'immeuble du logo en volume, qui tourne comme sur le site : le mouvement est filmé image par image sur le site (scripts/logo.mjs).
 * En-tête : un aller-retour puis il s'arrête ; page de connexion : il tourne sans fin.
 */
export function Logo3D() {
  const chemin = useContext(EcranCtx)?.path ?? "", porte = GESTION ? chemin === "/login" : !/^\/nettoyeur\/[0-9a-f]{64}/.test(chemin);
  // Mêmes tailles et marges que .pce-tour ; l'image déborde de 24 points autour (ombre au sol, volume).
  return porte
    ? <Image source={require("../../assets/logo/connexion.webp")} style={{ width: 119, height: 127, marginLeft: 3.24 - 24.2, marginRight: -24.6, marginVertical: -24 }} contentFit="fill" accessible={false} />
    : <Image source={require("../../assets/logo/entete.webp")} style={{ width: 86, height: 91, marginLeft: 2.9 - 24.9, marginRight: 1.74 - 23.4, marginVertical: -24 }} contentFit="fill" accessible={false} />;
}
