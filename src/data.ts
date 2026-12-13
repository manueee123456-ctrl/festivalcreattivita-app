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
  { id: 1, titolo: "Mosaico: la mia tessera di Miramare", descrizione: "Creiamo insieme un mosaico collettivo con tessere colorate: ogni partecipante realizza la propria tessera e la unisce a quelle degli altri.", categoria: "Arte e Artigianato", luogo: "Parco Spina Verde", dataOra: "2027-09-02T10:00:00+02:00", postiTotali: 20, postiDisponibili: 20 },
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

export const SPONSORS: string[] = [
  "Comune di Rimini",
  "Confartigianato Imprese Rimini",
  "Forum deliberativi di quartiere",
  "CiViVo",
  "La Rete della Salute · Rimini",
  "Movimento Centrale Danza & Teatro",
  "Rimini Rugby",
  "LSDF – Libera Società Del Frisbee",
  "Anthea",
  "Puro Grano – Cucina Romagnola",
  "Lady Camelot",
  "Bar Pino",
  "Merceria Adriana",
  "Associazione L'Incontro",
  "Istituto Comprensivo",
  "Scuola Agostino Di Duccio",
];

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
