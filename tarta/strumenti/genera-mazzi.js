// ==========================================================================
// GENERA I MAZZI PRONTI DI CORSA ALL'INSALATA
// Uso (dalla cartella tarta):  node strumenti/genera-mazzi.js
// Scrive un file .json per mazzo in mazzi/ e js/mazzi.js con gli stessi
// mazzi, che le pagine caricano con <script> (funzionano anche aperte da file,
// dove non si possono leggere i .json). Usa il generatore di js/generatore-mazzo.js.
// ==========================================================================

const fs = require("fs"), path = require("path"), vm = require("vm");

const RADICE = path.join(__dirname, "..");

// Mazzi da generare: regola del generatore, carte totali, nome del file
const ELENCO = [
  ["classico", 110, "classico-110.json"],
  ["classico", 80, "classico-80.json"],
  ["nessuna", 110, "ko-meno-110-nessuna-regola.json"],
  ["seiOk", 110, "ko-meno-110-6-sempre-ok.json"],
  ["unoKom", 110, "ko-meno-110-1-sempre-ko-meno.json"],
  ["entrambe", 110, "ko-meno-110-6-sempre-ok-e-1-sempre-ko-meno.json"]
];

// Carica i file del browser in un contesto isolato
const contesto = vm.createContext({});
const codice = ["js/deck.js", "js/generatore-mazzo.js"]
  .map(f => fs.readFileSync(path.join(RADICE, f), "utf8")).join("\n;\n");
vm.runInContext(codice + "\n;globalThis.GeneratoreMazzo = GeneratoreMazzo;", contesto);

const cartella = path.join(RADICE, "mazzi");
fs.mkdirSync(cartella, { recursive: true });
const mazzi = ELENCO.map(([regola, totale, file]) => {
  const mazzo = contesto.GeneratoreMazzo.genera(regola, totale);
  fs.writeFileSync(path.join(cartella, file), JSON.stringify(mazzo, null, 2) + "\n");
  console.log(`mazzi/${file}: ${mazzo.variante_mazzo}`);
  return { file, mazzo };
});

fs.writeFileSync(path.join(RADICE, "js", "mazzi.js"),
  "// File generato da strumenti/genera-mazzi.js: non modificarlo a mano.\n" +
  "// Gli stessi mazzi dei file in mazzi/, per la scelta del mazzo nelle pagine.\n" +
  `const MAZZI = ${JSON.stringify(mazzi, null, 2)};\n`);
console.log("js/mazzi.js aggiornato");
