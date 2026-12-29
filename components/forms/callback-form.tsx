"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { siteConfig } from "@/lib/site";
import { CALLBACK_TIMES } from "@/lib/callback";
import { readLeadSource } from "@/lib/lead-source";

const inputClass =
  "mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-[#101828] focus:border-[#1d6fe0] focus:outline-none focus:ring-1 focus:ring-[#1d6fe0]";

/** Demande de rappel : prénom et numéro suffisent. Même route que le devis, marquée « rappel » dans le CRM. */
export function CallbackForm({ compact = false }: { compact?: boolean }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [when, setWhen] = useState<string>(CALLBACK_TIMES[0]);
  const [consent, setConsent] = useState(false);
  const [trap, setTrap] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "handoff">("idle");
  const [error, setError] = useState<string | null>(null);
  const [showWhatsapp, setShowWhatsapp] = useState(false);

  const whatsapp = `${siteConfig.whatsappHref}?text=${encodeURIComponent(
    `Bonjour, pouvez-vous me rappeler ? ${name} — ${phone} (${when.toLowerCase()})`
  )}`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setShowWhatsapp(false);
    const digits = phone.replace(/\D/g, "").length;
    const problem = !name.trim()
      ? "Merci d'indiquer votre prénom."
      : digits < 9 || digits > 15
        ? "Merci d'indiquer un numéro de téléphone valide."
        : !consent
          ? "Merci de cocher la case pour que nous puissions vous rappeler."
          : null;
    setError(problem);
    if (problem) return;

    setStatus("sending");
    try {
      const response = await fetch("/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "rappel",
          name,
          phone,
          callbackTime: when,
          consent,
          sourceUrl: window.location.href,
          ...readLeadSource(),
          website: trap,
          // Depuis l'ouverture de la page : la fenêtre peut être remplie très vite avec la saisie automatique.
          elapsedMs: Math.round(performance.now())
        })
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setShowWhatsapp(response.status >= 500);
        setError(data?.error ?? "Votre demande n'a pas pu être envoyée.");
        setStatus("idle");
        return;
      }
      setStatus(data?.handoff ? "handoff" : "done");
    } catch {
      setShowWhatsapp(true);
      setError("Votre demande n'a pas pu être envoyée. Vérifiez votre connexion ou écrivez-nous sur WhatsApp.");
      setStatus("idle");
    }
  }

  if (status === "done" || status === "handoff") {
    return (
      <div className="rounded-[28px] bg-white p-8 text-[#101828] shadow-soft md:p-10" role="status">
        <h3 className="font-display text-3xl font-semibold tracking-tight">
          {status === "done" ? "C'est noté, on vous rappelle." : "Dernière étape : envoyez votre demande."}
        </h3>
        <p className="mt-3 text-slate-600">
          {status === "done"
            ? `Nous vous appelons sous 24 h (${siteConfig.hours}).`
            : "Votre message est prêt dans WhatsApp : il suffit d'appuyer sur « Envoyer »."}
        </p>
        {status === "handoff" ? (
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn-pill mt-6">
            Envoyer par WhatsApp
          </a>
        ) : null}
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className={`relative bg-white text-[#101828] shadow-soft ${compact ? "rounded-[22px] p-4 md:p-8" : "rounded-[28px] p-6 md:p-10"}`}>
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Site web (ne pas remplir)
          <input type="text" name="website" tabIndex={-1} autoComplete="off" value={trap} onChange={(event) => setTrap(event.target.value)} />
        </label>
      </div>
      <div className={compact ? "grid grid-cols-[2fr,3fr] gap-3 md:grid-cols-2 md:gap-5" : "grid gap-5 sm:grid-cols-2"}>
        <label className="text-sm font-medium text-slate-700">
          Prénom
          <input type="text" name="given-name" required autoComplete="given-name" value={name} onChange={(event) => setName(event.target.value)} className={inputClass} />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Téléphone
          <input type="tel" name="tel" required autoComplete="tel" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className={inputClass} />
        </label>
      </div>
      <fieldset className={compact ? "mt-4 md:mt-6" : "mt-6"}>
        <legend className="text-sm font-medium text-slate-700">Quand vous appeler ?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {CALLBACK_TIMES.map((time) => (
            <label key={time} className="cursor-pointer">
              <input type="radio" name="callback-time" value={time} checked={when === time} onChange={() => setWhen(time)} className="peer sr-only" />
              <span className={`flex min-h-11 items-center rounded-full border border-slate-300 ${compact ? "px-3" : "px-4"} text-sm font-semibold text-slate-700 transition-colors peer-checked:border-[#1e3a6e] peer-checked:bg-[#1e3a6e] peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#1d6fe0]`}>
                {compact ? time.replace(/ \(.*\)/, "").replace(/^(Le |L')/, "").replace(/^./, (letter) => letter.toUpperCase()) : time}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className={`flex items-start gap-3 text-sm text-slate-600 ${compact ? "mt-4 md:mt-6" : "mt-6"}`}>
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-300 accent-[#1d6fe0]" />
        <span>
          J&apos;accepte que PCE Facility Service m&apos;appelle au sujet de ma demande (
          <Link href="/politique-confidentialite" className="font-semibold text-[#1559bd] underline">
            politique de confidentialité
          </Link>
          ).
        </span>
      </label>
      {error ? (
        <div className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          <p>{error}</p>
          {showWhatsapp ? (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn-pill mt-3">
              Envoyer par WhatsApp
            </a>
          ) : null}
        </div>
      ) : null}
      <button type="submit" disabled={status === "sending"} className={`btn-pill w-full disabled:opacity-60 ${compact ? "mt-4 md:mt-6" : "mt-7 sm:w-auto"}`}>
        {status === "sending" ? "Envoi…" : "Rappelez-moi"}
      </button>
    </form>
  );
}
