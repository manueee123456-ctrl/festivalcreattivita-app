import "./style.css";
import QRCode from "qrcode";
import { Capacitor } from "@capacitor/core";
import {
  CATEGORIES,
  FESTIVAL_DAYS,
  PLACES,
  SPONSORS,
  VALIGIA_ITEMS,
  type Workshop,
} from "./data.ts";
import {
  bookLocally,
  cancelLocally,
  filterWorkshops,
  formatDateTime,
  type Booking,
  type Participant,
} from "./logic.ts";
import { IS_DEMO_MODE, loadWorkshops } from "./api.ts";

type View = "home" | "laboratori" | "prenotazioni" | "mappa" | "altro";

interface Settings {
  dark: boolean;
  anim: boolean;
}

const LS = {
  bookings: "fdc.bookings.v1",
  seats: "fdc.seats.v1",
  settings: "fdc.settings.v1",
  diary: "fdc.diary.v1",
  valigia: "fdc.valigia.v1",
} as const;

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage pieno o non disponibile: l'app continua in memoria */
  }
}
function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

let view: View = "home";
let workshops: Workshop[] = [];
let sourceWarning = "";
let bookings: Booking[] = readJSON<Booking[]>(LS.bookings, []);
let settings: Settings = readJSON<Settings>(LS.settings, { dark: false, anim: true });
let selectedWorkshopId: number | null = null;
let participantCount = 1;
let formError = "";
let formSuccess = "";
const filters = { giorno: "", categoria: "Tutte", query: "" };

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("Elemento #app mancante");

/**
 * Musica del festival: stessa playlist del sito, pulsante accendi/spegni
 * nella topbar di ogni schermata (richiesta Manuel 2026-12-13). L'oggetto
 * Audio vive fuori dal DOM renderizzato: cambiando vista la musica non si
 * interrompe. Nessun autoplay: parte solo al tocco dell'utente.
 * Traccia piano unificata: "Classical vibes 2" di Grigoriy Nuzhny.
 * Gli mp3 sono nel bundle (public/audio/), quindi funziona anche offline.
 */
const MUSIC_TRACKS = [
  { titolo: "Feeling Happy", autore: "Ahjay Stelino", file: "./audio/feeling-happy-ahjay-stelino.mp3", durata: "2:28" },
  { titolo: "Let's Play Africa", autore: "Michael Ramir C.", file: "./audio/lets-play-africa-michael-ramir.mp3", durata: "1:54" },
  { titolo: "One More Dance", autore: "Arulo", file: "./audio/one-more-dance-arulo.mp3", durata: "1:40" },
  { titolo: "Classical vibes 2", autore: "Grigoriy Nuzhny", file: "./audio/classical-vibes-2-grigoriy-nuzhny.mp3", durata: "1:53" },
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
  if (!musicAudio.src.endsWith(track.file.replace("./", "/"))) {
    musicAudio.src = track.file;
  }
  musicError = false;
  void musicAudio
    .play()
    .then(() => {
      musicPlaying = true;
      render();
    })
    .catch(() => {
      musicPlaying = false;
      musicError = true;
      render();
    });
}

function toggleMusic(): void {
  if (musicPlaying) {
    musicAudio.pause();
    musicPlaying = false;
    render();
  } else {
    playMusicTrack(musicIndex);
  }
}

musicAudio.addEventListener("ended", () => playMusicTrack(musicIndex + 1));
musicAudio.addEventListener("error", () => {
  musicPlaying = false;
  musicError = true;
  render();
});

function applySettings(): void {
  document.documentElement.dataset.theme = settings.dark ? "dark" : "light";
  document.documentElement.dataset.anim = settings.anim ? "on" : "off";
  writeJSON(LS.settings, settings);
}

function persistBookingsAndSeats(): void {
  writeJSON(LS.bookings, bookings);
  const seats: Record<number, number> = {};
  for (const w of workshops) seats[w.id] = w.postiDisponibili;
  writeJSON(LS.seats, seats);
}

function categoryChip(categoria: string): string {
  const cls =
    categoria === "Evento speciale"
      ? "corallo"
      : categoria === "Cucina"
        ? "sole"
        : categoria === "Natura e Ambiente"
          ? "foglia"
          : "";
  return `<span class="chip ${cls}">${esc(categoria)}</span>`;
}

function workshopCard(w: Workshop): string {
  const low = w.postiDisponibili <= 3;
  return `
  <article class="card">
    ${categoryChip(w.categoria)}
    <h3>${esc(w.titolo)}</h3>
    <div class="meta">
      <span>${esc(formatDateTime(w.dataOra))}</span>
      <span>${esc(w.luogo)}</span>
    </div>
    <div class="actions">
      <button class="btn" data-action="detail" data-id="${w.id}" ${w.postiDisponibili === 0 ? "disabled" : ""}>
        ${w.postiDisponibili === 0 ? "Esaurito" : "Dettagli e prenota"}
      </button>
      <span class="seats ${low ? "low" : ""}">${w.postiDisponibili} posti liberi</span>
    </div>
  </article>`;
}

function homeView(): string {
  const next = [...workshops]
    .sort((a, b) => a.dataOra.localeCompare(b.dataOra))
    .slice(0, 4);
  return `
  <section class="view">
    <div class="hero">
      <p class="dates">2–4 settembre 2027 · Miramare, Rimini</p>
      <h1>La scuola si ribalta: si impara facendo</h1>
      <p>Tre giorni gratuiti di laboratori pratici per ragazzi dai 10 ai 14 anni e famiglie, tra scuola, parco e mare.</p>
      <button class="btn" data-action="go" data-view="laboratori">Scopri i laboratori</button>
    </div>
    ${sourceWarning ? `<p class="notice" role="status">${esc(sourceWarning)}</p>` : ""}
    ${IS_DEMO_MODE ? `<p class="notice">Modalità demo offline: laboratori di esempio 2027 e prenotazioni salvate solo su questo dispositivo. Quando il sito sarà live, l'app leggerà i dati veri.</p>` : ""}
    <h2 class="section-title">Primi appuntamenti</h2>
    <div class="grid">${next.map(workshopCard).join("")}</div>
    <h2 class="section-title">I luoghi del festival</h2>
    <div class="grid three">
      ${PLACES.slice(0, 3).map((p) => `<article class="card"><h3>${esc(p.nome)}</h3><div class="meta"><span>${esc(p.indirizzo)}</span><span>${esc(p.descrizione)}</span></div></article>`).join("")}
    </div>
  </section>`;
}

function detailView(w: Workshop): string {
  const items = VALIGIA_ITEMS[w.categoria] ?? ["Borraccia", "Vestiti comodi"];
  const participants = Array.from({ length: participantCount }, (_, i) => `
    <fieldset class="participant">
      <legend><strong>Partecipante ${i + 1}</strong></legend>
      <div class="row">
        <label class="field">Nome
          <input name="firstName-${i}" autocomplete="given-name" maxlength="50" required />
        </label>
        <label class="field">Cognome
          <input name="lastName-${i}" autocomplete="family-name" maxlength="50" required />
        </label>
        <label class="field">Età
          <select name="age-${i}" required>
            <option value="">Scegli</option>
            ${[10, 11, 12, 13, 14].map((a) => `<option value="${a}">${a} anni</option>`).join("")}
          </select>
        </label>
      </div>
      <label class="field">Info in più (opzionale)
        <textarea name="extraInfo-${i}" maxlength="500" placeholder="Allergie, esigenze, note per gli organizzatori"></textarea>
      </label>
    </fieldset>`).join("");
  return `
  <section class="view">
    <button class="btn ghost" data-action="back">← Laboratori</button>
    <div class="sheet">
      ${categoryChip(w.categoria)}
      <h2>${esc(w.titolo)}</h2>
      <div class="meta">
        <span>${esc(formatDateTime(w.dataOra))}</span>
        <span>${esc(w.luogo)}</span>
        <span class="seats ${w.postiDisponibili <= 3 ? "low" : ""}">${w.postiDisponibili} posti liberi su ${w.postiTotali}</span>
      </div>
      <p>${esc(w.descrizione)}</p>
      <h3>Valigia: cosa portare</h3>
      <ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
      <h3>Prenota gratis</h3>
      <p class="meta">Fino a 3 partecipanti, età dai 10 ai 14 anni. ${IS_DEMO_MODE ? "In demo la prenotazione resta su questo dispositivo e genera subito codice e QR." : "La prenotazione reale richiede l'accesso con OTP email sul sito."}</p>
      ${formError ? `<p class="error" role="alert">${esc(formError)}</p>` : ""}
      ${formSuccess ? `<p class="success" role="status">${esc(formSuccess)}</p>` : ""}
      <form id="booking-form">
        ${participants}
        <div class="actions" style="display:flex;gap:10px;flex-wrap:wrap">
          ${participantCount < 3 ? `<button type="button" class="btn ghost" data-action="add-participant">+ Aggiungi partecipante</button>` : ""}
          ${participantCount > 1 ? `<button type="button" class="btn ghost" data-action="remove-participant">− Rimuovi ultimo</button>` : ""}
          <button type="submit" class="btn" ${w.postiDisponibili === 0 ? "disabled" : ""}>Conferma prenotazione</button>
        </div>
      </form>
    </div>
  </section>`;
}

function laboratoriView(): string {
  const selected = workshops.find((w) => w.id === selectedWorkshopId);
  if (selected) return detailView(selected);
  const list = filterWorkshops(workshops, filters);
  return `
  <section class="view">
    <h2 class="section-title">Laboratori ed eventi</h2>
    <div class="filters">
      <label class="field">Cerca
        <input id="filter-query" type="search" placeholder="Mosaico, cucina, mare…" value="${esc(filters.query)}" />
      </label>
      <label class="field">Giorno
        <select id="filter-day">
          ${FESTIVAL_DAYS.map((d) => `<option value="${d.value}" ${filters.giorno === d.value ? "selected" : ""}>${d.label}</option>`).join("")}
        </select>
      </label>
      <label class="field">Categoria
        <select id="filter-category">
          ${CATEGORIES.map((c) => `<option value="${esc(c)}" ${filters.categoria === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
        </select>
      </label>
    </div>
    ${list.length === 0 ? `<div class="card empty">Nessun laboratorio con questi filtri. Prova a cambiare giorno o categoria.</div>` : `<div class="grid">${list.map(workshopCard).join("")}</div>`}
  </section>`;
}

function prenotazioniView(): string {
  if (bookings.length === 0) {
    return `<section class="view"><h2 class="section-title">Le mie prenotazioni</h2>
      <div class="card empty"><p>Non hai ancora prenotazioni su questo dispositivo.</p>
      <button class="btn" data-action="go" data-view="laboratori">Prenota un laboratorio</button></div></section>`;
  }
  return `<section class="view"><h2 class="section-title">Le mie prenotazioni</h2>
    ${formSuccess ? `<p class="success" role="status">${esc(formSuccess)}</p>` : ""}
    <div class="grid">
    ${bookings.map((b) => `
      <article class="card booking-card">
        <div>
          <h3>${esc(b.workshopTitle)}</h3>
          <div class="meta">
            <span>${esc(formatDateTime(b.dataOra))}</span>
            <span>${esc(b.luogo)}</span>
            <span>${b.participants.map((p) => `${esc(p.firstName)} ${esc(p.lastName)}, ${p.age} anni`).join(" · ")}</span>
          </div>
          <p class="code">${esc(b.code)}</p>
          <p class="meta">Mostra questo codice o il QR all'ingresso.</p>
          <button class="btn danger" data-action="cancel" data-id="${esc(b.id)}">Annulla prenotazione</button>
        </div>
        <img class="qr" data-qr="${esc(b.code)}" alt="QR della prenotazione ${esc(b.code)}" />
      </article>`).join("")}
    </div></section>`;
}

function mappaView(): string {
  return `<section class="view"><h2 class="section-title">Mappa e luoghi</h2>
    <p class="notice">Festival diffuso a Miramare. Con il Metromare scendi a <strong>Miramare Station</strong>: da lì tutti i luoghi sono raggiungibili a piedi.</p>
    <div class="grid">
      ${PLACES.map((p) => `<article class="card">
        <h3>${esc(p.nome)}</h3>
        <div class="meta"><span>${esc(p.indirizzo)}</span><span>${esc(p.descrizione)}</span><span>${esc(p.daStazione)}</span></div>
        <div class="actions"><a class="btn secondary" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=16/${p.lat}/${p.lon}">Apri in mappa</a></div>
      </article>`).join("")}
    </div></section>`;
}

function altroView(): string {
  const diary = readJSON<string>(LS.diary, "");
  const checked = readJSON<string[]>(LS.valigia, []);
  const allItems = [...new Set(Object.values(VALIGIA_ITEMS).flat())];
  return `<section class="view">
    <h2 class="section-title">Diario del festival</h2>
    <div class="sheet">
      <label class="field">Le tue note
        <textarea id="diary" placeholder="Cosa hai fatto, cosa ti è piaciuto, cosa vuoi rifare…">${esc(diary)}</textarea>
      </label>
      <p class="meta">Salvato automaticamente su questo dispositivo.</p>
    </div>
    <h2 class="section-title">Valigia</h2>
    <div class="sheet"><ul class="checklist">
      ${allItems.map((item) => `<li><label><input type="checkbox" data-valigia="${esc(item)}" ${checked.includes(item) ? "checked" : ""} /> ${esc(item)}</label></li>`).join("")}
    </ul></div>
    <h2 class="section-title">Sponsor e collaborazioni</h2>
    <div class="sponsor-grid">
      ${SPONSORS.map((s) => `<div class="card">${esc(s)}</div>`).join("")}
    </div>
    <h2 class="section-title">Impostazioni</h2>
    <div class="sheet">
      <div class="switch-row"><span><strong>Tema scuro</strong><br /><span class="meta">Colori mare profondo, testo crema.</span></span>
        <button class="btn ${settings.dark ? "" : "ghost"}" data-action="toggle-dark" aria-pressed="${settings.dark}">${settings.dark ? "Attivo" : "Disattivo"}</button></div>
      <div class="switch-row"><span><strong>Animazioni</strong><br /><span class="meta">Movimenti brevi e leggeri. Rispettiamo anche l'impostazione di sistema.</span></span>
        <button class="btn ${settings.anim ? "" : "ghost"}" data-action="toggle-anim" aria-pressed="${settings.anim}">${settings.anim ? "Attive" : "Spente"}</button></div>
      <div class="switch-row"><span><strong>Musica del festival</strong><br /><span class="meta">${musicError ? "Non disponibile al momento." : musicPlaying ? `Accesa: ${esc(MUSIC_TRACKS[musicIndex].titolo)} di ${esc(MUSIC_TRACKS[musicIndex].autore)}.` : "Spenta. Il pulsante Musica in alto la accende da ogni schermata."}</span></span>
        <button class="btn ${musicPlaying ? "" : "ghost"}" data-action="toggle-music" aria-pressed="${musicPlaying}">${musicPlaying ? "Spegni" : "Accendi"}</button></div>
      <p class="meta">Crediti musicali: ${MUSIC_TRACKS.map((t) => `“${esc(t.titolo)}” — ${esc(t.autore)} (${t.durata})`).join(" · ")}. Da Mixkit, licenza gratuita anche commerciale.</p>
      <div class="switch-row"><span><strong>Modalità dati</strong><br /><span class="meta">${IS_DEMO_MODE ? "Demo offline: nessun dato lascia il dispositivo." : "Collegata alle API del sito, con fallback offline."}</span></span>
        <span class="chip sole">${IS_DEMO_MODE ? "Demo" : "Online"}</span></div>
      <div class="switch-row"><span><strong>Piattaforma</strong><br /><span class="meta">${esc(Capacitor.getPlatform())}</span></span>
        <span class="chip">v0.1.0</span></div>
    </div>
    <p class="footer-note">Festival Creattività – Didattica Creativa · Miramare, Rimini · 2–4 settembre 2027<br />Gratuito per ragazzi 10–14 anni e famiglie.</p>
  </section>`;
}

const TABS: { view: View; label: string; icon: string }[] = [
  { view: "home", label: "Home", icon: "⌂" },
  { view: "laboratori", label: "Laboratori", icon: "✿" },
  { view: "prenotazioni", label: "Prenotazioni", icon: "▦" },
  { view: "mappa", label: "Mappa", icon: "◎" },
  { view: "altro", label: "Altro", icon: "☰" },
];

function render(): void {
  applySettings();
  const body =
    view === "home"
      ? homeView()
      : view === "laboratori"
        ? laboratoriView()
        : view === "prenotazioni"
          ? prenotazioniView()
          : view === "mappa"
            ? mappaView()
            : altroView();
  app!.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <img src="./icons/icon-192.png" alt="Logo Festival Creattività" />
        <div class="brand">Festival Creattività<small>Didattica Creativa</small></div>
        <button class="music-toggle ${musicPlaying ? "on" : ""}" data-action="toggle-music" aria-pressed="${musicPlaying}"
          aria-label="${musicPlaying ? "Spegni la musica del festival" : "Accendi la musica del festival"}"
          title="${musicError ? "Musica non disponibile al momento" : musicPlaying ? `Musica accesa: ${esc(MUSIC_TRACKS[musicIndex].titolo)}` : "Musica spenta: tocca per accendere"}">
          <span aria-hidden="true">♪</span><span class="music-label">Musica</span><span aria-hidden="true">${musicPlaying ? "❚❚" : "▶"}</span>
        </button>
        ${IS_DEMO_MODE ? `<span class="badge-demo">DEMO</span>` : ""}
      </header>
      <main>${body}</main>
    </div>
    <nav class="tabbar" aria-label="Navigazione principale">
      ${TABS.map((t) => `<button data-action="go" data-view="${t.view}" ${view === t.view ? 'aria-current="page"' : ""}><span class="ico" aria-hidden="true">${t.icon}</span>${t.label}</button>`).join("")}
    </nav>`;
  bindEvents();
  void paintQrCodes();
}

async function paintQrCodes(): Promise<void> {
  const imgs = app!.querySelectorAll<HTMLImageElement>("img[data-qr]");
  for (const img of imgs) {
    try {
      img.src = await QRCode.toDataURL(img.dataset.qr ?? "", {
        width: 380,
        margin: 1,
        color: { dark: "#123240", light: "#ffffff" },
      });
    } catch {
      img.alt = `Codice prenotazione ${img.dataset.qr ?? ""}`;
    }
  }
}

function bindEvents(): void {
  app!.querySelectorAll<HTMLElement>("[data-action]").forEach((el) => {
    el.addEventListener("click", () => {
      const action = el.dataset.action;
      if (action === "go") {
        view = (el.dataset.view as View) ?? "home";
        selectedWorkshopId = null;
        formError = "";
        formSuccess = "";
        render();
        window.scrollTo({ top: 0 });
      } else if (action === "detail") {
        selectedWorkshopId = Number(el.dataset.id);
        participantCount = 1;
        formError = "";
        formSuccess = "";
        view = "laboratori";
        render();
        window.scrollTo({ top: 0 });
      } else if (action === "back") {
        selectedWorkshopId = null;
        render();
      } else if (action === "add-participant") {
        participantCount = Math.min(3, participantCount + 1);
        render();
      } else if (action === "remove-participant") {
        participantCount = Math.max(1, participantCount - 1);
        render();
      } else if (action === "cancel") {
        const id = el.dataset.id ?? "";
        const result = cancelLocally(workshops, bookings, id);
        workshops = result.workshops;
        bookings = result.bookings;
        persistBookingsAndSeats();
        render();
      } else if (action === "toggle-music") {
        toggleMusic();
      } else if (action === "toggle-dark") {
        settings = { ...settings, dark: !settings.dark };
        render();
      } else if (action === "toggle-anim") {
        settings = { ...settings, anim: !settings.anim };
        render();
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
  app!.querySelector<HTMLSelectElement>("#filter-day")?.addEventListener("change", (e) => {
    filters.giorno = (e.target as HTMLSelectElement).value;
    render();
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

  const form = app!.querySelector<HTMLFormElement>("#booking-form");
  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    if (selectedWorkshopId === null) return;
    const data = new FormData(form);
    const participants: Participant[] = Array.from({ length: participantCount }, (_, i) => ({
      firstName: String(data.get(`firstName-${i}`) ?? ""),
      lastName: String(data.get(`lastName-${i}`) ?? ""),
      age: Number(data.get(`age-${i}`) ?? 0),
      extraInfo: String(data.get(`extraInfo-${i}`) ?? "") || undefined,
    }));
    const result = bookLocally(workshops, bookings, selectedWorkshopId, participants);
    if ("error" in result) {
      formError = result.error;
      formSuccess = "";
      render();
      return;
    }
    workshops = result.workshops;
    bookings = result.bookings;
    persistBookingsAndSeats();
    formError = "";
    formSuccess = `Prenotazione confermata! Codice ${result.booking.code}. Lo trovi in Prenotazioni con il QR.`;
    view = "prenotazioni";
    selectedWorkshopId = null;
    render();
    window.scrollTo({ top: 0 });
  });
}

async function init(): Promise<void> {
  applySettings();
  app!.innerHTML = `<div class="shell"><p class="notice" role="status">Carico i laboratori del festival…</p></div>`;
  const result = await loadWorkshops();
  workshops = result.workshops;
  sourceWarning = result.warning ?? "";
  // Ripristina i posti occupati dalle prenotazioni demo locali.
  const seats = readJSON<Record<number, number>>(LS.seats, {});
  workshops = workshops.map((w) =>
    typeof seats[w.id] === "number"
      ? { ...w, postiDisponibili: Math.max(0, Math.min(w.postiTotali, seats[w.id])) }
      : w,
  );
  render();
}

void init();
