import { ICONS } from "../components/icons-data";

/** Mêmes icônes que le site : tracés de lucide, dessinés par react-native-svg. */
const cache: Record<string, any> = {};
const icone = (name: string) => (cache[name] ??= Object.assign(() => null, { __tag: `icon:${name}` }));
module.exports = new Proxy({}, { get: (_t, n) => (typeof n === "string" && n in ICONS ? icone(n) : n === "__esModule" ? true : undefined) });
