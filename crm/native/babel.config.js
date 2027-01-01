/** PCE Gestion lit des fichiers du CRM marqués « server-only » : la marque est retirée à la lecture. La base et les clés du serveur, elles, sont remplacées (metro.config.js). */
const sansMarque = () => ({ name: "sans-server-only", visitor: { Program: { enter(p) { for (const x of p.get("body")) if (x.isImportDeclaration() && x.node.source.value === "server-only") x.remove(); } } } });
module.exports = (api) => {
  api.cache.using(() => process.env.EXPO_PUBLIC_APP ?? "");
  return { presets: ["babel-preset-expo"], plugins: process.env.EXPO_PUBLIC_APP === "gestion" ? [sansMarque] : [] };
};
