import { DEMO_WORKSHOPS, type Workshop } from "./data.ts";
import type { Participant } from "./logic.ts";

/**
 * Configurazione API — identica al sito quando il sito è live.
 *
 * - VITE_API_BASE_URL vuoto (default attuale): modalità DEMO offline
 *   dichiarata in UI. Laboratori di esempio 2027, account genitore e
 *   prenotazioni solo sul dispositivo, nessun dato lascia l'app.
 *   È la modalità attuale perché il sito è bloccato (crediti Netlify
 *   esauriti, variabili env mancanti: vedi README).
 * - VITE_API_BASE_URL=https://festivalcreattivita.netlify.app (sito live):
 *   l'app usa le stesse API del sito — GET /api/workshops,
 *   POST /api/auth/login|register-request|register-verify|
 *   forgot-password|reset-password|logout, GET /api/auth/me,
 *   POST /api/bookings, POST /api/waitlist — con cookie di sessione
 *   (credentials: "include"). Se la rete non risponde, ricade sui dati
 *   demo dichiarandolo in UI; login/prenotazioni reali non vengono mai
 *   finti: in caso di errore l'utente vede il messaggio vero.
 *
 * Nell'app non ci sono credenziali né segreti: password e OTP vanno
 * solo all'API del sito (o restano sul dispositivo in demo).
 */
export const API_BASE_URL: string = (
  import.meta.env.VITE_API_BASE_URL ?? ""
).replace(/\/$/, "");

export const IS_DEMO_MODE = API_BASE_URL.length === 0;

export interface WorkshopsResult {
  workshops: Workshop[];
  source: "api" | "demo";
  warning?: string;
}

function isWorkshop(value: unknown): value is Workshop {
  if (typeof value !== "object" || value === null) return false;
  const w = value as Record<string, unknown>;
  return (
    typeof w.id === "number" &&
    typeof w.titolo === "string" &&
    typeof w.categoria === "string" &&
    typeof w.luogo === "string" &&
    typeof w.dataOra === "string" &&
    typeof w.postiTotali === "number" &&
    typeof w.postiDisponibili === "number"
  );
}

export async function loadWorkshops(): Promise<WorkshopsResult> {
  if (IS_DEMO_MODE) {
    return { workshops: DEMO_WORKSHOPS, source: "demo" };
  }
  try {
    const res = await fetch(`${API_BASE_URL}/api/workshops`, {
      headers: { Accept: "application/json" },
      credentials: "include",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json: unknown = await res.json();
    const list =
      typeof json === "object" && json !== null && "workshops" in json
        ? (json as { workshops: unknown }).workshops
        : null;
    if (!Array.isArray(list) || !list.every(isWorkshop)) {
      throw new Error("Risposta API non valida");
    }
    return {
      workshops: list.map((w) => ({ ...w, descrizione: w.descrizione ?? "" })),
      source: "api",
    };
  } catch {
    return {
      workshops: DEMO_WORKSHOPS,
      source: "demo",
      warning:
        "Sito non raggiungibile: stai vedendo i laboratori di esempio offline (demo).",
    };
  }
}

export interface ApiUser {
  nome: string;
  cognome: string;
  email?: string;
  role?: string;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function postJson<T>(path: string, body: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", Accept: "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) return { ok: false, error: data.error ?? "Richiesta non riuscita. Riprova." };
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      error: "Connessione al sito non riuscita: l'API non è raggiungibile. Riprova tra un attimo.",
    };
  }
}

export const apiLogin = (email: string, password: string) =>
  postJson<{ user: ApiUser }>("/api/auth/login", { email, password });

export const apiRegisterRequest = (nome: string, cognome: string, email: string, password: string) =>
  postJson<{ message?: string }>("/api/auth/register-request", { nome, cognome, email, password });

export const apiRegisterVerify = (email: string, code: string) =>
  postJson<{ user: ApiUser }>("/api/auth/register-verify", { email, code });

export const apiForgotPassword = (email: string) =>
  postJson<{ message?: string }>("/api/auth/forgot-password", { email });

export const apiResetPassword = (email: string, code: string, password: string) =>
  postJson<{ message?: string }>("/api/auth/reset-password", { email, code, password });

export const apiLogout = () => postJson<Record<string, never>>("/api/auth/logout", {});

export async function apiMe(): Promise<ApiUser | null> {
  if (IS_DEMO_MODE) return null;
  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
      headers: { Accept: "application/json" },
      credentials: "include",
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as { user?: ApiUser } | null;
    return data?.user ?? null;
  } catch {
    return null;
  }
}

export const apiBook = (workshopId: number, participants: Participant[]) =>
  postJson<{ message?: string; booking?: { code?: string } }>("/api/bookings", {
    workshopId,
    participants: participants.map((p) => ({
      firstName: p.firstName.trim(),
      lastName: p.lastName.trim(),
      age: p.age,
      extraInfo: p.extraInfo?.trim() || null,
    })),
  });

export const apiWaitlist = (workshopId: number, p: Participant) =>
  postJson<{ message?: string }>("/api/waitlist", {
    workshopId,
    participantFirstName: p.firstName.trim(),
    participantLastName: p.lastName.trim(),
    participantAge: p.age,
    extraInfo: p.extraInfo?.trim() || null,
  });
