#!/usr/bin/env bash
# Fabrication iPhone sur un Mac prêté par GitHub (voir .github/workflows/ios-*.yml). À lancer depuis crm/native.
#   preparer   projet Xcode créé depuis app.json
#   simulateur construit, ouvre l'application dans un iPhone simulé, photographie et lit l'écran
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
  simulateur)
    projet
    xcode simulateur -workspace "$ESPACE" -scheme "$SCHEMA" -configuration Release -sdk iphonesimulator \
      -destination 'generic/platform=iOS Simulator' -derivedDataPath "$SORTIE/dd" ARCHS=arm64 ONLY_ACTIVE_ARCH=NO build
    APP="$(ls -d "$SORTIE"/dd/Build/Products/Release-iphonesimulator/*.app | head -1)"
    ID="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$APP/Info.plist")"
    TEL="$(xcrun simctl list devices available -j | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")).devices;const t=Object.entries(d).filter(([k])=>/iOS/.test(k)).sort(([a],[b])=>a.localeCompare(b,undefined,{numeric:true})).flatMap(([,v])=>v).filter(x=>/^iPhone/.test(x.name));console.log(t.at(-1).udid)')"
    xcrun simctl bootstatus "$TEL" -b > /dev/null
    xcrun simctl install "$TEL" "$APP"
    # Le lecteur de texte est fabriqué avant l'ouverture : la visite se photographie ensuite sans attendre, puis se lit.
    swiftc -O scripts/lire-ecran.swift -o "$SORTIE/lire-ecran"
    PID="$(xcrun simctl launch "$TEL" "$ID" | awk '{print $NF}')"
    ( for k in $(seq 1 36); do sleep 4; xcrun simctl io "$TEL" screenshot "$SORTIE/visite-$k.png" > /dev/null 2>&1 || true; done ) &
    PHOTOS=$!
    sleep 30
    xcrun simctl io "$TEL" screenshot "$SORTIE/ouverture.png"
    if ! kill -0 "$PID" 2>/dev/null; then
      echo "::error title=ouverture::L'application s'est fermée toute seule au démarrage"
      find ~/Library/Logs/DiagnosticReports -name '*.ips' -newer "$APP/Info.plist" -exec head -c 6000 {} \; || true
      exit 1
    fi
    lire() { "$SORTIE/lire-ecran" "$SORTIE/$1.png" | tr '\n' '|'; }
    visite() { # photographie pendant la visite d'essai : chaque mot attendu doit être vu au moins une fois
      local VUS="" m k
      wait "$PHOTOS"
      kill -0 "$PID" 2>/dev/null || { echo "::error title=visite::L'application s'est fermée pendant la visite"; exit 1; }
      for k in $(seq 1 36); do [ -f "$SORTIE/visite-$k.png" ] && VUS="$VUS|$(lire "visite-$k" || true)"; done
      IFS='|' read -ra MOTS <<< "$1"
      for m in "${MOTS[@]}"; do grep -qi "$m" <<< "$VUS" || { echo "::error title=visite::« $m » n'a jamais été vu. Lu : ${VUS: -900}"; exit 1; }; done
      echo "::notice title=Visite des écrans::$2 ${VUS: -700}"
    }
    TEXTE="$(lire ouverture)"
    echo "::notice title=Ouverture lue sur l'iPhone simulé::${TEXTE:0:900}"
    # Sans compte connecté, l'application s'ouvre sur la connexion, commune à tous.
    # PCE Gestion (essai) : l'accueil en 3D, avec des chiffres inventés.
    if [ "${EXPO_PUBLIC_APP:-}" = gestion ]; then ATTENDUS=("Bonjour" "Décembre 2026" "Menu"); else ATTENDUS=("Recevoir mon code" "Créer mon compte"); fi
    for attendu in "${ATTENDUS[@]}"; do
      grep -qi "$attendu" <<< "$TEXTE" || { echo "::error title=ouverture::« $attendu » ne s'affiche pas à l'ouverture"; exit 1; }
    done
    if [ "${EXPO_PUBLIC_APP:-}" = gestion ]; then
      # La visite d'essai fait défiler l'accueil, puis ouvre clients, planning et factures : chaque écran doit être vu.
      visite "Objectif du mois|Atelier Bleu|cette semaine|encaisser" "Clients, planning et factures s'ouvrent."
      exit 0
    fi
    visite "En direct|Terminés|Ajouter un logement|Qui fait le ménage" "L'espace client s'ouvre : accueil, ménages, logements, équipe."
    # Pour information seulement : l'iPhone peut demander une confirmation avant d'ouvrir un lien.
    xcrun simctl openurl "$TEL" "proclean://connexion" || true
    sleep 8
    xcrun simctl io "$TEL" screenshot "$SORTIE/connexion.png"
    TEXTE="$(lire connexion)"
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
  *) echo "Usage : $0 variables|preparer|simulateur|archive"; exit 2 ;;
esac
