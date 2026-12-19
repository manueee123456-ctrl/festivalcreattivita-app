export interface Workshop {
  id: number;
  titolo: string;
  descrizione: string;
  categoria: string;
  luogo: string;
  dataOra: string; // ISO con fuso Europe/Rome
  postiTotali: number;
  postiDisponibili: number;
}

export interface Place {
  nome: string;
  indirizzo: string;
  descrizione: string;
  lat: number;
  lon: number;
  daStazione: string;
}

/** Laboratori di esempio 2–4 settembre 2027, allineati al seed del sito. */
export const DEMO_WORKSHOPS: Workshop[] = [
  { id: 1, titolo: "Mosaico: la mia tessera di Miramare", descrizione: "Creiamo insieme un mosaico collettivo con tessere colorate: ogni partecipante realizza la propria tessera e la unisce a quelle degli altri. Un'opera da zero, come gli antichi artigiani.", categoria: "Arte e Artigianato", luogo: "Parco Spina Verde", dataOra: "2027-09-02T10:00:00+02:00", postiTotali: 20, postiDisponibili: 20 },
  { id: 2, titolo: "Antichi mestieri: il vasaio", descrizione: "Mani in argilla con un artigiano locale: tornio, forme e decorazioni. Ogni ragazzo porta a casa il proprio manufatto.", categoria: "Arte e Artigianato", luogo: "Scuola Agostino Di Duccio (Viale Parigi)", dataOra: "2027-09-02T15:00:00+02:00", postiTotali: 16, postiDisponibili: 16 },
  { id: 3, titolo: "Esploratori del verde: il Parco Spina Verde", descrizione: "Esplorazione guidata del parco: piante, insetti e tracce degli animali. Impariamo a leggere il territorio osservandolo da vicino.", categoria: "Natura e Ambiente", luogo: "Parco Spina Verde", dataOra: "2027-09-02T10:30:00+02:00", postiTotali: 25, postiDisponibili: 25 },
  { id: 4, titolo: "Orto in cassetta: seminiamo insieme", descrizione: "Ecologia pratica: seminiamo ortaggi e aromatiche in una cassetta di legno da portare a casa e curare.", categoria: "Natura e Ambiente", luogo: "Parco Spina Verde", dataOra: "2027-09-03T10:00:00+02:00", postiTotali: 20, postiDisponibili: 20 },
  { id: 5, titolo: "Mani in pasta: piadina e cappelletti", descrizione: "Laboratorio di cucina romagnola: impastiamo, tiriamo la sfoglia e prepariamo piadina e cappelletti. E alla fine si assaggia.", categoria: "Cucina", luogo: "Scuola Agostino Di Duccio (Viale Parigi)", dataOra: "2027-09-03T11:00:00+02:00", postiTotali: 18, postiDisponibili: 18 },
  { id: 6, titolo: "Dolci di fine estate: biscotti decorati", descrizione: "Biscotti da decorare con glassa e fantasia: dosi, tempi e un po' di pazienza in cucina.", categoria: "Cucina", luogo: "Scuola Agostino Di Duccio (Viale Parigi)", dataOra: "2027-09-04T10:00:00+02:00", postiTotali: 18, postiDisponibili: 18 },
  { id: 7, titolo: "Teatro in piazza: raccontiamoci", descrizione: "Giochi teatrali, improvvisazione e narrazione di gruppo: ognuno porta una storia e insieme ne facciamo uno spettacolo.", categoria: "Teatro e Narrazione", luogo: "Parco Spina Verde", dataOra: "2027-09-03T16:00:00+02:00", postiTotali: 30, postiDisponibili: 30 },
  { id: 8, titolo: "Storie di mare: laboratorio di narrazione", descrizione: "Il mare di Miramare diventa racconto: scriviamo e mettiamo in scena brevi storie nate dalle voci del quartiere.", categoria: "Teatro e Narrazione", luogo: "Parco del Mare (Lungomare)", dataOra: "2027-09-04T16:00:00+02:00", postiTotali: 25, postiDisponibili: 25 },
  { id: 9, titolo: "Giochi di una volta in parco", descrizione: "Corsa nei sacchi, tiro alla fune, giochi di squadra: riscopriamo i giochi all'aperto di una volta, tutti insieme.", categoria: "Sport e Movimento", luogo: "Parco Spina Verde", dataOra: "2027-09-02T17:00:00+02:00", postiTotali: 40, postiDisponibili: 40 },
  { id: 10, titolo: "Orienteering a Miramare", descrizione: "Una caccia al tesoro con mappa e bussola tra parco e lungomare: orientamento, squadra e gambe in movimento.", categoria: "Sport e Movimento", luogo: "Parco Spina Verde", dataOra: "2027-09-04T10:30:00+02:00", postiTotali: 30, postiDisponibili: 30 },
  { id: 11, titolo: "Cinema sotto le stelle: «Solo cose belle»", descrizione: "Proiezione serale all'aperto. Porta una coperta e siediti sull'erba: il cinema è gratis per tutti.", categoria: "Evento speciale", luogo: "Parco del Mare (Lungomare)", dataOra: "2027-09-03T21:00:00+02:00", postiTotali: 200, postiDisponibili: 200 },
  { id: 12, titolo: "Flash Mob per la pace", descrizione: "Camminata collettiva aperta a tutto il quartiere, dal Parco Spina Verde fino al Parco del Mare, con musica e cartelli.", categoria: "Evento speciale", luogo: "Parco Spina Verde", dataOra: "2027-09-04T18:00:00+02:00", postiTotali: 300, postiDisponibili: 300 },
];

export const PLACES: Place[] = [
  { nome: "Scuola Agostino Di Duccio", indirizzo: "Viale Parigi 9, 47924 Rimini (Miramare)", descrizione: "Base del festival e accoglienza.", lat: 44.02867, lon: 12.61374, daStazione: "Circa 7 minuti a piedi da Miramare Station (Metromare)." },
  { nome: "Parco Spina Verde", indirizzo: "Viale Losanna, Miramare, Rimini", descrizione: "Laboratori pratici all'aperto e Casina CiViVo.", lat: 44.0326, lon: 12.614, daStazione: "Circa 8 minuti a piedi da Miramare Station (Metromare)." },
  { nome: "Parco del Mare", indirizzo: "Lungomare Guido Spadazzi, 47924 Rimini (Miramare)", descrizione: "Eventi serali e chiusura del festival.", lat: 44.02852, lon: 12.62602, daStazione: "Circa 14 minuti a piedi da Miramare Station (Metromare)." },
  { nome: "Spiaggia di Rimini Terme", indirizzo: "Viale Principe di Piemonte 56, 47924 Rimini (Miramare)", descrizione: "Cinema sotto le stelle sulla spiaggia.", lat: 44.02717, lon: 12.62797, daStazione: "Circa 17 minuti a piedi da Miramare Station (Metromare)." },
];

export interface Sponsor { nome: string; tipo: "patrocinio" | "sponsor"; descrizione: string; logo?: string; }
/** 14 loghi veri (data URI in sponsor-logos-data.ts, come nel sito) + 2 patrocini senza logo. */
export const SPONSORS: Sponsor[] = [
  { nome: "Comune di Rimini", tipo: "patrocinio", descrizione: "Patrocinio del Comune di Rimini per il festival diffuso a Miramare.", logo: "/sponsor-logos/comune-rimini.webp" },
  { nome: "Confartigianato Imprese Rimini", tipo: "patrocinio", descrizione: "Patrocinio per i laboratori artigianali: gli artigiani del territorio insegnano ai ragazzi i mestieri e il saper fare.", logo: "/sponsor-logos/confartigianato-rimini.webp" },
  { nome: "Istituto Comprensivo", tipo: "patrocinio", descrizione: "Patrocinio dell'Istituto Comprensivo di Miramare." },
  { nome: "Scuola Agostino Di Duccio", tipo: "patrocinio", descrizione: "Scuola Secondaria di 1° grado: sede operativa e accoglienza del festival." },
  { nome: "Forum deliberativi di quartiere", tipo: "sponsor", descrizione: "I forum deliberativi di quartiere: i cittadini che partecipano e sostengono il festival.", logo: "/sponsor-logos/forum-quartiere.webp" },
  { nome: "CiViVo", tipo: "sponsor", descrizione: "CiViVo: i volontari civici che organizzano il festival insieme alla scuola.", logo: "/sponsor-logos/civivo.webp" },
  { nome: "La Rete della Salute · Rimini", tipo: "sponsor", descrizione: "La Rete della Salute di Rimini: realtà del territorio a sostegno delle famiglie e del benessere.", logo: "/sponsor-logos/rete-della-salute.webp" },
  { nome: "Movimento Centrale Danza & Teatro", tipo: "sponsor", descrizione: "Movimento Centrale Danza & Teatro: guida il Flash Mob per la Pace e i laboratori di teatro e movimento.", logo: "/sponsor-logos/movimento-centrale-danza-teatro.webp" },
  { nome: "Rimini Rugby", tipo: "sponsor", descrizione: "Rimini Rugby: lo sport e il gioco di squadra tra i laboratori del festival.", logo: "/sponsor-logos/rimini-rugby.webp" },
  { nome: "LSDF – Libera Società Del Frisbee", tipo: "sponsor", descrizione: "LSDF – Libera Società Del Frisbee: il frisbee e i giochi all'aria aperta nel parco.", logo: "/sponsor-logos/lsdf-frisbee.webp" },
  { nome: "Anthea", tipo: "sponsor", descrizione: "Anthea: realtà del territorio che sostiene il festival e le attività per i ragazzi.", logo: "/sponsor-logos/anthea.webp" },
  { nome: "Puro Grano – Cucina Romagnola", tipo: "sponsor", descrizione: "Puro Grano – Cucina Romagnola: la cucina romagnola e i sapori del territorio.", logo: "/sponsor-logos/puro-grano.webp" },
  { nome: "Lady Camelot", tipo: "sponsor", descrizione: "Lady Camelot: realtà locale che sostiene il festival.", logo: "/sponsor-logos/lady-camelot.webp" },
  { nome: "Bar Pino", tipo: "sponsor", descrizione: "Bar Pino: realtà locale che sostiene il festival.", logo: "/sponsor-logos/bar-pino.webp" },
  { nome: "Merceria Adriana", tipo: "sponsor", descrizione: "Merceria Adriana: realtà locale che sostiene il festival.", logo: "/sponsor-logos/merceria-adriana.webp" },
  { nome: "Associazione L'Incontro", tipo: "sponsor", descrizione: "Associazione L'Incontro: associazione del territorio che sostiene il festival e le famiglie.", logo: "/sponsor-logos/associazione-incontro.webp" },
];

export const AREE = [
  { titolo: "Arte e Artigianato", testo: "Mosaico, antichi mestieri, creazione da zero con artigiani locali: si esce con qualcosa fatto da te.", colore: "danger" },
  { titolo: "Natura e Ambiente", testo: "Ecologia, esplorazione del territorio e attività nel verde del Parco Spina Verde.", colore: "foglia" },
  { titolo: "Cucina", testo: "Laboratori “mani in pasta”: si impasta, si assaggia, si impara.", colore: "sole" },
  { titolo: "Teatro e Narrazione", testo: "Espressione creativa, improvvisazione e lavoro di gruppo.", colore: "mare" },
  { titolo: "Sport e Movimento", testo: "Giochi all'aperto, orienteering e attività motorie in parco.", colore: "turchese" },
] as const;

export const ORGANIZZATORI = [
  { nome: "Ci.Vi.Vo. Creattività", ruolo: "Volontari civici", colore: "danger" },
  { nome: "Scuola Agostino Di Duccio", ruolo: "Scuola secondaria di 1° grado", colore: "mare" },
  { nome: "Istituto Comprensivo", ruolo: "Rete delle scuole del quartiere", colore: "turchese" },
  { nome: "Comune di Rimini", ruolo: "Comune", colore: "foglia" },
  { nome: "Artigiani locali", ruolo: "Artigiani e realtà locali", colore: "sole" },
] as const;

/** Percorso scuola → parco → mare, tempi a piedi da Metromare Miramare (come nel sito). */
export const PERCORSO = [
  { nome: "Metromare Miramare", tempo: "Partenza", nota: "Fermata del Metromare Rimini–Riccione: scendi qui e il festival è a piedi.", colore: "mare" },
  { nome: "Scuola Agostino Di Duccio", tempo: "~7 min a piedi", nota: "Viale Parigi. Base operativa e accoglienza: qui si ribalta la scuola.", colore: "corallo" },
  { nome: "Parco Spina Verde", tempo: "~7 min a piedi", nota: "Il cuore dei laboratori pratici all'aperto, tra gli alberi del quartiere.", colore: "foglia" },
  { nome: "Parco del Mare", tempo: "~15 min a piedi", nota: "Lungomare Guido Spadazzi. Eventi conclusivi e appuntamenti serali, fronte mare.", colore: "turchese" },
  { nome: "Rimini Terme", tempo: "~17 min a piedi", nota: "In fondo al lungomare di Miramare: il percorso finisce dove comincia la spiaggia.", colore: "sole" },
] as const;

export const ANNUNCI = [
  { badge: "Info", titolo: "Benvenuti a Creattività 2027!", testo: "Dal 2 al 4 settembre 2027 Miramare si riempie di laboratori gratuiti per ragazze e ragazzi dai 10 ai 14 anni e per tutta la famiglia. Sfoglia i laboratori, prenota il tuo posto e preparati a sporcarti le mani: imparare facendo, creare insieme." },
] as const;

export const FAQ = [
  { domanda: "Il festival è gratuito?", risposta: "Sì: laboratori ed eventi sono gratuiti. I posti sono limitati, quindi prenota i laboratori che ti piacciono." },
  { domanda: "Per chi è Creattività?", risposta: "Per ragazze e ragazzi dai 10 ai 14 anni e per tutta la famiglia, a Miramare (Rimini), dal 2 al 4 settembre 2027." },
  { domanda: "Chi crea l'account per prenotare?", risposta: "Un genitore o chi ha la responsabilità genitoriale (o un maggiorenne autorizzato): in Italia l'età per il consenso digitale autonomo è 14 anni. L'account è del genitore, che prenota per i ragazzi." },
  { domanda: "Quanti partecipanti posso prenotare?", risposta: "Fino a 3 partecipanti alla volta per laboratorio, con nome, cognome ed età da menù (solo 10–14 anni). Le info in più sono facoltative." },
  { domanda: "Cosa succede se un laboratorio è esaurito?", risposta: "Puoi iscriverti alla lista d'attesa dal tasto Prenota di quel laboratorio: se si libera un posto, gli organizzatori ti avvisano." },
  { domanda: "Come arrivo al festival?", risposta: "Con il Metromare scendi a Miramare Station: scuola e parco sono a circa 7 minuti a piedi, il Parco del Mare a circa 15, Rimini Terme a circa 17." },
] as const;

export const CATEGORIES = [
  "Tutte",
  "Arte e Artigianato",
  "Natura e Ambiente",
  "Cucina",
  "Teatro e Narrazione",
  "Sport e Movimento",
  "Evento speciale",
] as const;

export const FESTIVAL_DAYS = [
  { value: "", label: "Tutti i giorni" },
  { value: "2027-09-02", label: "Giovedì 2 settembre" },
  { value: "2027-09-03", label: "Venerdì 3 settembre" },
  { value: "2027-09-04", label: "Sabato 4 settembre" },
] as const;

export const VALIGIA_ITEMS: Record<string, string[]> = {
  "Arte e Artigianato": ["Maglietta che si può sporcare", "Grembiule o camicia vecchia", "Borraccia"],
  "Natura e Ambiente": ["Cappellino", "Scarpe chiuse comode", "Borraccia", "Crema solare"],
  Cucina: ["Grembiule", "Capelli legati", "Contenitore per portare a casa"],
  "Teatro e Narrazione": ["Vestiti comodi", "Borraccia", "Una storia da raccontare"],
  "Sport e Movimento": ["Scarpe da ginnastica", "Borraccia", "Cambio maglietta"],
  "Evento speciale": ["Coperta per sedersi", "Felpa per la sera", "Torcia piccola"],
};
