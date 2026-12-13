import { DEMO_WORKSHOPS, type Workshop } from "./data.ts";

/**
 * Configurazione API.
 *
 * - VITE_API_BASE_URL vuoto: modalità demo offline (dati esempio 2027,
 *   prenotazioni solo sul dispositivo). È la modalità attuale, perché il
 *   sito live è bloccato e le variabili Netlify non sono ancora complete.
 * - VITE_API_BASE_URL impostato (es. https://festivalcreattivita.netlify.app):
 *   l'app prova a leggere i laboratori da GET /api/workshops del sito.
 *   In caso di errore di rete ricade sui dati demo e lo dichiara in UI.
 *
 * Le prenotazioni reali richiedono l'autenticazione del sito (OTP email):
 * finché quel flusso non è collegato, l'app non invia prenotazioni al server
 * e non contiene credenziali.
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
        "Sito non raggiungibile: stai vedendo i laboratori di esempio offline.",
    };
  }
}
