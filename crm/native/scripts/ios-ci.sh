#!/usr/bin/env bash
# Fabrication iPhone sur un Mac prêté par GitHub (voir .github/workflows/ios-*.yml). À lancer depuis crm/native.
#   preparer   projet Xcode créé depuis app.json
#   simulateur construit, ouvre l'application dans un iPhone simulé, photographie et lit l'écran
#   visite     pareil, avec le compte fictif de la base d'essai : ouvre toutes les pages de PCE Gestion et refuse la moindre panne
#   captures   images de la fiche App Store de PCE Gestion (iPhone 6,9 pouces, chiffres inventés)
#   archive    construit pour un vrai iPhone, sans certificat (la signature Apple se fait à l'export)
set -euo pipefail
SORTIE="${RUNNER_TEMP:-/tmp}/ios"; mkdir -p "$SORTIE"

xcode() { # lance xcodebuild, garde le journal et remonte les vraies erreurs dans le contrôle GitHub
  local nom="$1"; shift
  if ! xcodebuild "$@" > "$SORTIE/$nom.log" 2>&1; then
    grep -E "error:|Error:|ERROR" "$SORTIE/$nom.log" | sort -u | head -8 | while IFS= read -r l; do echo "::error title=$nom::${l:0:900}"; done || true
    tail -60 "$SORTIE/$nom.log"; exit 1
  fi
}
projet() { ESPACE="$(ls -d ios/*.xcworkspace | head -1)"; SCHEMA="$(basename "$ESPACE" .xcworkspace)"; }

case "${1:-}" in
  variables) # adresses publiques du site et de la base : les mêmes que dans eas.json
    node -e 'for (const [k, v] of Object.entries(require("./eas.json").build.production.env)) console.log(`${k}=${v}`)' ;;
  preparer)
    npx expo prebuild --platform ios --no-install --clean
    if [ -n "${NUMERO:-}" ]; then /usr/libexec/PlistBuddy -c "Set :CFBundleVersion $NUMERO" ios/*/Info.plist; fi
    (cd ios && pod install) > "$SORTIE/pods.log" 2>&1 || { tail -5 "$SORTIE/pods.log" | while IFS= read -r l; do echo "::error title=pods::$l"; done; tail -60 "$SORTIE/pods.log"; exit 1; } ;;
  simulateur|visite|captures)
    projet
    xcode simulateur -workspace "$ESPACE" -scheme "$SCHEMA" -configuration Release -sdk iphonesimulator \
      -destination 'generic/platform=iOS Simulator' -derivedDataPath "$SORTIE/dd" ARCHS=arm64 ONLY_ACTIVE_ARCH=NO build
    APP="$(ls -d "$SORTIE"/dd/Build/Products/Release-iphonesimulator/*.app | head -1)"
    ID="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$APP/Info.plist")"
    TEL="$(xcrun simctl list devices available -j | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")).devices;const t=Object.entries(d).filter(([k])=>/iOS/.test(k)).sort(([a],[b])=>a.localeCompare(b,undefined,{numeric:true})).flatMap(([,v])=>v).filter(x=>/^iPhone/.test(x.name));const m=process.argv[1]==="captures"?t.filter(x=>/Pro Max$/.test(x.name)):t;console.log(m.at(-1).udid)' "$1")"
    xcrun simctl bootstatus "$TEL" -b > /dev/null
    xcrun simctl install "$TEL" "$APP"
    if [ "$1" = visite ]; then
      xcrun simctl launch "$TEL" "$ID"; DOC="$(xcrun simctl get_app_container "$TEL" "$ID" data)/Documents/visite.json"
      for i in $(seq 1 ${TOURS:-90}); do sleep 10; grep -q '"fini":true' "$DOC" 2>/dev/null && break; done
      node -e '
        let d = { bilan: [] }; try { d = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); } catch {}
        const l = d.bilan, ko = l.filter((x) => x.etat === "ko"), nom = (p) => p.replace(/[0-9a-f-]{36}/g, "ID");
        for (const x of ko.slice(0, 9)) console.log(`::error title=Page en panne::${nom(x.path)} : ${x.detail.slice(0, 300)}`);
        console.log(`::notice title=Visite des pages::${l.filter((x) => x.etat === "ok").length} affichées, ${ko.length} en panne, sur ${l.length}${d.fini ? "" : " (visite interrompue)"}. Renvois et fiches absentes : ${l.filter((x) => !["ok", "ko"].includes(x.etat)).map((x) => `${nom(x.path)} (${x.etat})`).join(", ") || "aucun"}`);
        process.exit(d.fini && !ko.length && l.length > 10 ? 0 : 1);' "$DOC"
      exit 0
    fi
    if [ "$1" = captures ]; then
      swiftc -O scripts/lire-ecran.swift -o "$SORTIE/lire-ecran"
      xcrun simctl status_bar "$TEL" override --time "9:41" --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
      xcrun simctl launch "$TEL" "$ID"; FIN=$((SECONDS + ${DUREE:-420})); N=100; mkdir -p "$SORTIE/captures"
      while [ $SECONDS -lt $FIN ]; do N=$((N + 1)); xcrun simctl io "$TEL" screenshot "$SORTIE/prise-$N.png" > /dev/null 2>&1 || true; sleep 4; done
      for p in "$SORTIE"/prise-*.png; do
        T="$("$SORTIE/lire-ecran" "$p" | tr '\n' '|')"; E=""
        case "$T" in *PLANNING*) E=planning ;; *FACTURES*) E=factures ;; *CLIENTS*) E=clients ;; *BONJOUR*|*Bonjour*) E=accueil ;; *Objectif*) E=accueil-suite ;; esac
        [ -n "$E" ] || continue; K=$(ls "$SORTIE/captures" | grep -c "^$E-[0-9]" || true)
        if [ "$K" -lt 4 ]; then cp "$p" "$SORTIE/captures/$E-$((K + 1)).png"; fi
      done
      sips -g pixelWidth -g pixelHeight "$SORTIE"/captures/*.png | tail -2; ls "$SORTIE/captures"
      for e in accueil clients planning factures; do ls "$SORTIE/captures/$e-1.png" > /dev/null || { echo "::error title=captures::Écran jamais vu : $e"; exit 1; }; done
      exit 0
    fi
    # Le lecteur de texte est fabriqué avant l'ouverture. La visite se photographie en continu pendant 8 min, puis se lit :
    # aucun écran n'est attendu à une seconde précise, car un Mac chargé prend les photos en retard.
    swiftc -O scripts/lire-ecran.swift -o "$SORTIE/lire-ecran"
    lire() { "$SORTIE/lire-ecran" "$SORTIE/$1.png" | tr '\n' '|'; }
    PID="$(xcrun simctl launch "$TEL" "$ID" | awk '{print $NF}')"
    FIN=$((SECONDS + ${DUREE:-480})); N=0
    while [ $SECONDS -lt $FIN ]; do
      N=$((N + 1)); xcrun simctl io "$TEL" screenshot "$SORTIE/visite-$N.png" > /dev/null 2>&1 || true
      if ! kill -0 "$PID" 2>/dev/null; then
        echo "::error title=visite::L'application s'est fermée toute seule (photo $N)"
        find ~/Library/Logs/DiagnosticReports -name '*.ips' -newer "$APP/Info.plist" -exec head -c 6000 {} \; || true
        exit 1
      fi
      sleep 8
    done
    VUS=""
    for k in $(seq 1 $N); do T="$(lire "visite-$k" 2>/dev/null || true)"; echo "photo $k : $T"; VUS="$VUS|$T"; done
    # Sans compte connecté, PCE s'ouvre sur la connexion, puis la visite d'essai montre l'espace client avec des données inventées.
    # PCE Gestion (essai) : l'accueil en 3D, qui défile, puis clients, planning et factures, avec des chiffres inventés.
    if [ "${EXPO_PUBLIC_APP:-}" = gestion ]; then ATTENDUS=("Bonjour" "Décembre 2026" "Menu" "Objectif du mois" "Atelier Bleu" "cette semaine" "encaisser")
    else ATTENDUS=("Recevoir mon code" "Créer mon compte" "En direct" "Terminés" "Ajouter un logement" "Qui fait le ménage"); fi
    MANQUE=""; for m in "${ATTENDUS[@]}"; do grep -qi "$m" <<< "$VUS" || MANQUE="$MANQUE « $m »"; done
    if [ -n "$MANQUE" ]; then echo "::error title=visite::Jamais vu sur $N photos :$MANQUE. Lu : ${VUS:0:600} … $(tail -c 600 <<< "$VUS")"; exit 1; fi
    echo "::notice title=Visite des écrans::$N photos, tout a été vu : ${ATTENDUS[*]}"
    if [ "${EXPO_PUBLIC_APP:-}" = gestion ]; then exit 0; fi
    # Pour information seulement : l'iPhone peut demander une confirmation avant d'ouvrir un lien.
    xcrun simctl openurl "$TEL" "proclean://connexion" || true
    sleep 8
    xcrun simctl io "$TEL" screenshot "$SORTIE/connexion.png"
    TEXTE="$(lire connexion || true)"
    echo "::notice title=Connexion lue sur l'iPhone simulé::${TEXTE:0:900}" ;;
  archive)
    projet
    # Signature provisoire : elle garde les droits de l'application (notifications), qu'Apple reprend à l'export.
    xcode archive -workspace "$ESPACE" -scheme "$SCHEMA" -configuration Release -destination 'generic/platform=iOS' \
      -archivePath "$SORTIE/app.xcarchive" CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY=- AD_HOC_CODE_SIGNING_ALLOWED=YES \
      PROVISIONING_PROFILE_SPECIFIER= DEVELOPMENT_TEAM="${APPLE_TEAM_ID:-}" archive
    APP="$(ls -d "$SORTIE"/app.xcarchive/Products/Applications/*.app | head -1)"
    codesign -d --entitlements - --xml "$APP" 2>/dev/null | plutil -convert xml1 -o - - | tee "$SORTIE/droits.plist"
    grep -A1 "aps-environment" "$SORTIE/droits.plist" | grep -q "production" || { echo "::error title=archive::Le droit aux notifications manque"; exit 1; }
    echo "::notice title=Archive iPhone::$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$APP/Info.plist") $(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$APP/Info.plist") ($(/usr/libexec/PlistBuddy -c 'Print :CFBundleVersion' "$APP/Info.plist")), $(du -sh "$APP" | cut -f1)" ;;
  *) echo "Usage : $0 variables|preparer|simulateur|visite|captures|archive"; exit 2 ;;
esac
