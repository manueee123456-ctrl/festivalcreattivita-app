# App Festival Creattività — Android, iOS, desktop EXE

App del **Festival Creattività – Didattica Creativa** (Miramare, Rimini,
2–4 settembre 2027), per ragazzi 10–14 anni e famiglie.
Design app-first, leggermente diverso dal sito ma riconoscibile:
stessa palette mediterranea (sole `#FFC53D`, corallo `#FF6B4A`,
mare `#0B4F6C`, turchese `#14919B`, sabbia `#F2E7D5`, crema `#FFF8E7`,
inchiostro `#123240`), niente arcobaleno, niente blu/grigio.
Icona app ufficiale: faccia astratta **FDC** (versioni monocromatiche
bianca su mare / nera su bianco e icona quadrata a colori).
Il logo orizzontale sito/manifesti non è usato come icona app.

## Architettura scelta

Una sola base condivisa **TypeScript + Vite**, senza framework UI pesanti:

- **Android e iOS**: [Capacitor](https://capacitorjs.com) 9.2
  (`android/`, `ios/`), appId/bundleId `it.festivalcreattivita.app`.
- **Desktop Windows/Linux**: Electron, stessa build web in `dist/`,
  eseguibile portatile in `release/` (vedi sotto).
- **Anteprima web/PWA**: la stessa `dist/` con manifest e icone.

Perché Capacitor e non React Native/Flutter: riusa competenze e API del
sito Next.js, un solo codice per tre piattaforme, build web verificabile
ovunque; Flutter e Android SDK non sono presenti in questa VM e iOS
richiede comunque un Mac per compilare e firmare.

## Schermate

Tab bar app-first con 5 sezioni:

- **Home**: hero festival, primi appuntamenti, luoghi.
- **Laboratori**: ricerca, filtri per giorno (2/3/4 settembre 2027) e
  categoria, dettaglio con "valigia" cosa portare.
- **Prenotazione**: da 1 a 3 partecipanti, nome, cognome, **età 10–14
  da menù**, info extra opzionali (max 500 caratteri). In demo locale
  decrementa i posti, genera codice `CR-XXXXXX` e QR, annullamento che
  libera i posti. Dati salvati solo sul dispositivo (`localStorage`).
- **Prenotazioni**: elenco con codice e QR da mostrare all'ingresso.
- **Mappa**: Scuola Di Duccio, Parco Spina Verde, Parco del Mare,
  Spiaggia di Rimini Terme, indicazioni Metromare Miramare Station,
  link OpenStreetMap.
- **Altro**: diario del festival, checklist valigia, sponsor e
  collaborazioni (16 nomi, allineati al sito), impostazioni tema
  scuro e animazioni (rispettano anche `prefers-reduced-motion`).
- **Musica**: pulsante "Musica" accendi/spegni nella topbar di ogni
  schermata (richiesta Manuel 2026-12-13), stessa playlist del sito:
  "Feeling Happy", "Let's Play Africa", "One More Dance" e la traccia
  piano unificata "Classical vibes 2" di Grigoriy Nuzhny. Gli mp3 sono
  nel bundle (`public/audio/`), quindi funziona anche offline; nessun
  autoplay, cambiando schermata la musica non si interrompe, a fine
  traccia passa alla successiva. Crediti musicali in Altro →
  Impostazioni. Nota: gli mp3 sono binari, su GitHub vanno caricati da
  web o rigenerati, il push snapshot accetta solo testo.

## Dati: demo offline e API del sito

Il sito live è bloccato (crediti Netlify esauriti, 5 variabili env
mancanti), quindi l'app nasce **offline-first**:

- `VITE_API_BASE_URL` vuoto (default, vedi `.env.example`): modalità
  demo con i 12 laboratori di esempio 2027 allineati al seed del sito,
  prenotazioni solo locali, badge "DEMO" visibile in app.
- `VITE_API_BASE_URL=https://festivalcreattivita.netlify.app` (quando
  il sito sarà live): l'app legge `GET /api/workshops` del sito e, se
  la rete non risponde, ricade sui dati demo dichiarandolo in UI.
- Le **prenotazioni reali** richiedono l'autenticazione del sito
  (OTP via email): quel flusso va collegato in una fase successiva.
  Nell'app non ci sono credenziali né segreti.

## Comandi

```bash
npm install
npm run dev          # anteprima web in sviluppo
npm test             # test logica prenotazioni/filtri (node:test)
npm run typecheck    # tsc --noEmit
npm run build        # build produzione in dist/
npm run icons        # rigenera icone/splash dal marchio FDC
npm run cap:sync     # build + copia in android/ e ios/
```

## Android

Progetto nativo in `android/` (Capacitor, minSdk 26, target/compile
Sdk 37, permesso solo `INTERNET`, icone mipmap + adaptive icon FDC,
splash crema con marchio).

In questa VM **non ci sono Java né Android SDK**, quindi l'APK non è
stato compilato qui. Per compilarlo:

1. Installare Android Studio (include JDK e SDK) su un computer.
2. `npm install && npm run cap:sync`
3. `npm run android:open` e da Android Studio: Run su emulatore o
   telefono, oppure Build > Generate Signed App Bundle per il Play Store.
4. Firma Play Store: serve un keystore personale di Manuel, da custodire
   fuori dal repository. Senza firma si ottiene solo l'APK debug.

## iOS

Progetto nativo in `ios/` (Xcode, deployment target iOS 16,
bundleId `it.festivalcreattivita.app`, AppIcon 1024 senza trasparenza,
splash crema con marchio).

**Limite onesto**: su Linux non esiste Xcode. L'IPA firmato e la
pubblicazione App Store richiedono obbligatoriamente un **Mac con
Xcode** e un account **Apple Developer** a pagamento. Qui il progetto
è pronto e sincronizzato; sul Mac: `npm install && npm run cap:sync`,
poi `npm run ios:open`, selezionare il team di firma e Archive.

## Desktop EXE (Windows) e Linux

```bash
npm run desktop:dev        # avvia l'app desktop in locale
npm run desktop:pack:win   # release/Festival Creattivita-win32-x64.zip
npm run desktop:pack:linux # release/Festival Creattivita-linux-x64.zip
```

Il pacchetto Windows contiene `Festival Creattivita.exe` portatile
(Electron ufficiale scaricato da GitHub, app in `resources/app`),
senza bisogno di Wine. **Non è firmato**: Windows SmartScreen può
chiedere conferma al primo avvio. Firma Authenticode e installer
NSIS richiedono un certificato personale (e per NSIS, Wine o una
macchina Windows). L'icona FDC `icon.ico` è inclusa nel pacchetto;
l'icona incorporata nell'.exe resta quella Electron finché non si
usa uno strumento di resource editing/firma su Windows.

## Icone

`npm run icons` rigenera da `resources/icon-source-1024.png`
(marchio FDC app): icone web/PWA 64–1024 e maskable, `resources/icon.ico`
multi-misura, mipmap Android mdpi–xxxhdpi + adaptive foreground,
AppIcon iOS 1024, splash Android/iOS crema con marchio.
Le versioni monocromatiche ufficiali sono in `resources/icon-mono-*.png`.

## Verifiche eseguite in questa VM (13 dicembre 2026)

Toolchain presente: Node 24.22.1, npm 10.9.4, Python 3.12.
Assenti: Java, Android SDK/Gradle, Flutter, Rust/Tauri, Wine, Xcode.

- `npm install`: OK dopo aver rimosso `@electron/packager`
  (errore `EPERM chown` nel suo pacchetto di firma Windows in questa
  VM; sostituito dallo script `scripts/pack-desktop.py`).
- `npm run typecheck`: OK, nessun errore.
- `npm test`: **8/8 test passati** (età 10–14, max 3 partecipanti,
  decremento posti, niente overbooking, niente laboratori passati,
  annullamento che libera i posti, filtri, date 2027).
- `npm run build`: OK, `dist/index.html` 0,86 kB, JS 55,24 kB
  (gzip 19,96 kB), CSS 7,60 kB.
- Anteprima `dist/` servita in locale: index, JS e icona HTTP 200.
- `npx cap add android` e `npx cap add ios`: OK; `npx cap sync`: OK;
  `npx cap doctor`: dipendenze Capacitor 9.2.0 allineate, segnala
  solo "Xcode is not installed" (atteso su Linux).
- Icone e splash generati per web, Android, iOS e Windows.
- `npm run desktop:pack:win`: OK,
  `release/Festival Creattivita-win32-x64.zip` (153 MB, 91 file),
  eseguibile verificato come `PE32+ executable (GUI) x86-64, for
  MS Windows`, app presente in `resources/app`. Non eseguito su
  Windows vero e non firmato.
- Smoke test desktop Linux con display virtuale (Xvfb): l'app
  Electron si apre e resta in esecuzione fino al timeout di prova
  (solo avvisi D-Bus dell'ambiente senza sessione grafica).

## Errori trovati e corretti durante la preparazione

1. `npm install` falliva con `EPERM: operation not permitted, chown`
   nel pacchetto `@electron/windows-sign` (dipendenza di
   `@electron/packager`): rimosso il packager, pacchetto desktop
   prodotto con script proprio trasparente.
2. `node --test tests/` trattava la cartella come modulo: comando
   corretto in `node --test "tests/*.test.ts"`.
3. Messaggio di conferma prenotazione non visibile dopo il passaggio
   alla scheda Prenotazioni: ora mostrato sopra l'elenco.
4. Icone adaptive Android: rimossi i vettori default Capacitor non
   referenziati, foreground FDC e sfondo crema collegati in
   `mipmap-anydpi-v26/ic_launcher*.xml`.

## Cosa manca / prossimi passi

1. **Sito live**: sbloccare Netlify (crediti, 5 env, mp3 e binari
   logo via GitHub web, migration `0003`), poi impostare
   `VITE_API_BASE_URL` e collegare login OTP + prenotazioni reali.
2. **Android**: compilare APK/AAB con Android Studio, keystore e
   account Google Play di Manuel.
3. **iOS**: Mac con Xcode + Apple Developer per firma e App Store.
4. **Desktop**: firma Authenticode per evitare SmartScreen;
   eventuale installer NSIS.
5. Prove su dispositivi veri (telefono Android/iPhone, Windows):
   qui la verifica è build, test automatici e anteprima web locale.
6. Nessun push GitHub e nessuna pubblicazione store sono stati fatti.
