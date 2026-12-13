import test from "node:test";
import assert from "node:assert/strict";
import { DEMO_WORKSHOPS } from "../src/data.ts";
import {
  bookLocally,
  cancelLocally,
  filterWorkshops,
  makeBookingCode,
  validateParticipants,
} from "../src/logic.ts";

const NOW = new Date("2027-08-01T10:00:00+02:00");
const ok = [{ firstName: "Giulia", lastName: "Rossi", age: 12 }];

test("età valida solo 10-14", () => {
  assert.equal(validateParticipants(ok), null);
  assert.match(validateParticipants([{ ...ok[0], age: 9 }]) ?? "", /10 e 14/);
  assert.match(validateParticipants([{ ...ok[0], age: 15 }]) ?? "", /10 e 14/);
  assert.match(validateParticipants([{ ...ok[0], age: 12.5 }]) ?? "", /10 e 14/);
});

test("nome e cognome obbligatori, max 3 partecipanti", () => {
  assert.match(validateParticipants([{ ...ok[0], firstName: " " }]) ?? "", /nome/);
  assert.match(validateParticipants([ok[0], ok[0], ok[0], ok[0]]) ?? "", /fino a 3/);
});

test("prenotazione decrementa i posti e genera codice CR-", () => {
  const before = DEMO_WORKSHOPS[0].postiDisponibili;
  const result = bookLocally(DEMO_WORKSHOPS, [], 1, ok, NOW);
  assert.ok(!("error" in result));
  if ("error" in result) return;
  assert.equal(result.workshops[0].postiDisponibili, before - 1);
  assert.match(result.booking.code, /^CR-[A-Z2-9]{6}$/);
  assert.equal(result.bookings.length, 1);
});

test("niente overbooking e niente laboratori passati", () => {
  const full = DEMO_WORKSHOPS.map((w) => (w.id === 1 ? { ...w, postiDisponibili: 0 } : w));
  const r1 = bookLocally(full, [], 1, ok, NOW);
  assert.ok("error" in r1 && /posti/.test(r1.error));
  const r2 = bookLocally(DEMO_WORKSHOPS, [], 1, ok, new Date("2027-09-05T10:00:00+02:00"));
  assert.ok("error" in r2 && /passato/.test(r2.error));
});

test("annullamento libera i posti senza superare il totale", () => {
  const booked = bookLocally(DEMO_WORKSHOPS, [], 1, [ok[0], { ...ok[0], firstName: "Marco" }], NOW);
  assert.ok(!("error" in booked));
  if ("error" in booked) return;
  const cancelled = cancelLocally(booked.workshops, booked.bookings, booked.booking.id);
  assert.equal(cancelled.workshops[0].postiDisponibili, DEMO_WORKSHOPS[0].postiDisponibili);
  assert.equal(cancelled.bookings.length, 0);
});

test("filtri giorno, categoria e ricerca", () => {
  assert.ok(filterWorkshops(DEMO_WORKSHOPS, { giorno: "2027-09-03" }).every((w) => w.dataOra.startsWith("2027-09-03")));
  assert.ok(filterWorkshops(DEMO_WORKSHOPS, { categoria: "Cucina" }).every((w) => w.categoria === "Cucina"));
  assert.ok(filterWorkshops(DEMO_WORKSHOPS, { query: "mosaico" }).some((w) => w.id === 1));
  assert.equal(filterWorkshops(DEMO_WORKSHOPS, { query: "inesistente-xyz" }).length, 0);
});

test("codice prenotazione deterministico con random iniettato", () => {
  assert.equal(makeBookingCode(() => 0), "CR-AAAAAA");
});

test("date demo tutte 2-4 settembre 2027", () => {
  for (const w of DEMO_WORKSHOPS) {
    assert.match(w.dataOra, /^2027-09-0[234]T/);
  }
});
