# App Festival Creattività — Android, iOS, Windows, Linux, macOS

App del **Festival Creattività – Didattica Creativa** (Miramare, Rimini,
2–4 settembre 2027), per ragazzi 10–14 anni e famiglie.
**Identica al sito aggiornato il 19 dicembre 2026 sera** (direzione Manuel:
niente più app "leggermente diversa"): stesso manifesto sul lungomare,
stessi colori "di prima" **70/20/10** (70% chiari crema/sabbia/cielo
chiaro/bianco, 20% mare/inchiostro soprattutto testo, 10% accenti saturi
in tessere/chip/CTA; fondo scuro pieno solo Cinema-notte e footer),
mosaico FDC con tessera corallo ruotata, percorso scuola → parco → mare,
tipografia poster Anton + Archivo (self-hosted, licenza OFL in
`public/fonts/`), niente arcobaleno, niente emoji-icone, niente foto AI.
Icona app ufficiale: faccia astratta **FDC** (mono bianca su mare / nera
su bianco e icona quadrata a colori); logo orizzontale FDC in header/hero
come nel sito.

## Architettura

Una sola base condivisa **TypeScript + Vite**, senza framework UI pesanti:

- **Android e iOS**: Capacitor 9.2 (`android/`, `ios/`),
  appId/bundleId `it.festivalcreattivita.app`, versione 0.2.0.
- **Desktop Windows/Linux/macOS**: Electron, stessa build web in `dist/`,
  pacchetti portatili in `release/` (zip).
- **Anteprima web/PWA**: la stessa `dist/` con manifest e icone.
- Navigazione con hash (`#/laboratori`, `#/privacy`, …): schermata
  sconosciuta = **404 curata** identica al sito (tessera corallo, link
  home/laboratori/mappa/prenota).

## Schermate (parità sito, mobile = desktop)

Nessuna scritta nascosta su mobile: etichetta "Musica" sempre visibile,
menu mobile con gli stessi link della nav desktop, footer completo con
gli stessi link e target ≥44px su entrambe le larghezze.

- **Home**: hero poster "Imparare facendo. Creare insieme.", mosaico FDC,
  banda dati sabbia (quando/dove/gratuito/per chi), manifesto chiaro,
  statistiche, aree (card bianche, bordo colore, chip icona), programma
  indice-orario con tasto Prenota per laboratorio, momenti speciali
  (Cinema notte scura / Flash Mob sabbia-sole), percorso scuola→mare su
  cielo chiaro, bacheca annunci, musica, diario/valigia/backstage,
  sponsor con **14 loghi veri** (data URI in `src/sponsor-logos-data.ts`,
  come nel sito) + 2 patrocini senza logo, nomi sempre visibili,
  organizzatori, footer mare pieno con Privacy/Cookie/Preferenze.
- **Laboratori**: indice-orario per capitoli-giorno (2/3/4 settembre
  2027), filtri ricerca/giorno a tessere/area. **Niente sezione
  prenotazione separata**: ogni laboratorio ha il suo tasto **Prenota**
  che apre il **popup** con caratteristiche (giorno, orario, luogo, area,
  posti rimasti), descrizione e campi partecipante: nome, cognome,
  **età 10–14 da menù**, info in più opzionali (max 500, avviso dati
  salute), **max 3 partecipanti**, posti che calano, codice `CR-XXXXXX`
  e QR. Posti esauriti: stesso popup in modalità **lista d'attesa**.
- **Popup Login/Registrazione**: account del **genitore/responsabile**
  (dichiarazione obbligatoria, consenso privacy), registrazione con
  **OTP email 6 cifre**, login, password dimenticata e reset con codice,
  reinvio codice. Dal tasto Prenota senza login: popup guida che non
  perde il laboratorio; **dopo login/registrazione il popup Prenota si
  riapre da solo** sullo stesso laboratorio.
- **Prenotazioni**: elenco con codice e QR, annullamento che libera i
  posti (mai sopra la capienza), lista d'attesa separata.
- **Mappa**: percorso Metromare → scuola (~7 min) → parco (~7) → Parco
  del Mare (~15) → Rimini Terme (~17), luoghi con indicazioni testuali
  sempre visibili; link OpenStreetMap solo con consenso "Funzionalità".
- **Altro**: diario (export .txt), valigia per categoria, annunci,
  sponsor, backstage, FAQ, impostazioni tema scuro/animazioni/musica,
  account, Privacy/Cookie/Preferenze.
- **Privacy + Cookie**: schermate collegate tra loro, da footer, banner
  e registrazione; chiudibili tornando indietro; leggibili su mobile.
  I dati legali mancanti sono placeholder onesti `[Da completare: …]`
  (titolare, email privacy, DPO/ruoli, regioni/DPA Netlify-Turso-Brevo,
  conservazione, accessi allergie, foto/video): **non inventarli**.
- **Banner cookie Garante 10/06/2021**: X in alto a destra = rifiuto,
  **Accetta/Rifiuta/Personalizza pari livello e peso grafico** (anche
  mobile), scelta granulare tutta spenta di default (tecnici sempre
  attivi dichiarati, funzionalità mappa opt-in), scelta ricordata
  **6 mesi** (`creattivita_consenso_v1`, stessa chiave del sito),
  "Preferenze cookie" nel footer di ogni schermata, niente scroll-consent,
  niente cookie wall, niente analytics/profilazione, nessuna terza parte
  prima del consenso (font e musica self-hosted/nel bundle).
- **Bottoni animati quasi tutti**: transizione 140ms, pressione
  `scale(0.97)`, hover solo con puntatore fine, ombre offset da poster;
  reveal scroll transform/opacity, contenuto visibile senza JS,
  `prefers-reduced-motion` e interruttore animazioni rispettati.
- **Musica**: pulsante Musica on/off in header su ogni schermata, label
  sempre visibile, **nessun autoplay**, continua cambiando schermata.
  Traccia piano unificata per prima: **"Classical vibes 2" di Grigoriy
  Nuzhny**, poi Feeling Happy / Let's Play Africa / One More Dance
  (Mixkit). Mp3 nel bundle (`public/audio/`), funziona offline.

## Dati: demo offline dichiarata e API del sito

Il sito live è bloccato (crediti Netlify esauriti, variabili env
mancanti, deploy saltato, sito pubblico 404), quindi l'app è
**offline-first con demo dichiarata in UI** (badge DEMO, avvisi nei popup):

- `VITE_API_BASE_URL` vuoto (default, vedi `.env.example`): laboratori
  di esempio 2027 allineati al seed del sito; account genitore demo solo
  sul dispositivo (password solo come hash locale non crittografico,
  mai in chiaro; **nessuna email inviata**: il codice OTP demo è mostrato
  in app); prenotazioni/posti/lista d'attesa solo locali.
- `VITE_API_BASE_URL=https://festivalcreattivita.netlify.app` (quando il
  sito sarà live): stesse API del sito — `GET /api/workshops`,
  `POST /api/auth/login|register-request|register-verify|forgot-password|
  reset-password|logout`, `GET /api/auth/me`, `POST /api/bookings`,
  `POST /api/waitlist` — con cookie di sessione. Se la rete non risponde,
  fallback demo dichiarato; login/prenotazioni reali non vengono mai finti.
- Nell'app non ci sono credenziali né segreti.

## Comandi

```bash
npm install
npm run dev              # anteprima web in sviluppo
npm test                 # test logica (node:test): 12 test
npm run typecheck        # tsc --noEmit
npm run build            # build produzione in dist/
npm run icons            # rigenera icone/splash dal marchio FDC
npm run cap:sync         # build + copia in android/ e ios/
npm run desktop:dev      # app desktop in locale
npm run desktop:pack:win   # release/Festival Creattivita-win32-x64.zip
npm run desktop:pack:linux # release/Festival Creattivita-linux-x64.zip
npm run desktop:pack:mac   # release/Festival Creattivita-darwin-x64.zip (.app)
npm run desktop:pack:all   # tutti e tre
```

## Piattaforme: stato reale e limiti onesti

Verifiche in questa VM Linux (19 dicembre 2026 sera): Node 24.22.1,
npm 10.9.4, Python 3.12, Xvfb presente; **assenti Java, Android SDK,
Xcode, Wine**.

- **Android** (`android/`, Capacitor, minSdk 26, target/compileSdk 37,
  permesso solo `INTERNET`, icone/splash FDC): `cap sync` OK, `cap doctor`
  "Android looking great". **APK/AAB non compilati qui** (niente Java/SDK):
  servono Android Studio sul computer di Manuel, poi
  `npm install && npm run cap:sync && npm run android:open`;
  firma Play Store con keystore personale fuori dal repo + account
  Google Play. Senza firma solo APK debug.
- **iOS** (`ios/`, Xcode, deployment target iOS 16, AppIcon 1024 senza
  trasparenza, splash crema): `cap sync` OK, `cap doctor` segnala solo
  "Xcode is not installed" (atteso su Linux). **IPA firmato e App Store
  richiedono Mac con Xcode + account Apple Developer a pagamento**:
  sul Mac `npm install && npm run cap:sync && npm run ios:open`,
  team di firma, Archive.
- **Windows**: zip portatile con `Festival Creattivita.exe` (Electron
  ufficiale, verificato `PE32+ GUI x86-64`), **non firmato**:
  SmartScreen può chiedere conferma. Firma Authenticode = certificato
  personale; installer NSIS richiede Wine o macchina Windows.
  Icona FDC `icon.ico` inclusa; icona incorporata nell'.exe resta
  Electron finché non si usa resource editing/firma su Windows.
- **Linux**: zip con eseguibile ELF x86-64; smoke test Electron con
  display virtuale Xvfb OK (app aperta fino a timeout, solo avvisi D-Bus).
- **macOS**: zip con `Festival Creattivita.app` (Electron darwin x64,
  verificato Mach-O, app in `Contents/Resources/app`), **non firmata e
  non notarizzata**: Gatekeeper può bloccarla (tasto destro → Apri per
  prova locale). Firma/notarizzazione/distribuzione richiedono Mac +
  Apple Developer ID. Build Intel x64 (su Apple Silicon gira via Rosetta).
- **Web/PWA**: `dist/` servita in locale, index/JS/font HTTP 200.
  Bundle JS ~534 kB (gzip ~349 kB): contiene i 14 loghi sponsor e il
  logo FDC come data URI per funzionare offline e sopravvivere al push
  GitHub solo-testo.

## Verifiche eseguite (19 dicembre 2026 sera)

- `npm run typecheck`: OK, nessun errore.
- `npm test`: **12/12** (età 10–14, max 3, decremento posti, niente
  overbooking/passati, annullamento con tetto capienza, filtri, date
  2027, lista d'attesa solo a pieno, consenso 6 mesi/scadenza,
  password/email/OTP/hash demo, sponsor 14 loghi + 2 senza).
- `npm run build`: OK (`dist/index.html` 2,09 kB, JS 533,80 kB,
  CSS 28,36 kB). Avvisi Vite attesi: font in `public/fonts/` risolti a
  runtime, chunk >500 kB per i loghi data URI.
- Smoke web locale: contenuti chiave presenti nel bundle (hero, popup
  Prenota, banner cookie, privacy, 404, Classical vibes 2, percorso).
- `npx cap sync`: OK Android + iOS; `npx cap doctor`: dipendenze
  Capacitor 9.2.0 allineate, solo Xcode assente.
- Pacchetti desktop Win/Linux/macOS prodotti e verificati come sopra;
  smoke Electron Linux Xvfb OK. Nessuna prova su dispositivi veri
  (telefono Android/iPhone, Windows, Mac): da fare con Manuel.

## GitHub

Repo pubblico `manueee123456-ctrl/festivalcreattivita-app`, branch
`main`, `app/android`, `app/ios`, `app/desktop` dalla stessa base
condivisa. Push snapshot **solo testo UTF-8**: esclusi binari
(mp3, png, webp, woff2, jar, zip, dist/, release/, node_modules/),
segreti e sync record (fuori dai sorgenti). Da caricare via GitHub web
o rigenerare con `npm run icons` / `npm run cap:sync` / download font:
icone/splash, `gradle-wrapper.jar`, mp3, font Anton/Archivo.
Senza i font l'app usa il fallback tipografico di sistema e resta
leggibile; senza mp3 la musica segnala "non disponibile".

## Cosa manca / prossimi passi

1. **Sito live**: sbloccare Netlify (crediti, variabili env, mp3/binari
   via GitHub web), poi impostare `VITE_API_BASE_URL` e provare
   login OTP + prenotazioni reali end-to-end.
2. **Dati legali reali** per privacy/cookie (placeholder in app/sito).
3. **Android**: APK/AAB con Android Studio + keystore + Play Console.
4. **iOS/macOS**: Mac + Xcode + Apple Developer per firma,
   notarizzazione e store.
5. **Windows**: firma Authenticode per evitare SmartScreen.
6. Prove su dispositivi veri e screenshot mobile/desktop da confrontare
   col sito prima di dire "identiche" a Manuel.
