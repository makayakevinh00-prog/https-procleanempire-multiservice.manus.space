/**
 * Deux applications à partir du même dossier. Sans rien préciser : « PCE » (app.json tel quel).
 * EXPO_PUBLIC_APP=gestion : « PCE Gestion », le CRM du dirigeant et de l'équipe, avec son nom, son identifiant et son icône à elle.
 */
module.exports = ({ config }) => {
  if (process.env.EXPO_PUBLIC_APP !== "gestion") return config;
  const textes = {
    NSCameraUsageDescription: "La caméra sert à photographier un logement ou un document pour une mission.",
    NSLocationWhenInUseUsageDescription: "Votre position sert à situer une mission sur la carte.",
    NSPhotoLibraryUsageDescription: "Vos photos servent à joindre une image à une mission ou à un client."
  };
  const reglages = {
    "expo-notifications": { icon: "./assets/images/icon-gestion.png", color: "#14213d" },
    "expo-camera": { cameraPermission: textes.NSCameraUsageDescription },
    "expo-image-picker": { cameraPermission: textes.NSCameraUsageDescription, photosPermission: textes.NSPhotoLibraryUsageDescription },
    "expo-location": { locationWhenInUsePermission: textes.NSLocationWhenInUseUsageDescription },
    "expo-splash-screen": { backgroundColor: "#14213d", image: "./assets/images/demarrage-gestion.png" }
  };
  return {
    ...config,
    name: "PCE Gestion", slug: "pce-gestion", scheme: "pcegestion", version: "1.0.0", icon: "./assets/images/icon-gestion.png",
    ios: { ...config.ios, bundleIdentifier: "com.procleanempire.gestion", infoPlist: { ...config.ios.infoPlist, ...textes } },
    android: { ...config.android, package: "com.procleanempire.gestion", adaptiveIcon: { foregroundImage: "./assets/images/android-gestion-foreground.png", backgroundImage: "./assets/images/android-gestion-background.png" } },
    plugins: config.plugins.map((p) => (Array.isArray(p) && reglages[p[0]] ? [p[0], { ...p[1], ...reglages[p[0]] }] : p))
  };
};
