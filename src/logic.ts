import type { Workshop } from "./data.ts";

export const ETA_MIN = 10;
export const ETA_MAX = 14;
export const MAX_PARTECIPANTI = 3;
export const MAX_EXTRA_INFO = 500;

export interface Participant {
  firstName: string;
  lastName: string;
  age: number;
  extraInfo?: string;
}

export interface Booking {
  id: string;
  workshopId: number;
  workshopTitle: string;
  dataOra: string;
  luogo: string;
  participants: Participant[];
  code: string;
  createdAt: string;
  origin: "demo-locale" | "api";
}

export function validateParticipants(participants: Participant[]): string | null {
  if (!Array.isArray(participants) || participants.length < 1) {
    return "Aggiungi almeno un partecipante.";
  }
  if (participants.length > MAX_PARTECIPANTI) {
    return `Puoi prenotare fino a ${MAX_PARTECIPANTI} partecipanti alla volta.`;
  }
  for (const p of participants) {
    if (!p.firstName?.trim()) return "Il nome del partecipante è obbligatorio.";
    if (!p.lastName?.trim()) return "Il cognome del partecipante è obbligatorio.";
    if (p.firstName.trim().length > 50 || p.lastName.trim().length > 50) {
      return "Nome e cognome possono avere al massimo 50 caratteri.";
    }
    if (!Number.isInteger(p.age) || p.age < ETA_MIN || p.age > ETA_MAX) {
      return "L'età deve essere tra 10 e 14 anni.";
    }
    if ((p.extraInfo ?? "").length > MAX_EXTRA_INFO) {
      return `Le info in più sono troppo lunghe (max ${MAX_EXTRA_INFO} caratteri).`;
    }
  }
  return null;
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makeBookingCode(random: () => number = Math.random): string {
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  }
  return `CR-${suffix}`;
}

export function filterWorkshops(
  workshops: Workshop[],
  filters: { giorno?: string; categoria?: string; query?: string },
): Workshop[] {
  const q = (filters.query ?? "").trim().toLowerCase();
  return workshops
    .filter((w) => !filters.giorno || w.dataOra.startsWith(filters.giorno))
    .filter(
      (w) =>
        !filters.categoria ||
        filters.categoria === "Tutte" ||
        w.categoria === filters.categoria,
    )
    .filter(
      (w) =>
        !q ||
        `${w.titolo} ${w.descrizione} ${w.luogo} ${w.categoria}`
          .toLowerCase()
          .includes(q),
    )
    .sort((a, b) => a.dataOra.localeCompare(b.dataOra));
}

/**
 * Prenotazione demo locale: decrementa i posti solo se ce ne sono abbastanza.
 * Restituisce nuovi array immutabili, oppure un errore leggibile.
 */
export function bookLocally(
  workshops: Workshop[],
  bookings: Booking[],
  workshopId: number,
  participants: Participant[],
  now: Date = new Date(),
): { workshops: Workshop[]; bookings: Booking[]; booking: Booking } | { error: string } {
  const invalid = validateParticipants(participants);
  if (invalid) return { error: invalid };

  const workshop = workshops.find((w) => w.id === workshopId);
  if (!workshop) return { error: "Laboratorio non trovato." };
  if (new Date(workshop.dataOra).getTime() <= now.getTime()) {
    return { error: "Questo laboratorio è già passato: non si può più prenotare." };
  }
  if (workshop.postiDisponibili < participants.length) {
    return { error: "Non ci sono abbastanza posti disponibili." };
  }

  const booking: Booking = {
    id: `${now.getTime()}-${workshopId}`,
    workshopId,
    workshopTitle: workshop.titolo,
    dataOra: workshop.dataOra,
    luogo: workshop.luogo,
    participants: participants.map((p) => ({
      firstName: p.firstName.trim(),
      lastName: p.lastName.trim(),
      age: p.age,
      extraInfo: p.extraInfo?.trim() || undefined,
    })),
    code: makeBookingCode(),
    createdAt: now.toISOString(),
    origin: "demo-locale",
  };

  return {
    workshops: workshops.map((w) =>
      w.id === workshopId
        ? { ...w, postiDisponibili: w.postiDisponibili - participants.length }
        : w,
    ),
    bookings: [booking, ...bookings],
    booking,
  };
}

/** Annullamento: libera i posti occupati dalla prenotazione. */
export function cancelLocally(
  workshops: Workshop[],
  bookings: Booking[],
  bookingId: string,
): { workshops: Workshop[]; bookings: Booking[] } {
  const booking = bookings.find((b) => b.id === bookingId);
  if (!booking) return { workshops, bookings };
  return {
    workshops: workshops.map((w) =>
      w.id === booking.workshopId
        ? {
            ...w,
            postiDisponibili: Math.min(
              w.postiTotali,
              w.postiDisponibili + booking.participants.length,
            ),
          }
        : w,
    ),
    bookings: bookings.filter((b) => b.id !== bookingId),
  };
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Rome",
  }).format(d);
}

/* ---------- Lista d'attesa (come nel sito: solo a posti esauriti) ---------- */
export interface WaitlistEntry {
  id: string;
  workshopId: number;
  workshopTitle: string;
  dataOra: string;
  luogo: string;
  participant: Participant;
  createdAt: string;
  origin: "demo-locale" | "api";
}

export function joinWaitlistLocally(
  workshops: Workshop[],
  waitlist: WaitlistEntry[],
  workshopId: number,
  participant: Participant,
  now: Date = new Date(),
): { waitlist: WaitlistEntry[]; entry: WaitlistEntry } | { error: string } {
  const invalid = validateParticipants([participant]);
  if (invalid) return { error: invalid };
  const workshop = workshops.find((w) => w.id === workshopId);
  if (!workshop) return { error: "Laboratorio non trovato." };
  if (new Date(workshop.dataOra).getTime() <= now.getTime()) {
    return { error: "Questo laboratorio è già passato: non si può più prenotare." };
  }
  if (workshop.postiDisponibili > 0) {
    return { error: "Ci sono ancora posti liberi: prenota direttamente, senza lista d'attesa." };
  }
  const entry: WaitlistEntry = {
    id: `${now.getTime()}-attesa-${workshopId}`,
    workshopId,
    workshopTitle: workshop.titolo,
    dataOra: workshop.dataOra,
    luogo: workshop.luogo,
    participant: {
      firstName: participant.firstName.trim(),
      lastName: participant.lastName.trim(),
      age: participant.age,
      extraInfo: participant.extraInfo?.trim() || undefined,
    },
    createdAt: now.toISOString(),
    origin: "demo-locale",
  };
  return { waitlist: [entry, ...waitlist], entry };
}

/* ---------- Consenso cookie (Garante 10/06/2021, come nel sito) ---------- */
export const CONSENT_KEY = "creattivita_consenso_v1";
export const CONSENT_VALID_MONTHS = 6;
export interface ConsentChoices { funzionalita: boolean }
export interface StoredConsent { v: 1; scelte: ConsentChoices; data: string; scadenza: string }

export function makeConsent(scelte: ConsentChoices, now: Date = new Date()): StoredConsent {
  const scadenza = new Date(now);
  scadenza.setMonth(scadenza.getMonth() + CONSENT_VALID_MONTHS);
  return { v: 1, scelte: { funzionalita: scelte.funzionalita === true }, data: now.toISOString(), scadenza: scadenza.toISOString() };
}

/** Consenso valido solo se presente, v1 e non scaduto (≥6 mesi ricordato). */
export function parseConsent(raw: string | null, now: Date = new Date()): StoredConsent | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredConsent;
    if (!parsed || parsed.v !== 1 || !parsed.scadenza || typeof parsed.scelte?.funzionalita !== "boolean") return null;
    if (new Date(parsed.scadenza).getTime() < now.getTime()) return null;
    return parsed;
  } catch {
    return null;
  }
}

/* ---------- Account genitore: validazioni condivise sito/app ---------- */
export function validatePassword(password: string): string | null {
  if (password.length < 8) return "La password deve avere almeno 8 caratteri.";
  if (!/[A-ZÀ-Þ]/.test(password)) return "La password deve contenere una maiuscola.";
  if (!/\d/.test(password)) return "La password deve contenere un numero.";
  if (!/[^A-Za-zÀ-ÿ0-9]/.test(password)) return "La password deve contenere un carattere speciale.";
  return null;
}

export function validateEmail(email: string): string | null {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) ? null : "Scrivi un indirizzo email valido.";
}

export function validateOtpCode(code: string): string | null {
  return /^\d{6}$/.test(code) ? null : "Il codice di verifica è di 6 cifre.";
}

/**
 * Hash demo locale NON crittografico (djb2 salato con email): serve solo a
 * non salvare la password in chiaro sul dispositivo in modalità demo.
 * L'account vero vive sul sito (bcrypt + OTP email via Brevo).
 */
export function demoPasswordHash(email: string, password: string): string {
  const input = `${email.trim().toLowerCase()}::${password}::creattivita-demo`;
  let h1 = 5381;
  let h2 = 52711;
  for (let i = 0; i < input.length; i += 1) {
    h1 = ((h1 << 5) + h1 + input.charCodeAt(i)) >>> 0;
    h2 = ((h2 << 5) + h2) ^ input.charCodeAt(i);
    h2 >>>= 0;
  }
  return `demo-${h1.toString(16)}-${h2.toString(16)}`;
}
