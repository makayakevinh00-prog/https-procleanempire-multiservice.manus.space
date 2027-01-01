import { useContext, useLayoutEffect } from "react";
import { BarreClient } from "../natif/barre-client";
import { PoseCtx } from "./dom";

/** La barre du bas des pages de l'espace client reprises du site : celle des écrans natifs, posée par-dessus la page. */
export function PartnerDock({ token, views, view }: { token: string; views: readonly (readonly [string, string])[]; view: string }) {
  const pose = useContext(PoseCtx), cle = views.map(([k]) => k).join();
  useLayoutEffect(() => { pose?.(<BarreClient token={token} vues={cle.split(",")} vue={view} />); return () => pose?.(null); }, [token, cle, view, pose]);
  return null;
}
