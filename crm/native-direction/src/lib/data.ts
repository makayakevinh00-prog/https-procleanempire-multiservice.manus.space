import { supabase } from "./supabase";

/** Lecture seule : les droits de la base (patron uniquement) décident de ce qui est renvoyé. */
const fail = (e: { message: string } | null) => { if (e) throw new Error(e.message); };
export const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date());
export const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export type Intervention = { id: string; title: string; scheduled_date: string; start_time: string | null; duration_hours: number | null; assignee: string | null; status: string; site_address: string | null; clients: { name: string } | null };
export type Invoice = { id: string; number: string | null; status: string; subject: string | null; due_date: string | null; total_ttc: number; paid_amount: number | null; reminder_count: number | null; clients: { name: string; phone: string | null; email: string | null } | null };
export type Client = { id: string; name: string; kind: string | null; status: string | null; phone: string | null; email: string | null; city: string | null; contact_name: string | null };

export async function interventions(from: string, to: string): Promise<Intervention[]> {
  const { data, error } = await supabase.from("interventions").select("id,title,scheduled_date,start_time,duration_hours,assignee,status,site_address,clients(name)")
    .gte("scheduled_date", from).lte("scheduled_date", to).neq("status", "annule").order("scheduled_date").order("start_time", { nullsFirst: false }).limit(300);
  fail(error); return (data ?? []) as unknown as Intervention[];
}
export async function openInvoices(): Promise<Invoice[]> {
  const { data, error } = await supabase.from("invoices").select("id,number,status,subject,due_date,total_ttc,paid_amount,reminder_count,clients(name,phone,email)")
    .in("status", ["en_retard", "envoye"]).order("due_date", { nullsFirst: false }).limit(200);
  fail(error); return (data ?? []) as unknown as Invoice[];
}
export async function clients(q: string): Promise<Client[]> {
  let req = supabase.from("clients").select("id,name,kind,status,phone,email,city,contact_name").order("name").limit(60);
  if (q.trim()) req = req.ilike("name", `%${q.trim().replace(/[%,]/g, " ")}%`);
  const { data, error } = await req; fail(error); return (data ?? []) as Client[];
}
