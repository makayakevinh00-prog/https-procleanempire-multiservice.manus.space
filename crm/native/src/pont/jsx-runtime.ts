import { createElement, Fragment } from "react";
import { El, composant } from "./dom";
export { Fragment };

/** Les fichiers du site écrivent <div>, <p>, <button>… : ici, chacun devient un vrai composant natif. */
const make = (type: any, props: any, key?: any): any => {
  const k = key === undefined ? null : { key };
  if (typeof type === "string") { const { ref, ...p } = props ?? {}; return createElement(El as any, { ...k, tag: type, p, r: ref }); }
  if (type?.__tag) return createElement(El as any, { ...k, tag: type.__tag, p: props });
  return createElement(typeof type === "function" ? composant(type) : type, { ...props, ...k });
};
export const jsx = make, jsxs = make, jsxDEV = make;
