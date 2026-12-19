import "./style.css";
import QRCode from "qrcode";
import { Capacitor } from "@capacitor/core";
import {
  ANNUNCI,
  AREE,
  CATEGORIES,
  FAQ,
  FESTIVAL_DAYS,
  ORGANIZZATORI,
  PERCORSO,
  PLACES,
  SPONSORS,
  VALIGIA_ITEMS,
  type Workshop,
} from "./data.ts";
import {
  bookLocally,
  cancelLocally,
  demoPasswordHash,
  filterWorkshops,
  formatDateTime,
  joinWaitlistLocally,
  makeConsent,
  parseConsent,
  validateEmail,
  validateOtpCode,
  validateParticipants,
  validatePassword,
  CONSENT_KEY,
  type Booking,
  type Participant,
  type StoredConsent,
  type WaitlistEntry,
} from "./logic.ts";
import {
  IS_DEMO_MODE,
  apiBook,
  apiForgotPassword,
  apiLogin,
  apiLogout,
  apiMe,
  apiRegisterRequest,
  apiRegisterVerify,
  apiResetPassword,
  apiWaitlist,
  loadWorkshops,
  type ApiUser,
} from "./api.ts";
import { LOGO_FESTIVAL_DATA_URI } from "./logo-data.ts";
import { SPONSOR_LOGO_DATA_URIS } from "./sponsor-logos-data.ts";

/**
 * App Festival Creattività — identica al sito aggiornato (19/12/2026 sera):
 * manifesto sul lungomare, colori "di prima" 70/20/10 (chiari dominanti,
 * accenti dosati), mosaico FDC, percorso scuola → parco → mare, popup
 * Prenota per laboratorio, popup Login/Registrazione OTP/reset account
 * genitore, Privacy + Cookie collegate, banner Garante 2021, 404 curata,
 * bottoni animati quasi tutti, musica on/off senza autoplay.
 * Demo offline dichiarata finché l'API del sito non è live.
 */

type View =
  | "home" | "laboratori" | "prenotazioni" | "mappa" | "altro"
  | "sponsor" | "diario" | "valigia" | "annunci" | "privacy" | "cookie" | "notfound";
type AuthMode = "login" | "register" | "otp" | "forgot" | "reset";
type Dialog =
  | { kind: "guida"; workshopId: number }
  | { kind: "booking"; workshopId: number }
  | { kind: "auth"; mode: AuthMode; returnWorkshopId: number | null }
  | null;

interface Settings { dark: boolean; anim: boolean }
interface DemoAccount {
  nome: string; cognome: string; email: string; passHash: string;
  verified: boolean; otp: string | null;
}

const LS = {
  bookings: "fdc.bookings.v1",
  waitlist: "fdc.waitlist.v1",
  seats: "fdc.seats.v1",
  settings: "fdc.settings.v1",
  diary: "fdc.diary.v1",
  valigia: "fdc.valigia.v1",
  account: "fdc.account-demo.v1",
  user: "fdc.user.v1",
} as const;

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}
function writeJSON(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* continua in memoria */ }
}
function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

let view: View = "home";
let workshops: Workshop[] = [];
let sourceWarning = "";
let bookings: Booking[] = readJSON<Booking[]>(LS.bookings, []);
let waitlist: WaitlistEntry[] = readJSON<WaitlistEntry[]>(LS.waitlist, []);
let settings: Settings = readJSON<Settings>(LS.settings, { dark: false, anim: true });
let user: ApiUser | null = IS_DEMO_MODE ? readJSON<ApiUser | null>(LS.user, null) : null;
let demoAccount: DemoAccount | null = readJSON<DemoAccount | null>(LS.account, null);
let dialog: Dialog = null;
let menuOpen = false;
let participantCount = 1;
let draftParticipants: Participant[] = [];
let bookingError = "";
let bookingDone = "";
let authError = "";
let authInfo = "";
let authBusy = false;
let authDraft = { nome: "", cognome: "", email: "" };
let toastMsg = "";
let toastTimer: number | undefined;
const filters = { giorno: "", categoria: "Tutte", query: "" };

/* Consenso cookie: stessa chiave/regole del sito (Garante 2021, 6 mesi). */
let consent: StoredConsent | null = null;
try { consent = parseConsent(localStorage.getItem(CONSENT_KEY)); } catch { consent = null; }
let bannerVisible = consent === null;
let bannerPersonalizza = false;
let bannerFunzionalita = false;

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("Elemento #app mancante");

/* ---------- Musica: Classical vibes 2 per prima, on/off ovunque, no autoplay ---------- */
const MUSIC_TRACKS = [
  { titolo: "Classical vibes 2", autore: "Grigoriy Nuzhny", file: "./audio/classical-vibes-2-grigoriy-nuzhny.mp3", durata: "1:53", descrizione: "Piano calmo e speranzoso — per lettura, teatro e la sera." },
  { titolo: "Feeling Happy", autore: "Ahjay Stelino", file: "./audio/feeling-happy-ahjay-stelino.mp3", durata: "2:28", descrizione: "Pop allegro per bambini — la sigla dei laboratori." },
  { titolo: "Let's Play Africa", autore: "Michael Ramir C.", file: "./audio/lets-play-africa-michael-ramir.mp3", durata: "1:54", descrizione: "World, chitarra e ottoni — per danza, cucina e giochi." },
  { titolo: "One More Dance", autore: "Arulo", file: "./audio/one-more-dance-arulo.mp3", durata: "1:40", descrizione: "Pop dance moderato — per la festa e i momenti di movimento." },
] as const;
const musicAudio = new Audio();
musicAudio.preload = "none";
musicAudio.volume = 0.7;
let musicIndex = 0;
let musicPlaying = false;
let musicError = false;

function playMusicTrack(index: number): void {
  musicIndex = ((index % MUSIC_TRACKS.length) + MUSIC_TRACKS.length) % MUSIC_TRACKS.length;
  const track = MUSIC_TRACKS[musicIndex];
  if (!musicAudio.src.endsWith(track.file.replace("./", "/"))) musicAudio.src = track.file;
  musicError = false;
  void musicAudio.play()
    .then(() => { musicPlaying = true; render(); })
    .catch(() => { musicPlaying = false; musicError = true; render(); });
}
function toggleMusic(): void {
  if (musicPlaying) { musicAudio.pause(); musicPlaying = false; render(); }
  else playMusicTrack(musicIndex);
}
musicAudio.addEventListener("ended", () => playMusicTrack(musicIndex + 1));
musicAudio.addEventListener("error", () => { musicPlaying = false; musicError = true; render(); });

/* ---------- Icone SVG (niente emoji-icone, come nel sito) ---------- */
const ICON_PATHS: Record<string, string> = {
  arte: '<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.2" fill="currentColor"/><circle cx="12" cy="7.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="10" r="1.2" fill="currentColor"/><path d="M12 21c-1.5-2 .5-3.5 2.5-3.5H17a4 4 0 0 0 4-4"/>',
  natura: '<path d="M12 22v-8"/><path d="M12 14C12 10 9 7 4 7c0 5 3 8 8 7Z"/><path d="M12 11c0-4 3-7 8-7 0 5-3 8-8 7Z"/>',
  cucina: '<path d="M7 13.5A4.5 4.5 0 1 1 9 5.2a5 5 0 0 1 6 0A4.5 4.5 0 1 1 17 13.5V18H7Z"/><path d="M7 21h10"/>',
  teatro: '<path d="M4 5h16v6a8 8 0 0 1-16 0Z"/><path d="M8.5 10h.01M15.5 10h.01" stroke-width="3"/><path d="M9 15c1 1 5 1 6 0"/>',
  sport: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0Z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
  pin: '<path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  orologio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  forme: '<rect x="3" y="3" width="8" height="8"/><circle cx="16.5" cy="7.5" r="4.5"/><path d="M7 21l4-7 4 7Z"/>',
  biglietto: '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2.5 2.5 0 0 0 0 5v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1a2.5 2.5 0 0 0 0-5Z"/><path d="M14 6v2M14 11v2M14 16v2"/>',
  musica: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  play: '<path d="M7 4.5v15l13-7.5Z" fill="currentColor" stroke="none"/>',
  pausa: '<rect x="6" y="4" width="4" height="16" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" fill="currentColor" stroke="none"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  chiudi: '<path d="M5 5l14 14M19 5L5 19"/>',
  freccia: '<path d="M4 12h15M13 5l7 7-7 7"/>',
  zaino: '<path d="M6 21V9a6 6 0 0 1 12 0v12Z"/><path d="M9 21v-6h6v6M9 9a3 3 0 0 1 6 0"/>',
  libro: '<path d="M4 19V5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2Z"/><path d="M4 19a2 2 0 0 0 2 2h14"/>',
  chiave: '<circle cx="8" cy="15" r="4.5"/><path d="M11.5 11.5 20 3M16 7l3 3M13.5 9.5l2.5 2.5"/>',
  persone: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5a3.5 3.5 0 0 1 0 6.5M17.5 14a6.5 6.5 0 0 1 4 6"/>',
  cinema: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M7 5l3 4M13 5l3 4"/>',
  bussola: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5 13 13l-4.5 2.5L11 11Z"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>',
  casa: '<path d="m3 11 9-8 9 8"/><path d="M5.5 9.5V21h13V9.5"/>',
  treno: '<rect x="5" y="3" width="14" height="13" rx="2"/><path d="M5 10h14M8 20l2-4M16 20l-2-4"/><circle cx="9" cy="13.5" r="0.6" fill="currentColor"/><circle cx="15" cy="13.5" r="0.6" fill="currentColor"/>',
  scuola: '<path d="m2 9 10-5 10 5-10 5Z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5M22 9v6"/>',
  albero: '<path d="M12 22v-6"/><path d="M12 16 6 10h3L5 5h14l-4 5h3Z"/>',
  onde: '<path d="M2 8c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 3.5-2 5-.5M2 14c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 3.5-2 5-.5M2 20c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 3.5-2 5-.5"/>',
  ombrello: '<path d="M12 3a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9Z"/><path d="M12 12v6a3 3 0 0 0 6 0"/>',
};
function icon(name: string, cls = "ico"): string {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] ?? ""}</svg>`;
}
const AREA_ICON: Record<string, string> = {
  "Arte e Artigianato": "arte", "Natura e Ambiente": "natura", Cucina: "cucina",
  "Teatro e Narrazione": "teatro", "Sport e Movimento": "sport",
};
const PERCORSO_ICON = ["treno", "scuola", "albero", "onde", "ombrello"];

function applySettings(): void {
  document.documentElement.dataset.theme = settings.dark ? "dark" : "light";
  document.documentElement.dataset.anim = settings.anim ? "on" : "off";
  writeJSON(LS.settings, settings);
}
function persistBookingsAndSeats(): void {
  writeJSON(LS.bookings, bookings);
  writeJSON(LS.waitlist, waitlist);
  const seats: Record<number, number> = {};
  for (const w of workshops) seats[w.id] = w.postiDisponibili;
  writeJSON(LS.seats, seats);
}
function toast(msg: string): void {
  toastMsg = msg;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toastMsg = ""; render(); }, 4200);
}
function ora(iso: string): string {
  return new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
}
function giornoBreve(iso: string): string {
  return new Date(iso).toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Rome" });
}
function giornoLungo(iso: string): string {
  return new Date(iso).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" });
}
function sponsorLogo(s: (typeof SPONSORS)[number]): string {
  const src = s.logo ? SPONSOR_LOGO_DATA_URIS[s.logo] : undefined;
  return src
    ? `<img class="sponsor-logo" src="${src}" alt="Logo ${esc(s.nome)}" loading="lazy" />`
    : `<span class="sponsor-nologo poster" aria-hidden="true">${esc(s.nome)}</span>`;
}

/* ---------- Righe indice-orario laboratori (come home/workshops sito) ---------- */
function workshopRow(w: Workshop): string {
  const esaurito = w.postiDisponibili <= 0;
  return `<article class="index-row reveal">
    <div class="index-ora"><p class="poster ora">${ora(w.dataOra)}</p><p class="giorno">${esc(giornoBreve(w.dataOra))}</p></div>
    <div class="index-main">
      <h3>${esc(w.titolo)}</h3>
      <p class="meta-line"><strong>${esc(w.categoria)}</strong><span>${icon("pin", "ico-sm")} ${esc(w.luogo)}</span>
      <strong class="${esaurito ? "danger-text" : ""}">${esaurito ? "Esaurito — lista d'attesa" : `${w.postiDisponibili} posti liberi`}</strong></p>
      <p class="desc">${esc(w.descrizione)}</p>
    </div>
    <div class="index-cta"><button type="button" class="btn btn-primary" data-action="prenota" data-id="${w.id}">${esaurito ? "Lista d'attesa" : "Prenota gratis"}</button></div>
  </article>`;
}

function percorsoHtml(): string {
  return `<ol class="percorso">${PERCORSO.map((t, i) => `
    <li class="reveal"><span class="pin pin-${t.colore}" aria-hidden="true">${icon(PERCORSO_ICON[i], "ico")}</span>
      <p class="tempo">${esc(t.tempo)}</p><h3>${esc(t.nome)}</h3><p class="desc">${esc(t.nota)}</p></li>`).join("")}
  </ol>`;
}

function sponsorGrid(limit?: number): string {
  const list = limit ? SPONSORS.slice(0, limit) : SPONSORS;
  return `<div class="sponsor-grid">${list.map((s, i) => `
    <button type="button" class="tile tile-hover sponsor-tile ${i % 5 === 0 ? "wide" : ""}" data-action="go" data-view="sponsor" aria-label="${esc(s.nome)} — ${s.tipo === "patrocinio" ? "Patrocinio" : "Sponsor"}">
      ${sponsorLogo(s)}<span class="sponsor-nome">${esc(s.nome)}</span>
      <span class="sponsor-tipo">${s.tipo === "patrocinio" ? "Patrocinio" : "Sponsor"}</span>
    </button>`).join("")}</div>`;
}

function homeView(): string {
  const speciali = workshops.filter((w) => w.categoria === "Evento speciale").slice(0, 2);
  const anteprima = workshops.filter((w) => w.categoria !== "Evento speciale").slice(0, 6);
  const postiTotali = workshops.reduce((s, w) => s + w.postiTotali, 0);
  return `
  <section class="hero">
    <div class="wrap hero-grid">
      <div>
        <p class="hero-badge">Festival gratuito · 10–14 anni e famiglie</p>
        <h1 class="poster hero-title">Imparare<br /><span class="danger-text">facendo.</span><br />Creare insieme.</h1>
        <p class="lead">Creattività ribalta la scuola tradizionale: tre giorni di laboratori pratici,
          creatività e aggregazione per ragazze e ragazzi dai 10 ai 14 anni e per tutta
          la famiglia, in un festival diffuso a Miramare.</p>
        <div class="cta-row">
          <button type="button" class="btn btn-primary" data-action="go" data-view="laboratori">Prenota gratis ${icon("freccia", "ico-sm")}</button>
          <button type="button" class="btn btn-ghost" data-action="auth" data-mode="register">Iscriviti gratis</button>
        </div>
        <p class="organizzato">Organizzato dai volontari civici Ci.Vi.Vo. “Creattività”, dalla Scuola Agostino
          Di Duccio, dall'Istituto Comprensivo, dal Comune di Rimini e da artigiani e realtà locali.</p>
        ${IS_DEMO_MODE ? `<p class="notice" role="status"><strong>Modalità demo offline:</strong> il sito non è ancora live, quindi account, prenotazioni e posti restano solo su questo dispositivo e nessun dato viene inviato. Quando il sito sarà online, l'app userà le stesse API del sito.</p>` : ""}
        ${sourceWarning ? `<p class="notice" role="status">${esc(sourceWarning)}</p>` : ""}
      </div>
      <div class="mosaic" aria-hidden="true">
        <div class="tile mosaic-logo"><img src="${LOGO_FESTIVAL_DATA_URI}" alt="" /></div>
        <div class="tile bg-cielo"></div><div class="tile bg-sole semicerchio"></div>
        <div class="tile bg-sabbia"></div><div class="tile bg-corallo coral-tile"></div>
        <div class="tile bg-cielo span2"></div><div class="tile bg-white"></div>
        <div class="tile bg-mare span2 mosaic-date"><span class="poster">2–4 set 2027</span></div>
        <div class="tile bg-sole"></div>
      </div>
    </div>
  </section>

  <section class="banda-dati" aria-label="Date, luogo e ingresso"><div class="wrap banda-grid">
    ${[["Quando", "2–4 settembre 2027"], ["Dove", "Miramare, Rimini"], ["Ingresso", "Gratuito"], ["Per chi", "10–14 anni e famiglie"]]
      .map(([k, v]) => `<div><p class="banda-k">${k}</p><p class="poster banda-v">${v}</p></div>`).join("")}
  </div></section>

  <section class="wrap section manifesto reveal">
    <p class="poster manifesto-title">La scuola si ribalta:<br /><span class="danger-text underline-sole">si impara con le mani,</span><br />in gruppo, sul serio.</p>
    <p class="lead">Niente lezioni frontali: artigiani, insegnanti e volontari guidano laboratori
      veri tra scuola, parco e mare. Ogni ragazzo esce con qualcosa che ha fatto lui.</p>
    ${workshops.length ? `<div class="stats">
      <div><p class="poster stat-n">${workshops.length}</p><p class="stat-l">Laboratori ed eventi</p></div>
      <div><p class="poster stat-n">${postiTotali}</p><p class="stat-l">Posti gratuiti</p></div>
      <div><p class="poster stat-n">3</p><p class="stat-l">Giorni di festival</p></div></div>` : ""}
  </section>

  <section class="wrap section">
    <h2 class="poster section-title reveal">Cosa si fa</h2>
    <p class="lead reveal">Cinque aree, un solo modo di imparare: con le mani, in gruppo, sul serio.</p>
    <div class="aree-grid">${AREE.map((a) => `
      <article class="tile tile-hover area-card bordo-${a.colore} reveal">
        <span class="area-chip chip-${a.colore}">${icon(AREA_ICON[a.titolo], "ico")}</span>
        <h3 class="poster">${esc(a.titolo)}</h3><p>${esc(a.testo)}</p>
        <button type="button" class="link-btn" data-action="area" data-area="${esc(a.titolo)}">Vedi i laboratori ${icon("freccia", "ico-sm")}</button>
      </article>`).join("")}</div>
  </section>

  <section class="section bg-white-band"><div class="wrap">
    <div class="section-head"><h2 class="poster section-title">In programma</h2>
      <button type="button" class="link-btn" data-action="go" data-view="laboratori">Tutti i laboratori ${icon("freccia", "ico-sm")}</button></div>
    ${anteprima.length ? anteprima.map(workshopRow).join("") : `<p class="card">I laboratori saranno pubblicati a breve.</p>`}
  </div></section>

  <section class="wrap section" id="eventi">
    <h2 class="poster section-title reveal">I momenti speciali</h2>
    <div class="speciali-grid">${speciali.map((w) => {
      const notte = /cinema|stelle|notte/i.test(w.titolo);
      return `<article class="tile speciale ${notte ? "notte" : "giorno"} reveal">
        ${icon(notte ? "cinema" : "persone", "ico-lg")}
        <h3 class="poster">${esc(w.titolo)}</h3><p>${esc(w.descrizione)}</p>
        <p class="speciale-meta">${esc(giornoBreve(w.dataOra))} · ${ora(w.dataOra)} · ${esc(w.luogo)} · ${w.postiDisponibili} posti liberi</p>
        <button type="button" class="btn ${notte ? "btn-primary" : "btn-secondary"}" data-action="prenota" data-id="${w.id}">Prenota gratis</button>
      </article>`;
    }).join("")}</div>
  </section>

  <section class="section bg-cielo-band" id="luoghi"><div class="wrap">
    <h2 class="poster section-title reveal">Scuola, parco, mare</h2>
    <p class="lead reveal">Un festival diffuso a Miramare: si arriva con il Metromare e poi si cammina.
      Tempi a piedi approssimativi dalla fermata.</p>
    ${percorsoHtml()}
    <div class="cta-row"><button type="button" class="btn btn-secondary" data-action="go" data-view="mappa">Mappa e indicazioni</button>
    <p class="organizzato">Partecipazione gratuita, posti limitati: prenota i laboratori che ti piacciono.</p></div>
  </div></section>

  <section class="wrap section">
    <div class="section-head"><h2 class="poster section-title">Bacheca annunci</h2>
      <button type="button" class="link-btn" data-action="go" data-view="annunci">Tutti gli annunci ${icon("freccia", "ico-sm")}</button></div>
    ${ANNUNCI.map((a) => `<article class="index-row reveal"><div><span class="badge badge-mare">${esc(a.badge)}</span>
      <h3>${esc(a.titolo)}</h3><p class="desc">${esc(a.testo)}</p></div></article>`).join("")}
  </section>

  <section class="wrap section">
    <h2 class="poster section-title reveal">La musica del festival</h2>
    <p class="lead reveal">Da ascoltare prima e durante i tre giorni. Il pulsante Musica in alto la
      accende e la spegne su tutte le schermate, senza mai partire da sola.
      La traccia piano unificata è “Classical vibes 2” di Grigoriy Nuzhny.</p>
    <div class="track-list">${MUSIC_TRACKS.map((t, i) => `
      <div class="track-row reveal">
        <button type="button" class="btn ${musicPlaying && musicIndex === i ? "btn-danger" : "btn-secondary"} track-btn"
          data-action="track" data-id="${i}" aria-pressed="${musicPlaying && musicIndex === i}"
          aria-label="${musicPlaying && musicIndex === i ? "Spegni" : "Ascolta"} ${esc(t.titolo)} di ${esc(t.autore)}">
          ${icon(musicPlaying && musicIndex === i ? "pausa" : "play", "ico-sm")} ${musicPlaying && musicIndex === i ? "Spegni" : "Ascolta"}</button>
        <div><strong>${esc(t.titolo)}</strong> — ${esc(t.autore)} <span class="desc">(${t.durata})</span>
        <p class="desc">${esc(t.descrizione)}</p></div>
      </div>`).join("")}</div>
    <p class="desc">Crediti: tracce Mixkit, licenza gratuita anche commerciale. Gli mp3 sono nel bundle dell'app: la musica funziona anche offline.</p>
  </section>

  <section class="wrap section">
    <h2 class="poster section-title reveal">Vivi il festival fino in fondo</h2>
    <div class="trio-grid">
      <button type="button" class="tile tile-hover trio bg-cielo-tile reveal" data-action="go" data-view="diario">${icon("libro", "ico-lg")}<h3 class="poster">Diario del festival</h3><p>Segna le attività fatte, scrivi le tue note e portati a casa il ricordo.</p></button>
      <button type="button" class="tile tile-hover trio bg-sabbia-tile reveal" data-action="go" data-view="valigia">${icon("zaino", "ico-lg")}<h3 class="poster">Valigia del partecipante</h3><p>La checklist di cosa portare, diversa per ogni tema di laboratorio.</p></button>
      <button type="button" class="tile tile-hover trio bordo-mare reveal" data-action="go" data-view="altro">${icon("chiave", "ico-lg")}<h3 class="poster">Backstage segreto</h3><p>Un enigma in 5 passaggi: risolvilo e sblocca il dietro le quinte del festival.</p></button>
    </div>
  </section>

  <section class="section bg-white-band"><div class="wrap">
    <div class="section-head"><h2 class="poster section-title">Chi sostiene il festival</h2>
      <button type="button" class="link-btn" data-action="go" data-view="sponsor">Sponsor e patrocini ${icon("freccia", "ico-sm")}</button></div>
    ${sponsorGrid()}
  </div></section>

  <section class="wrap section">
    <h2 class="poster section-title reveal">Chi organizza il festival</h2>
    <p class="lead reveal">Le realtà che costruiscono Creattività, una tessera alla volta.</p>
    <div class="org-grid">${ORGANIZZATORI.map((o, i) => `
      <article class="tile org-card bordo-${o.colore} ${i === 1 ? "tilt" : ""} reveal"><h3>${esc(o.nome)}</h3><p>${esc(o.ruolo)}</p></article>`).join("")}</div>
  </section>`;
}

function laboratoriView(): string {
  const list = filterWorkshops(workshops, filters);
  const giorni = ["2027-09-02", "2027-09-03", "2027-09-04"];
  const capitoli = giorni.map((g, i) => {
    const del = list.filter((w) => w.dataOra.startsWith(g));
    if (!del.length) return "";
    const label = FESTIVAL_DAYS[i + 1].label;
    return `<section class="capitolo"><div class="capitolo-head reveal">
      <span class="poster capitolo-n">${i + 2}</span><h3 class="poster">${esc(label)} 2027</h3></div>
      ${del.map(workshopRow).join("")}</section>`;
  }).join("");
  return `<section class="wrap section">
    <h1 class="poster page-title">Laboratori ed eventi</h1>
    <p class="lead">Indice-orario dei tre giorni: tocca <strong>Prenota gratis</strong> sul laboratorio che vuoi,
      il popup si apre con caratteristiche e campi partecipante. ${IS_DEMO_MODE ? "In demo offline i posti calano solo su questo dispositivo." : ""}</p>
    <div class="filters">
      <label class="field">Cerca<input id="filter-query" type="search" placeholder="Mosaico, cucina, mare…" value="${esc(filters.query)}" /></label>
      <div class="field"><span class="field-label">Giorno</span><div class="day-tiles" role="group" aria-label="Filtra per giorno">
        ${FESTIVAL_DAYS.map((d) => `<button type="button" class="day-tile ${filters.giorno === d.value ? "active" : ""}" data-action="day" data-day="${d.value}" aria-pressed="${filters.giorno === d.value}">${esc(d.label)}</button>`).join("")}
      </div></div>
      <label class="field">Area<select id="filter-category">
        ${CATEGORIES.map((c) => `<option value="${esc(c)}" ${filters.categoria === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
      </select></label>
    </div>
    ${list.length === 0 ? `<div class="card empty"><p class="poster empty-title">Nessun laboratorio con questi filtri</p><p>Prova a cambiare giorno o area.</p>
      <button type="button" class="btn btn-primary" data-action="reset-filters">Mostra tutti</button></div>` : capitoli}
  </section>`;
}

function prenotazioniView(): string {
  const empty = bookings.length === 0 && waitlist.length === 0;
  return `<section class="wrap section">
    <h1 class="poster page-title">Le mie prenotazioni</h1>
    ${user ? `<p class="lead">Account di <strong>${esc(user.nome)} ${esc(user.cognome)}</strong>${IS_DEMO_MODE ? " (demo offline: prenotazioni salvate solo su questo dispositivo)" : ""}.</p>`
      : `<p class="lead">Per prenotare serve l'account gratuito del genitore/responsabile.</p>
         <div class="cta-row"><button type="button" class="btn btn-primary" data-action="auth" data-mode="login">Accedi</button>
         <button type="button" class="btn btn-ghost" data-action="auth" data-mode="register">Iscriviti gratis</button></div>`}
    ${empty ? `<div class="card empty"><p class="poster empty-title">Nessuna prenotazione</p>
      <p>Non hai ancora prenotazioni${IS_DEMO_MODE ? " su questo dispositivo" : ""}.</p>
      <button type="button" class="btn btn-primary" data-action="go" data-view="laboratori">Prenota un laboratorio</button></div>` : ""}
    <div class="booking-grid">${bookings.map((b) => `
      <article class="card booking-card reveal"><div>
        <h3>${esc(b.workshopTitle)}</h3>
        <p class="meta-line"><span>${esc(formatDateTime(b.dataOra))}</span><span>${icon("pin", "ico-sm")} ${esc(b.luogo)}</span>
        <span>${b.participants.map((p) => `${esc(p.firstName)} ${esc(p.lastName)}, ${p.age} anni`).join(" · ")}</span></p>
        <p class="code">${esc(b.code)}</p>
        <p class="desc">Mostra questo codice o il QR all'ingresso.${b.origin === "demo-locale" ? " Prenotazione demo locale." : ""}</p>
        <button type="button" class="btn btn-danger" data-action="cancel" data-id="${esc(b.id)}">Annulla prenotazione</button>
      </div><img class="qr" data-qr="${esc(b.code)}" alt="QR della prenotazione ${esc(b.code)}" /></article>`).join("")}
    </div>
    ${waitlist.length ? `<h2 class="poster section-title">Lista d'attesa</h2>
      <div class="booking-grid">${waitlist.map((e) => `
        <article class="card reveal"><h3>${esc(e.workshopTitle)}</h3>
        <p class="meta-line"><span>${esc(formatDateTime(e.dataOra))}</span><span>${icon("pin", "ico-sm")} ${esc(e.luogo)}</span>
        <span>${esc(e.participant.firstName)} ${esc(e.participant.lastName)}, ${e.participant.age} anni</span></p>
        <p class="desc">Se si libera un posto, gli organizzatori ti avvisano${IS_DEMO_MODE ? " (in demo: iscrizione solo su questo dispositivo)" : " via email"}.</p>
        <button type="button" class="btn btn-ghost" data-action="cancel-waitlist" data-id="${esc(e.id)}">Esci dalla lista d'attesa</button></article>`).join("")}
      </div>` : ""}
  </section>`;
}

function mappaView(): string {
  const funz = consent?.scelte.funzionalita === true;
  return `<section class="wrap section">
    <h1 class="poster page-title">Il percorso: scuola, parco, mare</h1>
    <p class="lead">Festival diffuso a Miramare. Con il Metromare scendi a <strong>Miramare Station</strong>:
      da lì tutti i luoghi sono raggiungibili a piedi. Le indicazioni testuali restano sempre,
      anche rifiutando i cookie non tecnici.</p>
    ${percorsoHtml()}
    <div class="places-grid">${PLACES.map((p) => `
      <article class="card reveal"><h3>${esc(p.nome)}</h3>
        <p class="meta-line"><span>${esc(p.indirizzo)}</span><span>${esc(p.descrizione)}</span><span>${esc(p.daStazione)}</span></p>
        <div class="cta-row">${funz
          ? `<a class="btn btn-secondary" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=16/${p.lat}/${p.lon}">Apri in mappa (OpenStreetMap)</a>`
          : `<button type="button" class="btn btn-ghost" data-action="cookie-prefs">Consenti la mappa di terze parti</button>`}
        </div>
        ${funz ? "" : `<p class="desc">La mappa interattiva OpenStreetMap carica contenuti da server esterni: parte solo con il tuo consenso alla categoria “Funzionalità”.</p>`}
      </article>`).join("")}
    </div>
  </section>`;
}

function sponsorView(): string {
  const patrocini = SPONSORS.filter((s) => s.tipo === "patrocinio");
  const sponsor = SPONSORS.filter((s) => s.tipo === "sponsor");
  const blocco = (titolo: string, list: typeof SPONSORS) => `
    <h2 class="poster section-title">${titolo}</h2>
    <div class="sponsor-detail-grid">${list.map((s) => `
      <article class="tile sponsor-detail reveal">${sponsorLogo(s)}
        <h3>${esc(s.nome)}</h3><p class="sponsor-tipo">${s.tipo === "patrocinio" ? "Patrocinio" : "Sponsor"}</p>
        <p class="desc">${esc(s.descrizione)}</p></article>`).join("")}</div>`;
  return `<section class="wrap section">
    <h1 class="poster page-title">Chi sostiene il festival</h1>
    <p class="lead">Organizzatori, patrocini e sponsor: 14 loghi veri, nomi sempre visibili.</p>
    <h2 class="poster section-title">Organizzatori</h2>
    <div class="org-grid">${ORGANIZZATORI.map((o) => `<article class="tile org-card bordo-${o.colore} reveal"><h3>${esc(o.nome)}</h3><p>${esc(o.ruolo)}</p></article>`).join("")}</div>
    ${blocco("Patrocini", patrocini)}
    ${blocco("Sponsor", sponsor)}
    <div class="card reveal"><h2 class="poster">Vuoi sostenere Creattività?</h2>
      <p>Artigiani, negozi e realtà locali possono sostenere laboratori e materiali:
      parlane con i volontari Ci.Vi.Vo. “Creattività” e con la Scuola Agostino Di Duccio.</p></div>
  </section>`;
}

function diarioView(): string {
  const diary = readJSON<string>(LS.diary, "");
  return `<section class="wrap section narrow">
    <h1 class="poster page-title">Diario del festival</h1>
    <p class="lead">Segna le attività fatte e scrivi le tue note: restano solo su questo dispositivo.</p>
    <div class="card"><label class="field">Le tue note
      <textarea id="diary" rows="10" placeholder="Cosa hai fatto, cosa ti è piaciuto, cosa vuoi rifare…">${esc(diary)}</textarea></label>
      <p class="desc">Salvato automaticamente sul dispositivo (localStorage tecnico, vedi cookie policy).</p>
      <div class="cta-row"><button type="button" class="btn btn-secondary" data-action="export-diary">Esporta il diario (.txt)</button></div>
    </div></section>`;
}

function valigiaView(): string {
  const checked = readJSON<string[]>(LS.valigia, []);
  return `<section class="wrap section narrow">
    <h1 class="poster page-title">Valigia del partecipante</h1>
    <p class="lead">La checklist di cosa portare, diversa per ogni tema di laboratorio. Resta sul dispositivo.</p>
    ${Object.entries(VALIGIA_ITEMS).map(([cat, items]) => `
      <div class="card reveal"><h2 class="poster valigia-title">${esc(cat)}</h2>
      <ul class="checklist">${items.map((item) => `<li><label>
        <input type="checkbox" data-valigia="${esc(cat)}::${esc(item)}" ${checked.includes(`${cat}::${item}`) ? "checked" : ""} /> ${esc(item)}
      </label></li>`).join("")}</ul></div>`).join("")}
  </section>`;
}

function annunciView(): string {
  return `<section class="wrap section narrow">
    <h1 class="poster page-title">Bacheca annunci</h1>
    ${ANNUNCI.map((a) => `<article class="card reveal"><span class="badge badge-mare">${esc(a.badge)}</span>
      <h2>${esc(a.titolo)}</h2><p>${esc(a.testo)}</p></article>`).join("")}
  </section>`;
}

function altroView(): string {
  return `<section class="wrap section">
    <h1 class="poster page-title">Altro</h1>
    <div class="trio-grid">
      <button type="button" class="tile tile-hover trio bg-cielo-tile reveal" data-action="go" data-view="diario">${icon("libro", "ico-lg")}<h3 class="poster">Diario del festival</h3><p>Note e ricordi, solo sul dispositivo.</p></button>
      <button type="button" class="tile tile-hover trio bg-sabbia-tile reveal" data-action="go" data-view="valigia">${icon("zaino", "ico-lg")}<h3 class="poster">Valigia</h3><p>Cosa portare, per ogni laboratorio.</p></button>
      <button type="button" class="tile tile-hover trio bordo-mare reveal" data-action="go" data-view="annunci">${icon("persone", "ico-lg")}<h3 class="poster">Bacheca annunci</h3><p>Novità e avvisi del festival.</p></button>
      <button type="button" class="tile tile-hover trio bordo-sole reveal" data-action="go" data-view="sponsor">${icon("forme", "ico-lg")}<h3 class="poster">Sponsor e patrocini</h3><p>Chi sostiene il festival, loghi veri.</p></button>
      <div class="tile trio bordo-danger reveal">${icon("chiave", "ico-lg")}<h3 class="poster">Backstage segreto</h3><p>Un enigma in 5 passaggi: risolvilo e sblocca il dietro le quinte del festival.</p></div>
    </div>

    <h2 class="poster section-title">Domande frequenti</h2>
    <div class="faq-list">${FAQ.map((f) => `<details class="card faq reveal"><summary>${esc(f.domanda)}</summary><p>${esc(f.risposta)}</p></details>`).join("")}</div>

    <h2 class="poster section-title">Account e impostazioni</h2>
    <div class="card">
      <div class="switch-row"><span><strong>Account genitore/responsabile</strong><br />
        <span class="desc">${user ? `Accesso come ${esc(user.nome)} ${esc(user.cognome)}${IS_DEMO_MODE ? " (demo offline, solo su questo dispositivo)" : ""}.` : "Non sei collegato: accedi o iscriviti gratis per prenotare."}</span></span>
        ${user ? `<button type="button" class="btn btn-ghost" data-action="logout">Esci</button>`
          : `<span class="cta-row"><button type="button" class="btn btn-secondary" data-action="auth" data-mode="login">Accedi</button>
             <button type="button" class="btn btn-primary" data-action="auth" data-mode="register">Iscriviti gratis</button></span>`}
      </div>
      <div class="switch-row"><span><strong>Tema scuro</strong><br /><span class="desc">Colori mare profondo, testo crema.</span></span>
        <button type="button" class="btn ${settings.dark ? "btn-secondary" : "btn-ghost"}" data-action="toggle-dark" aria-pressed="${settings.dark}">${settings.dark ? "Attivo" : "Disattivo"}</button></div>
      <div class="switch-row"><span><strong>Animazioni</strong><br /><span class="desc">Movimenti brevi e leggeri. Rispettiamo anche l'impostazione di sistema.</span></span>
        <button type="button" class="btn ${settings.anim ? "btn-secondary" : "btn-ghost"}" data-action="toggle-anim" aria-pressed="${settings.anim}">${settings.anim ? "Attive" : "Spente"}</button></div>
      <div class="switch-row"><span><strong>Musica del festival</strong><br />
        <span class="desc">${musicError ? "Non disponibile al momento." : musicPlaying ? `Accesa: ${esc(MUSIC_TRACKS[musicIndex].titolo)} di ${esc(MUSIC_TRACKS[musicIndex].autore)}.` : "Spenta. Il pulsante Musica in alto la accende da ogni schermata, senza autoplay."}</span></span>
        <button type="button" class="btn ${musicPlaying ? "btn-danger" : "btn-ghost"}" data-action="toggle-music" aria-pressed="${musicPlaying}">${musicPlaying ? "Spegni" : "Accendi"}</button></div>
      <div class="switch-row"><span><strong>Modalità dati</strong><br />
        <span class="desc">${IS_DEMO_MODE ? "Demo offline dichiarata: nessun dato lascia il dispositivo finché il sito non è live." : "Collegata alle API del sito, con fallback offline dichiarato."}</span></span>
        <span class="badge ${IS_DEMO_MODE ? "badge-sole" : "badge-mare"}">${IS_DEMO_MODE ? "Demo" : "Online"}</span></div>
      <div class="switch-row"><span><strong>Piattaforma</strong><br /><span class="desc">${esc(Capacitor.getPlatform())} · stessa app su Android, iOS, Windows, Linux e macOS.</span></span>
        <span class="badge badge-mare">v0.2.0</span></div>
    </div>

    <h2 class="poster section-title">Privacy e cookie</h2>
    <div class="card"><div class="cta-row">
      <button type="button" class="btn btn-secondary" data-action="go" data-view="privacy">Informativa privacy</button>
      <button type="button" class="btn btn-secondary" data-action="go" data-view="cookie">Cookie policy</button>
      <button type="button" class="btn btn-ghost" data-action="cookie-prefs">Preferenze cookie</button>
    </div><p class="desc">Niente analytics né profilazione. La mappa di terze parti parte solo con il tuo consenso.</p></div>
  </section>`;
}

function daCompletare(testo: string): string {
  return `<span class="da-completare">[Da completare: ${esc(testo)}]</span>`;
}

function privacyView(): string {
  return `<section class="wrap section narrow legal">
    <h1 class="poster page-title">Informativa privacy</h1>
    <p class="legal-meta">Ultimo aggiornamento: 19 dicembre 2026. Sintesi informativa, non consulenza legale.
      Per i cookie vedi la <button type="button" class="link-btn inline" data-action="go" data-view="cookie">cookie policy</button>.</p>
    <div class="card legal-card">
      <h2 class="poster">1. Chi tratta i tuoi dati (titolare)</h2>
      <p>Il festival Creattività — Festival della Didattica Creativa (2–4 settembre 2027, Miramare, Rimini)
        è organizzato dai volontari civici Ci.Vi.Vo. “Creattività” con la Scuola Secondaria di 1° grado
        Agostino Di Duccio, l'Istituto Comprensivo, il Comune di Rimini e realtà locali. Il titolare del
        trattamento è ${daCompletare("denominazione esatta e forma giuridica del titolare, sede legale, codice fiscale/P.IVA se esiste")}.
        Contatto privacy: ${daCompletare("email privacy reale e monitorata — verificare se info@creattivita-miramare.it esiste davvero")}.
        ${daCompletare("referente privacy/DPO se nominato; ruoli di Scuola, Istituto Comprensivo e Comune (titolari congiunti o no)")}.</p>
      <h2 class="poster">2. Minori 10–14 anni: account del genitore</h2>
      <p>In Italia l'età per il consenso digitale autonomo è 14 anni (art. 8 GDPR e art. 2-quinquies Codice
        privacy). Per questo l'account lo crea un <strong>genitore o chi ha la responsabilità genitoriale</strong>
        (o un maggiorenne autorizzato), che dichiara questa qualità in registrazione e prenota per i ragazzi
        di 10–14 anni. Non chiediamo ai minori di creare un account da soli.</p>
      <h2 class="poster">3. Quali dati raccogliamo, perché, con quale base giuridica</h2>
      <ul>
        <li><strong>Account del genitore/responsabile:</strong> nome, cognome, email, password (sul sito solo hash bcrypt, mai in chiaro; in app demo offline solo un hash locale sul dispositivo, nessun invio). Finalità: accesso, prenotazioni, QR di ingresso, email di servizio. Base giuridica: esecuzione del servizio richiesto (art. 6.1.b GDPR).</li>
        <li><strong>Verifica email e reset password:</strong> codice OTP di 6 cifre, valido 10 minuti, salvato solo in forma di hash sul sito, con limiti anti-abuso. In demo offline nessuna email viene inviata e il codice demo è mostrato in app.</li>
        <li><strong>Prenotazioni e lista d'attesa:</strong> per ogni partecipante nome, cognome ed età (solo 10–14 anni, da menù). Finalità: organizzare i laboratori, gestire i posti in modo sicuro, controllo accessi con QR personale. Base giuridica: esecuzione del servizio richiesto dal genitore (art. 6.1.b).</li>
        <li><strong>Info in più facoltative</strong> (es. allergie, intolleranze, esigenze particolari): possono essere dati sulla salute, categoria particolare (art. 9 GDPR). Scrivile solo se servono per la sicurezza; le vede solo lo staff autorizzato ${daCompletare("chi esattamente accede a prenotazioni e info allergie")} e vanno cancellate rapidamente dopo il festival. Base giuridica: consenso esplicito del genitore che le fornisce (art. 9.2.a).</li>
        <li><strong>Email di servizio</strong> (verifica, conferma prenotazione, lista d'attesa, avvisi del festival): inviate tramite Brevo (vedi §5). Niente newsletter di marketing senza un consenso separato.</li>
        <li><strong>Diario, valigia, tema, animazioni, prenotazioni demo:</strong> restano solo sul tuo dispositivo (localStorage), non arrivano ai nostri server. Vedi <button type="button" class="link-btn inline" data-action="go" data-view="cookie">cookie policy</button>.</li>
        <li><strong>Foto e video al festival:</strong> ${daCompletare("se e come verranno scattate foto/video, liberatorie dei genitori, dove saranno pubblicate")}.</li>
      </ul>
      <p>Non usiamo Google Analytics né altri strumenti di analytics, profilazione o pubblicità.
        L'indicizzazione su Google (SEO/Search Console) non è tracciamento degli utenti e non installa cookie.</p>
      <h2 class="poster">4. Per quanto li conserviamo</h2>
      <p>Account e prenotazioni servono per organizzare il festival e gestire richieste successive; poi vanno
        cancellati o anonimizzati. I tempi precisi sono ${daCompletare("tempi di conservazione decisi dagli organizzatori, es. cancellazione account/prenotazioni entro X mesi dalla fine del festival; info allergie cancellate subito dopo")}.
        Puoi chiedere in ogni momento la cancellazione del tuo account (vedi §6).</p>
      <h2 class="poster">5. Fornitori e trasferimenti</h2>
      <p>I dati non vengono venduti né ceduti per marketing. Li trattano, come responsabili del trattamento
        (art. 28 GDPR), i fornitori tecnici necessari:</p>
      <ul>
        <li><strong>Netlify</strong> — hosting del sito. ${daCompletare("regione hosting/funzioni e DPA")}.</li>
        <li><strong>Turso</strong> — database (account, prenotazioni). ${daCompletare("regione del database e DPA")}.</li>
        <li><strong>Brevo</strong> — email transazionali (OTP, conferme). ${daCompletare("DPA accettato? Tracciamento aperture/click disattivato per le email alle famiglie?")} Brevo può usare sub-responsabili anche fuori dallo Spazio economico europeo con garanzie GDPR (clausole contrattuali standard/DPF).</li>
        <li><strong>OpenStreetMap</strong> — mappa, solo con il tuo consenso alla categoria “Funzionalità” (vedi cookie policy).</li>
      </ul>
      <p>${daCompletare("trasferimenti extra-UE effettivi di ciascun fornitore e garanzie applicate, da verificare nei rispettivi DPA")}.</p>
      <h2 class="poster">6. I tuoi diritti</h2>
      <p>Hai diritto di accesso, rettifica, cancellazione, limitazione, opposizione e portabilità dei tuoi dati
        (artt. 15–22 GDPR), e di revocare in ogni momento un consenso dato. Per esercitarli scrivi al contatto
        privacy del §1: rispondiamo entro un mese. Hai anche diritto di reclamo al Garante per la protezione
        dei dati personali (www.garanteprivacy.it).</p>
      <h2 class="poster">7. Sicurezza</h2>
      <p>Password solo come hash; codici OTP brevi, hashati e con limiti di tentativi; decremento dei posti
        atomico anti-overbooking sul sito; intestazioni di sicurezza HTTP. Nessun sistema è perfetto: se noti
        un problema, segnalacelo al contatto privacy.</p>
      <h2 class="poster">8. Modifiche</h2>
      <p>Se cambiamo in modo rilevante questa informativa o gli strumenti usati, aggiorniamo questa schermata
        (e, per i cookie, riproponiamo la scelta). La data in alto indica l'ultima versione.</p>
      <div class="cta-row">
        <button type="button" class="btn btn-secondary" data-action="go" data-view="cookie">Cookie policy</button>
        <button type="button" class="btn btn-ghost" data-action="cookie-prefs">Preferenze cookie</button>
        <button type="button" class="btn btn-ghost" data-action="go" data-view="home">Torna alla home</button>
      </div>
    </div></section>`;
}

function cookieView(): string {
  const righe: [string, string, string, string][] = [
    ["creattivita_consenso_v1", "localStorage tecnico", "Ricorda la scelta cookie (Accetta/Rifiuta/Personalizza)", "6 mesi"],
    ["fdc.settings.v1", "localStorage tecnico", "Preferenze tema chiaro/scuro e animazioni", "Finché non le cambi/cancelli"],
    ["fdc.diario / fdc.valigia (fdc.diary.v1, fdc.valigia.v1)", "localStorage tecnico", "Diario e checklist valigia: restano sul tuo dispositivo", "Finché non li cancelli"],
    ["fdc.bookings.v1 / fdc.waitlist.v1 / fdc.seats.v1", "localStorage tecnico", "Prenotazioni, lista d'attesa e posti demo offline", "Finché non li cancelli"],
    ["fdc.account-demo.v1 / fdc.user.v1", "localStorage tecnico", "Account genitore demo offline (password solo come hash locale) e sessione demo", "Finché non li cancelli"],
    ["Cookie di sessione del sito (creattivita_token)", "Cookie tecnico HTTP-only, solo con API live", "Sessione di accesso (login) sul sito", "7 giorni"],
    ["OpenStreetMap (tile.openstreetmap.org)", "Funzionalità di terze parti — solo con consenso", "Mappa: il dispositivo contatta OpenStreetMap", "Secondo le regole di OpenStreetMap"],
  ];
  return `<section class="wrap section narrow legal">
    <h1 class="poster page-title">Cookie policy</h1>
    <p class="legal-meta">Ultimo aggiornamento: 19 dicembre 2026. Per il trattamento dei dati personali vedi
      l'<button type="button" class="link-btn inline" data-action="go" data-view="privacy">informativa privacy</button>.</p>
    <div class="card legal-card">
      <h2 class="poster">In breve</h2>
      <p>Usiamo <strong>solo archiviazione tecnica</strong> (necessaria per accesso, prenotazioni e preferenze) e,
        <strong>solo se lo consenti</strong>, la funzionalità mappa di OpenStreetMap.
        <strong>Non usiamo cookie di profilazione, Google Analytics né altri strumenti di analytics o
        tracciamento pubblicitario.</strong> Prima del tuo consenso nessuna funzionalità di terze parti viene
        caricata (la mappa resta ferma, le indicazioni testuali restano).</p>
      <p><button type="button" class="btn btn-primary" data-action="cookie-prefs">Preferenze cookie</button></p>
      <h2 class="poster">Elenco cookie e archiviazione locale</h2>
      <div class="table-scroll"><table class="legal-table">
        <thead><tr><th>Nome</th><th>Tipo</th><th>A cosa serve</th><th>Durata</th></tr></thead>
        <tbody>${righe.map(([n, t, u, d]) => `<tr><td><strong>${esc(n)}</strong></td><td>${esc(t)}</td><td>${esc(u)}</td><td>${esc(d)}</td></tr>`).join("")}</tbody>
      </table></div>
      <p class="desc">I cookie tecnici non richiedono consenso (art. 122 Codice privacy). La mappa richiede
        consenso perché carica contenuti da server di terze parti.</p>
      <h2 class="poster">Come funziona il banner</h2>
      <ul>
        <li>Al primo accesso puoi <strong>Accettare</strong>, <strong>Rifiutare</strong> o <strong>Personalizzare</strong>: i tre comandi sono allo stesso livello, con la stessa facilità e lo stesso peso grafico.</li>
        <li>Chiudere il banner con la <strong>X</strong> in alto a destra equivale a <strong>rifiutare</strong> le funzionalità non tecniche.</li>
        <li>La scelta granulare è <strong>tutta disattivata di default</strong>: nessuna casella pre-spuntata.</li>
        <li>Niente consenso da scroll e niente cookie wall: l'app funziona anche rifiutando tutto (solo la mappa di terze parti resta ferma).</li>
        <li>La scelta è ricordata per <strong>6 mesi</strong>: il banner non viene riproposto prima, salvo cambiamenti rilevanti o cancellazione da parte tua.</li>
        <li>Puoi cambiare idea in ogni momento dal pulsante <strong>“Preferenze cookie”</strong> nel footer di ogni schermata, o dal pulsante qui sopra.</li>
      </ul>
      <h2 class="poster">Cancellare cookie e dati locali</h2>
      <p>Puoi cancellare i dati locali dalle impostazioni del browser o dell'app: al prossimo accesso il banner
        ricomparirà e dovrai accedere di nuovo. Diario, valigia e prenotazioni demo, che vivono solo sul tuo
        dispositivo, andrebbero persi: esporta il diario prima se ti serve.</p>
      <div class="cta-row">
        <button type="button" class="btn btn-secondary" data-action="go" data-view="privacy">Informativa privacy</button>
        <button type="button" class="btn btn-ghost" data-action="go" data-view="home">Torna alla home</button>
      </div>
    </div></section>`;
}

function notFoundView(): string {
  return `<section class="wrap section narrow notfound">
    <span class="tile notfound-tile" aria-hidden="true">${icon("bussola", "ico-lg")}</span>
    <p class="poster notfound-code">404</p>
    <h1 class="poster page-title">Pagina non trovata</h1>
    <p class="lead">Questa schermata non esiste (o è stata spostata). Forse stavi cercando un laboratorio,
      la mappa o il diario del festival?</p>
    <div class="cta-row center">
      <button type="button" class="btn btn-primary" data-action="go" data-view="home">Torna alla home ${icon("freccia", "ico-sm")}</button>
      <button type="button" class="btn btn-ghost" data-action="go" data-view="laboratori">Sfoglia i laboratori</button>
      <button type="button" class="btn btn-ghost" data-action="go" data-view="mappa">Mappa e indicazioni</button>
      <button type="button" class="btn btn-secondary" data-action="go" data-view="laboratori">Prenota un laboratorio</button>
    </div></section>`;
}

/* ---------- Popup: guida login, prenotazione, auth (come nel sito) ---------- */
function caratteristiche(w: Workshop): string {
  const righe: [string, string, string][] = [
    ["calendario", "Giorno", giornoLungo(w.dataOra)],
    ["orologio", "Orario", ora(w.dataOra)],
    ["pin", "Luogo", w.luogo],
    ["forme", "Area", w.categoria],
    ["biglietto", "Posti rimasti", w.postiDisponibili > 0 ? `${w.postiDisponibili} su ${w.postiTotali}` : "Esauriti — lista d'attesa"],
  ];
  return `<dl class="caratteristiche">${righe.map(([i, l, v]) => `
    <div><dt>${icon(i, "ico-sm")} ${l}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
}

function dialogShell(label: string, inner: string, shake = false): string {
  return `<div class="dialog-backdrop" data-action="backdrop" role="dialog" aria-modal="true" aria-label="${esc(label)}">
    <div class="dialog-card ${shake ? "shake" : ""}" data-dialog-card>
      <div class="sea-bar" aria-hidden="true"></div>${inner}
    </div></div>`;
}
function dialogHead(titolo: string, sottotitolo: string): string {
  return `<div class="dialog-head"><div><h2 class="poster dialog-title">${esc(titolo)}</h2>
    ${sottotitolo ? `<p class="dialog-sub">${sottotitolo}</p>` : ""}</div>
    <button type="button" class="icon-btn" data-action="close-dialog" aria-label="Chiudi">${icon("chiudi", "ico")}</button></div>`;
}

function guidaDialog(w: Workshop): string {
  return dialogShell(`Accedi per prenotare ${w.titolo}`, `
    ${dialogHead("Prenota il laboratorio", esc(w.titolo))}
    ${caratteristiche(w)}
    <p>Per prenotare serve un account gratuito del genitore/responsabile: così ricevi la conferma
      ${IS_DEMO_MODE ? "e il codice con QR resta su questo dispositivo (demo offline: nessuna email viene inviata finché il sito non è live)" : "via email e il QR personale per l'ingresso"}.
      Il laboratorio scelto resta salvato: dopo l'accesso il popup di prenotazione si riapre da solo.</p>
    <div class="dialog-actions two">
      <button type="button" class="btn btn-primary" data-action="auth" data-mode="login" data-return="${w.id}">Accedi e prenota</button>
      <button type="button" class="btn btn-secondary" data-action="auth" data-mode="register" data-return="${w.id}">Iscriviti gratis</button>
    </div>
    <button type="button" class="btn btn-ghost full" data-action="close-dialog">Torna ai laboratori</button>`);
}

function bookingDialog(w: Workshop): string {
  const attesa = w.postiDisponibili <= 0;
  if (bookingDone) {
    return dialogShell(attesa ? "Lista d'attesa" : "Prenotazione confermata", `
      ${dialogHead(attesa ? "Lista d'attesa" : "Prenota il laboratorio", esc(w.titolo))}
      ${caratteristiche(w)}
      <p class="done-box" role="status">${icon("check", "ico")} <span>${esc(bookingDone)}</span></p>
      <span class="confetti" aria-hidden="true">${"<i></i>".repeat(12)}</span>
      <div class="dialog-actions two">
        <button type="button" class="btn btn-primary" data-action="go" data-view="prenotazioni">Le mie prenotazioni</button>
        <button type="button" class="btn btn-ghost" data-action="close-dialog">Chiudi</button>
      </div>`);
  }
  const count = attesa ? 1 : participantCount;
  const participants = Array.from({ length: count }, (_, i) => {
    const d = draftParticipants[i] ?? { firstName: i === 0 ? (user?.nome ?? "") : "", lastName: i === 0 ? (user?.cognome ?? "") : "", age: 0, extraInfo: "" };
    return `<fieldset class="participant"><legend>Partecipante ${i + 1}
      ${count > 1 ? `<button type="button" class="link-btn danger-link" data-action="remove-participant" data-id="${i}">Rimuovi</button>` : ""}</legend>
      <div class="form-grid">
        <label class="field">Nome del partecipante *<input name="firstName-${i}" autocomplete="given-name" maxlength="50" required placeholder="Es. Giulia" value="${esc(d.firstName)}" /></label>
        <label class="field">Cognome del partecipante *<input name="lastName-${i}" autocomplete="family-name" maxlength="50" required placeholder="Es. Rossi" value="${esc(d.lastName)}" /></label>
      </div>
      <label class="field">Età del partecipante *
        <select name="age-${i}" required><option value="">— Seleziona l'età —</option>
        ${[10, 11, 12, 13, 14].map((a) => `<option value="${a}" ${d.age === a ? "selected" : ""}>${a} anni</option>`).join("")}</select></label>
      <label class="field">Info in più (opzionale)
        <textarea name="extraInfo-${i}" maxlength="500" rows="3" placeholder="Es. allergie, intolleranze, esigenze particolari, note per gli organizzatori…">${esc(d.extraInfo ?? "")}</textarea>
        <span class="field-hint">Scrivi solo ciò che serve per la sicurezza (es. allergie): sono dati sulla salute, li vede solo lo staff autorizzato. Vedi informativa privacy.</span>
      </label></fieldset>`;
  }).join("");
  return dialogShell(attesa ? `Lista d'attesa per ${w.titolo}` : `Prenota ${w.titolo}`, `
    ${dialogHead(attesa ? "Lista d'attesa" : "Prenota il laboratorio", esc(w.titolo))}
    ${caratteristiche(w)}
    <p class="desc">${esc(w.descrizione)}</p>
    ${attesa ? `<p class="notice"><strong>Posti esauriti:</strong> ti iscriviamo in lista d'attesa e ti avvisiamo ${IS_DEMO_MODE ? "quando il sito sarà live (in demo l'iscrizione resta sul dispositivo)" : "via email"} appena si libera un posto.</p>` : ""}
    ${IS_DEMO_MODE ? `<p class="notice">Demo offline: la prenotazione resta su questo dispositivo, i posti calano qui e generi subito codice e QR. Nessun dato viene inviato.</p>` : ""}
    ${bookingError ? `<p class="error-box" role="alert">${esc(bookingError)}</p>` : ""}
    <form id="booking-form">${participants}
      ${!attesa && count < 3 ? `<button type="button" class="btn btn-ghost full" data-action="add-participant">+ Aggiungi un altro partecipante (max 3)</button>` : ""}
      <p class="field-hint">Il festival è pensato per ragazze e ragazzi dai 10 ai 14 anni. Puoi prenotare fino a 3 partecipanti alla volta.
        Prenotando dichiari di essere il genitore/responsabile dei partecipanti (o di avere la sua autorizzazione).</p>
      <button type="submit" class="btn btn-primary full" ${!attesa && w.postiDisponibili < count ? "disabled" : ""}>
        ${attesa ? "Mettimi in lista d'attesa" : count > 1 ? `Conferma la prenotazione gratuita (${count} partecipanti)` : "Conferma la prenotazione gratuita"}</button>
      <button type="button" class="btn btn-ghost full" data-action="close-dialog">Annulla</button>
    </form>`, !!bookingError);
}

const AUTH_TITOLI: Record<AuthMode, string> = {
  login: "Accedi", register: "Iscriviti gratis", otp: "Verifica la tua email",
  forgot: "Password dimenticata?", reset: "Crea una nuova password",
};
function authDialog(mode: AuthMode): string {
  const demoNote = IS_DEMO_MODE
    ? `<p class="notice"><strong>Demo offline:</strong> il sito non è ancora live, quindi nessuna email viene inviata e l'account resta solo su questo dispositivo. Il codice di verifica demo ti viene mostrato qui. Quando il sito sarà online, userai lo stesso account del sito con OTP via email.</p>` : "";
  const intro =
    mode === "register" ? "Un account gratuito per prenotare i laboratori. L'account è del genitore/responsabile, che prenota per i ragazzi di 10–14 anni. Ti mandiamo un codice di verifica via email."
    : mode === "login" ? "Bentornato/a a Creattività."
    : mode === "otp" ? `Codice di 6 cifre inviato a <strong>${esc(authDraft.email)}</strong>, valido 10 minuti.`
    : mode === "forgot" ? "Inserisci l'email dell'account: ti mandiamo un codice per crearne una nuova."
    : "Inserisci il codice ricevuto e scegli la nuova password.";
  const emailField = `<label class="field">Email<input name="email" type="email" required autocomplete="email" placeholder="nome@email.it" value="${esc(authDraft.email)}" /></label>`;
  const codeField = `<label class="field">Codice di verifica (6 cifre)
    <input name="code" class="code-input" required inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="••••••" /></label>`;
  const passwordField = (label: string, autocomplete: string) => `<label class="field">${label}
    <input name="password" type="password" required ${mode === "login" ? "" : 'minlength="8"'} autocomplete="${autocomplete}" />
    ${mode === "login" ? "" : `<span class="field-hint">Minimo 8 caratteri, con una maiuscola, un numero e un carattere speciale.</span>`}</label>`;
  return dialogShell(AUTH_TITOLI[mode], `
    ${dialogHead(AUTH_TITOLI[mode], "")}
    <p>${intro}</p>${demoNote}
    ${authInfo ? `<p class="done-box" role="status">${esc(authInfo)}</p>` : ""}
    ${authError ? `<p class="error-box" role="alert">${esc(authError)}</p>` : ""}
    <form id="auth-form" data-mode="${mode}">
      ${mode === "register" ? `<div class="form-grid">
        <label class="field">Nome<input name="nome" required minlength="2" autocomplete="given-name" value="${esc(authDraft.nome)}" /></label>
        <label class="field">Cognome<input name="cognome" required minlength="2" autocomplete="family-name" value="${esc(authDraft.cognome)}" /></label></div>` : ""}
      ${mode !== "otp" ? emailField : ""}
      ${mode === "otp" || mode === "reset" ? codeField : ""}
      ${mode === "login" ? passwordField("Password", "current-password") : ""}
      ${mode === "register" ? passwordField("Password", "new-password") : ""}
      ${mode === "reset" ? passwordField("Nuova password", "new-password") +
        `<label class="field">Ripeti la nuova password<input name="confirm" type="password" required autocomplete="new-password" /></label>` : ""}
      ${mode === "register" ? `
        <label class="check-row"><input type="checkbox" name="genitore" required />
          <span>Sono un genitore/responsabile (o un maggiorenne) e creo l'account per prenotare per ragazzi di 10–14 anni.</span></label>
        <label class="check-row"><input type="checkbox" name="consenso" required />
          <span>Ho letto l'<button type="button" class="link-btn inline" data-action="go" data-view="privacy">informativa privacy</button>
          e la <button type="button" class="link-btn inline" data-action="go" data-view="cookie">cookie policy</button>
          e acconsento al trattamento dei dati per le prenotazioni del festival.</span></label>` : ""}
      <button type="submit" class="btn btn-primary full" ${authBusy ? "disabled" : ""}>
        ${authBusy ? "Un attimo…" : mode === "login" ? "Accedi" : mode === "register" ? "Continua: invia il codice" : mode === "otp" ? "Verifica e crea l'account" : mode === "forgot" ? "Invia il codice di reset" : "Reimposta la password"}</button>
    </form>
    <div class="auth-links">
      ${mode === "login" ? `<button type="button" class="link-btn" data-action="auth-mode" data-mode="forgot">Password dimenticata?</button>
        <p>Non hai un account? <button type="button" class="link-btn" data-action="auth-mode" data-mode="register">Iscriviti gratis</button></p>` : ""}
      ${mode === "register" ? `<p>Hai già un account? <button type="button" class="link-btn" data-action="auth-mode" data-mode="login">Accedi</button></p>` : ""}
      ${mode === "otp" ? `<button type="button" class="btn btn-ghost full" data-action="auth-resend" ${authBusy ? "disabled" : ""}>Non è arrivato? Reinvia il codice</button>
        <button type="button" class="link-btn" data-action="auth-mode" data-mode="register">← Correggi i dati</button>` : ""}
      ${mode === "forgot" || mode === "reset" ? `<button type="button" class="link-btn" data-action="auth-mode" data-mode="login">Torna all'accesso</button>` : ""}
    </div>`, !!authError);
}

function dialogHtml(): string {
  if (!dialog) return "";
  if (dialog.kind === "auth") return authDialog(dialog.mode);
  const w = workshops.find((x) => x.id === (dialog as { workshopId: number }).workshopId);
  if (!w) return "";
  return dialog.kind === "guida" ? guidaDialog(w) : bookingDialog(w);
}

/* ---------- Banner cookie Garante 2021 ---------- */
function bannerHtml(): string {
  if (!bannerVisible) return "";
  return `<div class="cookie-banner" role="dialog" aria-label="Informativa cookie e privacy" aria-live="polite">
    <div class="cookie-card">
      <div class="dialog-head"><h2 class="poster cookie-title">Cookie e privacy</h2>
        <button type="button" class="icon-btn" data-action="cookie-reject" aria-label="Chiudi e rifiuta i cookie non tecnici" title="Chiudi: rifiuta i cookie non tecnici">${icon("chiudi", "ico")}</button></div>
      <div class="cookie-body"><p>Usiamo solo archiviazione tecnica (necessaria per l'accesso e le prenotazioni) e, se lo
        consenti, funzionalità di terze parti non analitiche come la mappa.
        <strong>Non usiamo cookie di profilazione né strumenti di analytics.</strong>
        Puoi accettare, rifiutare o scegliere per finalità: la scelta vale 6 mesi e puoi
        cambiarla in ogni momento dal pulsante “Preferenze cookie” nel footer.
        <button type="button" class="link-btn inline" data-action="go" data-view="privacy">Informativa privacy</button> ·
        <button type="button" class="link-btn inline" data-action="go" data-view="cookie">Cookie policy</button></p>
      ${bannerPersonalizza ? `<fieldset class="cookie-choices"><legend>Scegli per finalità</legend>
        <label class="check-row"><input type="checkbox" checked disabled />
          <span><strong>Cookie tecnici (sempre attivi)</strong>
          <span class="desc">Sessione di accesso, sicurezza e preferenze essenziali. Senza di essi l'app non funziona.</span></span></label>
        <label class="check-row"><input type="checkbox" id="cookie-funzionalita" ${bannerFunzionalita ? "checked" : ""} />
          <span><strong>Funzionalità di terze parti (mappa)</strong>
          <span class="desc">Mappa OpenStreetMap: carica contenuti da server esterni (tile.openstreetmap.org). Nessun tracciamento analitico.</span></span></label>
        <p class="desc">Nessuna casella è pre-spuntata: le funzionalità extra sono disattivate finché non le attivi tu.</p>
      </fieldset>` : ""}
      </div>
      <div class="cookie-actions">
        ${bannerPersonalizza ? `
          <button type="button" class="btn btn-primary" data-action="cookie-save">Salva le mie scelte</button>
          <button type="button" class="btn btn-ghost" data-action="cookie-back">Indietro</button>`
        : `
          <button type="button" class="btn btn-secondary" data-action="cookie-accept">Accetta</button>
          <button type="button" class="btn btn-secondary" data-action="cookie-reject">Rifiuta</button>
          <button type="button" class="btn btn-ghost" data-action="cookie-customize">Personalizza</button>`}
      </div>
    </div></div>`;
}

function chooseConsent(funzionalita: boolean): void {
  consent = makeConsent({ funzionalita });
  try { localStorage.setItem(CONSENT_KEY, JSON.stringify(consent)); } catch { /* in memoria */ }
  bannerVisible = false;
  bannerPersonalizza = false;
  toast(funzionalita ? "Grazie: funzionalità mappa attiva. Puoi cambiare idea dal footer." : "Scelta salvata: solo cookie tecnici. Puoi cambiare idea dal footer.");
  render();
}

/* ---------- Header, tab bar, footer: stesse scritte mobile/desktop ---------- */
const NAV_LINKS: { view: View; label: string }[] = [
  { view: "laboratori", label: "Laboratori" },
  { view: "mappa", label: "Mappa" },
  { view: "sponsor", label: "Sponsor" },
  { view: "diario", label: "Diario" },
  { view: "valigia", label: "Valigia" },
  { view: "prenotazioni", label: "Le mie prenotazioni" },
];
const TABS: { view: View; label: string; ico: string }[] = [
  { view: "home", label: "Home", ico: "casa" },
  { view: "laboratori", label: "Laboratori", ico: "forme" },
  { view: "prenotazioni", label: "Prenotazioni", ico: "biglietto" },
  { view: "mappa", label: "Mappa", ico: "pin" },
  { view: "altro", label: "Altro", ico: "menu" },
];

function headerHtml(): string {
  return `<header class="topbar"><div class="wrap topbar-inner">
    <button type="button" class="brand" data-action="go" data-view="home" aria-label="Festival Creattività — home">
      <img src="${LOGO_FESTIVAL_DATA_URI}" alt="" />
      <span class="brand-text"><span class="poster brand-name">Festival <span class="danger-text">Creattività</span></span>
      <span class="brand-sub">Miramare · Rimini · 2–4 settembre 2027</span></span>
    </button>
    <nav class="topnav" aria-label="Navigazione principale">
      ${NAV_LINKS.map((l) => `<button type="button" class="nav-link ${view === l.view ? "active" : ""}" data-action="go" data-view="${l.view}">${l.label}</button>`).join("")}
    </nav>
    <div class="topbar-actions">
      <button type="button" class="music-toggle ${musicPlaying ? "on" : ""}" data-action="toggle-music" aria-pressed="${musicPlaying}"
        aria-label="${musicPlaying ? "Spegni la musica del festival" : "Accendi la musica del festival"}"
        title="${musicError ? "Musica non disponibile al momento" : musicPlaying ? `Musica accesa: ${esc(MUSIC_TRACKS[musicIndex].titolo)}` : "Musica spenta: tocca per accendere"}">
        ${icon("musica", "ico-sm")}<span class="music-label">Musica</span>${icon(musicPlaying ? "pausa" : "play", "ico-sm")}
      </button>
      ${IS_DEMO_MODE ? `<span class="badge badge-sole" title="Demo offline: il sito non è ancora live">DEMO</span>` : ""}
      ${user
        ? `<span class="user-chip">Ciao, ${esc(user.nome)}</span><button type="button" class="btn btn-ghost btn-small" data-action="logout">Esci</button>`
        : `<button type="button" class="btn btn-ghost btn-small" data-action="auth" data-mode="login">Accedi</button>
           <button type="button" class="btn btn-primary btn-small" data-action="auth" data-mode="register">Iscriviti gratis</button>`}
      <button type="button" class="icon-btn menu-btn" data-action="menu" aria-expanded="${menuOpen}" aria-label="${menuOpen ? "Chiudi menu" : "Apri menu"}">${icon(menuOpen ? "chiudi" : "menu", "ico")}</button>
    </div>
  </div>
  ${menuOpen ? `<nav class="mobile-menu" aria-label="Menu">
    ${[...NAV_LINKS,
      { view: "annunci" as View, label: "Bacheca annunci" },
      { view: "altro" as View, label: "Altro e impostazioni" },
      { view: "privacy" as View, label: "Informativa privacy" },
      { view: "cookie" as View, label: "Cookie policy" },
    ].map((l) => `<button type="button" class="nav-link ${view === l.view ? "active" : ""}" data-action="go" data-view="${l.view}">${l.label}</button>`).join("")}
    <button type="button" class="nav-link" data-action="cookie-prefs">Preferenze cookie</button>
    ${user ? `<button type="button" class="nav-link" data-action="logout">Esci (${esc(user.nome)})</button>`
      : `<button type="button" class="nav-link" data-action="auth" data-mode="login">Accedi</button>
         <button type="button" class="nav-link" data-action="auth" data-mode="register">Iscriviti gratis</button>`}
  </nav>` : ""}
  </header>`;
}

function footerHtml(): string {
  const link = (v: View, label: string) => `<li><button type="button" class="footer-link" data-action="go" data-view="${v}">${label}</button></li>`;
  return `<footer class="footer"><div class="sea-bar" aria-hidden="true"></div>
    <div class="wrap footer-grid">
      <div><p class="poster footer-brand"><img src="${LOGO_FESTIVAL_DATA_URI}" alt="" /> Creattività</p>
        <p>Festival della Didattica Creativa — 2–4 settembre 2027, Miramare (Rimini).
          Gratuito, aperto a tutti, con focus su ragazze e ragazzi dai 10 ai 14 anni e famiglie.</p></div>
      <div><p class="footer-h">Luoghi</p><ul>
        <li>Scuola Agostino Di Duccio — Viale Parigi</li><li>Parco Spina Verde</li><li>Parco del Mare — Lungomare</li></ul>
        <p><button type="button" class="footer-link underline" data-action="go" data-view="mappa">Mappa e indicazioni →</button></p></div>
      <div><p class="footer-h">Organizzato da</p><ul>
        <li>Volontari civici Ci.Vi.Vo. “Creattività”</li>
        <li>Scuola Secondaria di 1° grado Agostino Di Duccio</li>
        <li>Istituto Comprensivo · Comune di Rimini</li><li>Artigiani e realtà locali</li></ul>
        <p><button type="button" class="footer-link underline" data-action="go" data-view="laboratori">Prenota un laboratorio →</button></p></div>
      <div><p class="footer-h">Il festival</p><ul>
        ${link("annunci", "Bacheca annunci")}${link("sponsor", "Sponsor e patrocini")}
        ${link("diario", "Diario del festival")}${link("valigia", "Valigia del partecipante")}
        ${link("prenotazioni", "Le mie prenotazioni")}</ul>
        <p class="footer-h">Privacy e cookie</p><ul>
        ${link("privacy", "Informativa privacy")}${link("cookie", "Cookie policy")}
        <li><button type="button" class="footer-link" data-action="cookie-prefs">Preferenze cookie</button></li></ul></div>
    </div>
    <div class="footer-bottom">Creattività — Miramare (Rimini) · Imparare facendo · Ingresso gratuito</div>
  </footer>`;
}

function render(): void {
  applySettings();
  const body =
    view === "home" ? homeView()
    : view === "laboratori" ? laboratoriView()
    : view === "prenotazioni" ? prenotazioniView()
    : view === "mappa" ? mappaView()
    : view === "sponsor" ? sponsorView()
    : view === "diario" ? diarioView()
    : view === "valigia" ? valigiaView()
    : view === "annunci" ? annunciView()
    : view === "privacy" ? privacyView()
    : view === "cookie" ? cookieView()
    : view === "notfound" ? notFoundView()
    : altroView();
  app!.innerHTML = `
    ${headerHtml()}
    <main>${body}</main>
    ${footerHtml()}
    <nav class="tabbar" aria-label="Navigazione app">
      ${TABS.map((t) => `<button type="button" data-action="go" data-view="${t.view}" ${view === t.view ? 'aria-current="page"' : ""}>${icon(t.ico, "ico")}<span>${t.label}</span></button>`).join("")}
    </nav>
    ${bannerHtml()}
    ${dialogHtml()}
    ${toastMsg ? `<div class="toast" role="status">${esc(toastMsg)}</div>` : ""}`;
  document.body.classList.toggle("no-scroll", dialog !== null);
  bindEvents();
  observeReveals();
  void paintQrCodes();
  if (dialog) {
    const card = app!.querySelector<HTMLElement>("[data-dialog-card]");
    const first = card?.querySelector<HTMLElement>("input, select, textarea, button:not(.icon-btn)");
    first?.focus({ preventScroll: true });
  }
}

let revealObserver: IntersectionObserver | null = null;
function observeReveals(): void {
  revealObserver?.disconnect();
  const els = app!.querySelectorAll<HTMLElement>(".reveal:not(.revealed)");
  if (!settings.anim || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
    els.forEach((el) => el.classList.add("revealed"));
    return;
  }
  revealObserver = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("revealed"); revealObserver?.unobserve(e.target); }
  }, { threshold: 0.08, rootMargin: "0px 0px -4% 0px" });
  els.forEach((el) => revealObserver!.observe(el));
}

async function paintQrCodes(): Promise<void> {
  const imgs = app!.querySelectorAll<HTMLImageElement>("img[data-qr]");
  for (const img of imgs) {
    try {
      img.src = await QRCode.toDataURL(img.dataset.qr ?? "", { width: 380, margin: 1, color: { dark: "#123240", light: "#ffffff" } });
    } catch { img.alt = `Codice prenotazione ${img.dataset.qr ?? ""}`; }
  }
}

function go(v: View): void {
  view = v;
  menuOpen = false;
  dialog = null;
  bookingDone = "";
  bookingError = "";
  if (location.hash !== `#/${v}`) history.replaceState(null, "", `#/${v}`);
  render();
  window.scrollTo({ top: 0 });
}

function openPrenota(workshopId: number): void {
  participantCount = 1;
  draftParticipants = [];
  bookingError = "";
  bookingDone = "";
  dialog = user ? { kind: "booking", workshopId } : { kind: "guida", workshopId };
  render();
}
function openAuth(mode: AuthMode, returnWorkshopId: number | null = null): void {
  authError = "";
  authInfo = "";
  menuOpen = false;
  dialog = { kind: "auth", mode, returnWorkshopId };
  render();
}
function authSuccess(u: ApiUser, msg: string): void {
  user = u;
  if (IS_DEMO_MODE) writeJSON(LS.user, u);
  const back = dialog?.kind === "auth" ? dialog.returnWorkshopId : null;
  toast(msg);
  if (back !== null && back !== undefined) {
    participantCount = 1;
    draftParticipants = [];
    bookingError = "";
    bookingDone = "";
    dialog = { kind: "booking", workshopId: back };
  } else {
    dialog = null;
  }
  render();
}
function readDraftParticipants(): Participant[] {
  const form = app!.querySelector<HTMLFormElement>("#booking-form");
  if (!form) return draftParticipants;
  const data = new FormData(form);
  return Array.from({ length: participantCount }, (_, i) => ({
    firstName: String(data.get(`firstName-${i}`) ?? ""),
    lastName: String(data.get(`lastName-${i}`) ?? ""),
    age: Number(data.get(`age-${i}`) ?? 0),
    extraInfo: String(data.get(`extraInfo-${i}`) ?? "") || undefined,
  }));
}
function makeOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function submitBooking(workshopId: number, participants: Participant[]): Promise<void> {
  const w = workshops.find((x) => x.id === workshopId);
  if (!w) { bookingError = "Laboratorio non trovato."; render(); return; }
  const attesa = w.postiDisponibili <= 0;
  const list = attesa ? participants.slice(0, 1) : participants;
  const invalid = validateParticipants(list);
  if (invalid) { bookingError = invalid; render(); return; }
  bookingError = "";
  if (IS_DEMO_MODE) {
    if (attesa) {
      const result = joinWaitlistLocally(workshops, waitlist, workshopId, list[0]);
      if ("error" in result) { bookingError = result.error; render(); return; }
      waitlist = result.waitlist;
      persistBookingsAndSeats();
      bookingDone = `Sei in lista d'attesa per “${w.titolo}” (demo offline: iscrizione solo su questo dispositivo). La trovi in “Le mie prenotazioni”.`;
    } else {
      const result = bookLocally(workshops, bookings, workshopId, list);
      if ("error" in result) { bookingError = result.error; render(); return; }
      workshops = result.workshops;
      bookings = result.bookings;
      persistBookingsAndSeats();
      const nomi = list.map((p) => `${p.firstName.trim()} ${p.lastName.trim()}`).join(", ");
      bookingDone = `Prenotazione confermata per ${nomi}! Codice ${result.booking.code}: QR personale in “Le mie prenotazioni”. Posti rimasti: ${workshops.find((x) => x.id === workshopId)?.postiDisponibili}. (Demo offline)`;
    }
    toast(attesa ? "Iscrizione in lista d'attesa registrata." : "Prenotazione confermata!");
    render();
    return;
  }
  const result = attesa ? await apiWaitlist(workshopId, list[0]) : await apiBook(workshopId, list);
  if (!result.ok) { bookingError = result.error; render(); return; }
  const refreshed = await loadWorkshops();
  workshops = refreshed.workshops;
  sourceWarning = refreshed.warning ?? "";
  if (!attesa) {
    const code = (result.data as { booking?: { code?: string } }).booking?.code || "Vedi email di conferma";
    bookings = [{
      id: `${Date.now()}-${workshopId}`, workshopId, workshopTitle: w.titolo,
      dataOra: w.dataOra, luogo: w.luogo, participants: list, code,
      createdAt: new Date().toISOString(), origin: "api",
    }, ...bookings];
    persistBookingsAndSeats();
  }
  bookingDone = result.data.message ?? (attesa
    ? "Sei in lista d'attesa. Ti avviseremo via email appena si libera un posto."
    : "Prenotazione confermata! Controlla la tua email e “Le mie prenotazioni” per il QR.");
  toast("Fatto!");
  render();
}

async function submitAuth(mode: AuthMode, form: HTMLFormElement): Promise<void> {
  const data = new FormData(form);
  const nome = String(data.get("nome") ?? authDraft.nome).trim();
  const cognome = String(data.get("cognome") ?? authDraft.cognome).trim();
  const email = String(data.get("email") ?? authDraft.email).trim().toLowerCase();
  const password = String(data.get("password") ?? "");
  const confirm = String(data.get("confirm") ?? "");
  const code = String(data.get("code") ?? "").replace(/\D/g, "").slice(0, 6);
  authDraft = { nome: nome || authDraft.nome, cognome: cognome || authDraft.cognome, email: email || authDraft.email };
  authError = "";
  const fail = (msg: string) => { authError = msg; authBusy = false; render(); };

  if (mode !== "otp") {
    const badEmail = validateEmail(email);
    if (badEmail) return fail(badEmail);
  }
  if (mode === "register") {
    if (nome.length < 2 || cognome.length < 2) return fail("Scrivi nome e cognome del genitore/responsabile.");
    if (!data.get("genitore")) return fail("L'account va creato da un genitore/responsabile o da un maggiorenne: conferma la dichiarazione.");
    if (!data.get("consenso")) return fail("Per iscriverti devi accettare l'informativa privacy.");
    const badPw = validatePassword(password);
    if (badPw) return fail(badPw);
  }
  if (mode === "otp" || mode === "reset") {
    const badCode = validateOtpCode(code);
    if (badCode) return fail(badCode);
  }
  if (mode === "reset") {
    if (password !== confirm) return fail("Le due password non coincidono.");
    const badPw = validatePassword(password);
    if (badPw) return fail(badPw);
  }

  authBusy = true;
  render();

  if (IS_DEMO_MODE) {
    authBusy = false;
    if (mode === "register") {
      const otp = makeOtp();
      demoAccount = { nome, cognome, email, passHash: demoPasswordHash(email, password), verified: false, otp };
      writeJSON(LS.account, demoAccount);
      authInfo = `Demo offline: nessuna email inviata. Il tuo codice di verifica demo è ${otp} (sul sito live arriverebbe via email, valido 10 minuti).`;
      if (dialog?.kind === "auth") dialog = { ...dialog, mode: "otp" };
      render();
    } else if (mode === "otp") {
      if (!demoAccount || demoAccount.email !== authDraft.email) return fail("Nessuna registrazione demo in corso per questa email: ricomincia da “Iscriviti gratis”.");
      if (demoAccount.otp !== code) return fail("Codice non corretto: controlla le 6 cifre del codice demo.");
      demoAccount = { ...demoAccount, verified: true, otp: null };
      writeJSON(LS.account, demoAccount);
      authSuccess({ nome: demoAccount.nome, cognome: demoAccount.cognome, email: demoAccount.email }, "Account demo creato! Benvenuto/a a Creattività.");
    } else if (mode === "login") {
      if (!demoAccount || demoAccount.email !== email) return fail("Nessun account demo con questa email su questo dispositivo. Iscriviti gratis oppure, quando il sito sarà live, accedi con l'account del sito.");
      if (demoAccount.passHash !== demoPasswordHash(email, password)) return fail("Password non corretta.");
      if (!demoAccount.verified) {
        const otp = makeOtp();
        demoAccount = { ...demoAccount, otp };
        writeJSON(LS.account, demoAccount);
        authInfo = `Account non ancora verificato. Codice di verifica demo: ${otp}.`;
        if (dialog?.kind === "auth") dialog = { ...dialog, mode: "otp" };
        render();
        return;
      }
      authSuccess({ nome: demoAccount.nome, cognome: demoAccount.cognome, email }, "Accesso riuscito! Bentornato/a.");
    } else if (mode === "forgot") {
      if (!demoAccount || demoAccount.email !== email) return fail("Nessun account demo con questa email su questo dispositivo: iscriviti gratis.");
      const otp = makeOtp();
      demoAccount = { ...demoAccount, otp };
      writeJSON(LS.account, demoAccount);
      authInfo = `Demo offline: nessuna email inviata. Il tuo codice di reset demo è ${otp} (valido 10 minuti sul sito live).`;
      if (dialog?.kind === "auth") dialog = { ...dialog, mode: "reset" };
      render();
    } else if (mode === "reset") {
      if (!demoAccount || demoAccount.email !== email) return fail("Nessun account demo con questa email su questo dispositivo.");
      if (demoAccount.otp !== code) return fail("Codice non corretto: controlla le 6 cifre del codice demo.");
      demoAccount = { ...demoAccount, passHash: demoPasswordHash(email, password), otp: null, verified: true };
      writeJSON(LS.account, demoAccount);
      authInfo = "Password aggiornata. Ora puoi accedere.";
      if (dialog?.kind === "auth") dialog = { ...dialog, mode: "login" };
      render();
    }
    return;
  }

  /* API live: stesse rotte del sito. */
  if (mode === "login") {
    const r = await apiLogin(email, password);
    authBusy = false;
    if (!r.ok) return fail(r.error);
    authSuccess(r.data.user, "Accesso riuscito! Bentornato/a.");
  } else if (mode === "register") {
    const r = await apiRegisterRequest(nome, cognome, email, password);
    authBusy = false;
    if (!r.ok) return fail(r.error);
    authInfo = r.data.message ?? "Ti abbiamo inviato un codice di verifica via email.";
    if (dialog?.kind === "auth") dialog = { ...dialog, mode: "otp" };
    render();
  } else if (mode === "otp") {
    const r = await apiRegisterVerify(authDraft.email, code);
    authBusy = false;
    if (!r.ok) return fail(r.error);
    authSuccess(r.data.user ?? { nome: authDraft.nome, cognome: authDraft.cognome, email: authDraft.email }, "Account creato! Benvenuto/a a Creattività.");
  } else if (mode === "forgot") {
    const r = await apiForgotPassword(email);
    authBusy = false;
    if (!r.ok) return fail(r.error);
    authInfo = "Se l'email è registrata, riceverai un codice di 6 cifre (valido 10 minuti).";
    if (dialog?.kind === "auth") dialog = { ...dialog, mode: "reset" };
    render();
  } else if (mode === "reset") {
    const r = await apiResetPassword(email, code, password);
    authBusy = false;
    if (!r.ok) return fail(r.error);
    authInfo = "Password aggiornata. Ora puoi accedere.";
    if (dialog?.kind === "auth") dialog = { ...dialog, mode: "login" };
    render();
  }
}

function bindEvents(): void {
  app!.querySelectorAll<HTMLElement>("[data-action]").forEach((el) => {
    el.addEventListener("click", (event) => {
      const action = el.dataset.action;
      if (action === "backdrop") {
        if (event.target === el) { dialog = null; render(); }
        return;
      }
      if (action === "go") go((el.dataset.view as View) ?? "home");
      else if (action === "menu") { menuOpen = !menuOpen; render(); }
      else if (action === "prenota") openPrenota(Number(el.dataset.id));
      else if (action === "auth") openAuth((el.dataset.mode as AuthMode) ?? "login", el.dataset.return ? Number(el.dataset.return) : null);
      else if (action === "auth-mode") {
        const form = app!.querySelector<HTMLFormElement>("#auth-form");
        if (form) {
          const d = new FormData(form);
          authDraft = {
            nome: String(d.get("nome") ?? authDraft.nome),
            cognome: String(d.get("cognome") ?? authDraft.cognome),
            email: String(d.get("email") ?? authDraft.email),
          };
        }
        authError = ""; authInfo = "";
        if (dialog?.kind === "auth") dialog = { ...dialog, mode: el.dataset.mode as AuthMode };
        render();
      } else if (action === "auth-resend") {
        if (IS_DEMO_MODE && demoAccount) {
          const otp = makeOtp();
          demoAccount = { ...demoAccount, otp };
          writeJSON(LS.account, demoAccount);
          authInfo = `Nuovo codice di verifica demo: ${otp} (nessuna email inviata in demo offline).`;
          authError = "";
          render();
        } else if (!IS_DEMO_MODE) {
          authBusy = true; render();
          void apiRegisterRequest(authDraft.nome, authDraft.cognome, authDraft.email, "").then((r) => {
            authBusy = false;
            if (!r.ok) authError = r.error;
            else authInfo = "Nuovo codice inviato: controlla la tua email (valido 10 minuti).";
            render();
          });
        }
      } else if (action === "close-dialog") { dialog = null; bookingDone = ""; bookingError = ""; render(); }
      else if (action === "add-participant") {
        draftParticipants = readDraftParticipants();
        participantCount = Math.min(3, participantCount + 1);
        render();
      } else if (action === "remove-participant") {
        draftParticipants = readDraftParticipants().filter((_, i) => i !== Number(el.dataset.id));
        participantCount = Math.max(1, participantCount - 1);
        render();
      } else if (action === "area") {
        filters.categoria = el.dataset.area ?? "Tutte";
        filters.giorno = "";
        go("laboratori");
      } else if (action === "day") { filters.giorno = el.dataset.day ?? ""; render(); }
      else if (action === "reset-filters") { filters.giorno = ""; filters.categoria = "Tutte"; filters.query = ""; render(); }
      else if (action === "cancel") {
        const result = cancelLocally(workshops, bookings, el.dataset.id ?? "");
        workshops = result.workshops;
        bookings = result.bookings;
        persistBookingsAndSeats();
        toast("Prenotazione annullata: posti liberati.");
        render();
      } else if (action === "cancel-waitlist") {
        waitlist = waitlist.filter((e) => e.id !== el.dataset.id);
        persistBookingsAndSeats();
        toast("Iscrizione in lista d'attesa rimossa.");
        render();
      } else if (action === "logout") {
        user = null;
        menuOpen = false;
        try { localStorage.removeItem(LS.user); } catch { /* ok */ }
        if (!IS_DEMO_MODE) void apiLogout();
        toast("Sei uscito. A presto!");
        render();
      } else if (action === "toggle-music") toggleMusic();
      else if (action === "track") {
        const i = Number(el.dataset.id);
        if (musicPlaying && musicIndex === i) toggleMusic();
        else playMusicTrack(i);
      } else if (action === "toggle-dark") { settings = { ...settings, dark: !settings.dark }; render(); }
      else if (action === "toggle-anim") { settings = { ...settings, anim: !settings.anim }; render(); }
      else if (action === "cookie-accept") chooseConsent(true);
      else if (action === "cookie-reject") chooseConsent(false);
      else if (action === "cookie-customize") { bannerPersonalizza = true; bannerFunzionalita = consent?.scelte.funzionalita ?? false; render(); }
      else if (action === "cookie-back") { bannerPersonalizza = false; render(); }
      else if (action === "cookie-save") {
        const box = app!.querySelector<HTMLInputElement>("#cookie-funzionalita");
        chooseConsent(box?.checked === true);
      } else if (action === "cookie-prefs") {
        menuOpen = false;
        bannerFunzionalita = consent?.scelte.funzionalita ?? false;
        bannerPersonalizza = true;
        bannerVisible = true;
        render();
        window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
      } else if (action === "export-diary") {
        const text = readJSON<string>(LS.diary, "");
        const blob = new Blob([`Diario del festival Creattività\n2–4 settembre 2027, Miramare (Rimini)\n\n${text}\n`], { type: "text/plain;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "diario-creattivita.txt";
        a.click();
        URL.revokeObjectURL(a.href);
        toast("Diario esportato.");
      }
    });
  });

  const query = app!.querySelector<HTMLInputElement>("#filter-query");
  query?.addEventListener("input", () => {
    filters.query = query.value;
    const pos = query.selectionStart;
    render();
    const next = app!.querySelector<HTMLInputElement>("#filter-query");
    next?.focus();
    if (pos !== null) next?.setSelectionRange(pos, pos);
  });
  app!.querySelector<HTMLSelectElement>("#filter-category")?.addEventListener("change", (e) => {
    filters.categoria = (e.target as HTMLSelectElement).value;
    render();
  });
  const diary = app!.querySelector<HTMLTextAreaElement>("#diary");
  diary?.addEventListener("input", () => writeJSON(LS.diary, diary.value));
  app!.querySelectorAll<HTMLInputElement>("[data-valigia]").forEach((box) => {
    box.addEventListener("change", () => {
      const checked = new Set(readJSON<string[]>(LS.valigia, []));
      if (box.checked) checked.add(box.dataset.valigia ?? "");
      else checked.delete(box.dataset.valigia ?? "");
      writeJSON(LS.valigia, [...checked]);
    });
  });
  const bookingForm = app!.querySelector<HTMLFormElement>("#booking-form");
  bookingForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    if (dialog?.kind !== "booking") return;
    draftParticipants = readDraftParticipants();
    void submitBooking(dialog.workshopId, draftParticipants);
  });
  const authForm = app!.querySelector<HTMLFormElement>("#auth-form");
  authForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    void submitAuth(authForm.dataset.mode as AuthMode, authForm);
  });
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (dialog) { dialog = null; render(); }
    else if (menuOpen) { menuOpen = false; render(); }
  }
});

const ROUTES: View[] = ["home", "laboratori", "prenotazioni", "mappa", "altro", "sponsor", "diario", "valigia", "annunci", "privacy", "cookie"];
function viewFromHash(): View {
  const raw = location.hash.replace(/^#\/?/, "").split("?")[0];
  if (!raw) return "home";
  return (ROUTES as string[]).includes(raw) ? (raw as View) : "notfound";
}
window.addEventListener("hashchange", () => {
  const v = viewFromHash();
  if (v !== view) { view = v; menuOpen = false; dialog = null; render(); window.scrollTo({ top: 0 }); }
});

async function init(): Promise<void> {
  applySettings();
  view = viewFromHash();
  app!.innerHTML = `<div class="wrap section"><p class="notice" role="status">Carico i laboratori del festival…</p></div>`;
  const result = await loadWorkshops();
  workshops = result.workshops;
  sourceWarning = result.warning ?? "";
  if (IS_DEMO_MODE) {
    const seats = readJSON<Record<number, number>>(LS.seats, {});
    workshops = workshops.map((w) =>
      typeof seats[w.id] === "number"
        ? { ...w, postiDisponibili: Math.max(0, Math.min(w.postiTotali, seats[w.id])) }
        : w,
    );
  } else {
    user = await apiMe();
  }
  render();
}

void init();
