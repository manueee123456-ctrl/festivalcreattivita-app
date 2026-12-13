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
