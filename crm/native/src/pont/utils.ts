export const cn = (...c: unknown[]) => c.flat(9).filter((x) => typeof x === "string" && x).join(" ");
