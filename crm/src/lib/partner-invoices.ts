/** Facture telle que le client la voit dans son espace. `pay` : adresse de la page de paiement, absente si le paiement en ligne n'est pas possible. */
export type ClientInvoice = { id: string; number: string; subject: string | null; issue_date: string; due_date: string | null; total_ttc: number; remaining: number; status: string; processing: boolean; pay: string | null };

/** Ce qu'il reste à régler, sans compter les paiements déjà en cours de confirmation. */
export const totalDue = (l: Pick<ClientInvoice, "remaining" | "processing">[]) => Math.round(l.reduce((n, i) => n + (i.processing ? 0 : Number(i.remaining)), 0) * 100) / 100;
