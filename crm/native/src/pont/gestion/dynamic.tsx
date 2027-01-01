import { createElement, useEffect, useState, type ComponentType, type ReactNode } from "react";
/** Morceau de page chargé à part sur le site ; ici il est déjà dans l'application. */
export default function dynamic<P extends object>(charge: () => Promise<ComponentType<P>>, o?: { loading?: () => ReactNode }) {
  return function Morceau(p: P) { const [C, setC] = useState<ComponentType<P> | null>(null); useEffect(() => { let mort = false; void charge().then((c) => { if (!mort) setC(() => c); }); return () => { mort = true; }; }, []); return C ? createElement(C, p) : <>{o?.loading?.() ?? null}</>; };
}
