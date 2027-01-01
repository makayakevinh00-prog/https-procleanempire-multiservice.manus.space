// Lit le texte visible sur une capture d'écran (reconnaissance de texte du Mac). Sert à prouver que l'écran s'affiche.
import AppKit
import Vision

guard CommandLine.arguments.count > 1, let image = NSImage(contentsOfFile: CommandLine.arguments[1]),
      let cg = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else { fputs("Image illisible\n", stderr); exit(1) }
let demande = VNRecognizeTextRequest()
demande.recognitionLevel = .accurate
demande.recognitionLanguages = ["fr-FR"]
try VNImageRequestHandler(cgImage: cg).perform([demande])
for ligne in demande.results ?? [] { if let t = ligne.topCandidates(1).first { print(t.string) } }
