import { jar } from "./coffre";
import { SITE } from "./ecran";
export const cookies = () => jar;
export const headers = () => ({ get: (k: string) => (k === "host" ? SITE.replace(/^https?:\/\//, "") : k === "x-forwarded-proto" ? SITE.split(":")[0]! : null) });
