// Orchestratore: legge i controlli, crea Game/Simulator e collega UI e motore
class App {
  constructor() {
    const $ = id => document.getElementById(id);
    this.in = Object.fromEntries(["numPlayers", "pathCardsCount", "gameMode", "maxFatigue", "aiStrategy", "turnOrder", "tieBreak", "simCount", "jsonUpload", "genRule", "genTotal"].map(id => [id, $(id)]));
    this.in.genRule.innerHTML = Object.entries(REGOLE_GENERATORE).map(([id, r]) => `<option value="${id}">${r.label}</option>`).join("");
    this.deckConfig = structuredClone(MAZZO_DEFAULT); // js/mazzo-default.js
    this.selectedUid = null; this.game = null;
    this.ui = new UI({ onSelect: uid => this.select(uid), onTarget: i => this.place(i) });
    this.bind();
    this.syncFatigue(); this.syncPathOptions(false); this.newGame(); this.ui.renderDeckInfo(this.deckConfig);
  }
  // La soglia di fatica fa parte del mazzo (soglia_fatica_stop nel JSON): il menu parte da lì
  syncFatigue() {
    const soglia = String(this.deckConfig.soglia_fatica_stop || 2), sel = this.in.maxFatigue;
    if (![...sel.options].some(o => o.value === soglia)) sel.insertAdjacentHTML("beforeend", `<option value="${soglia}">${soglia} segnalini</option>`);
    sel.value = soglia;
    this.deckConfig.soglia_fatica_stop = parseInt(soglia, 10);
  }
  bind() {
    const $ = id => document.getElementById(id);
    this.in.numPlayers.addEventListener("change", () => { this.syncPathOptions(false); this.newGame(); });
    // Cambiare la soglia la scrive anche nel mazzo in uso, così finisce nel JSON scaricato
    this.in.maxFatigue.addEventListener("change", () => {
      this.deckConfig.soglia_fatica_stop = parseInt(this.in.maxFatigue.value, 10);
      this.newGame(); this.ui.renderDeckInfo(this.deckConfig);
    });
    ["pathCardsCount", "gameMode", "turnOrder", "tieBreak"].forEach(id => this.in[id].addEventListener("change", () => this.newGame()));
    $("btnNewGame").addEventListener("click", () => this.newGame());
    $("btnAutoPlace").addEventListener("click", () => this.autoPlace());
    $("btnRollAll").addEventListener("click", () => this.roll());
    $("btnClearLog").addEventListener("click", () => this.ui.clearLog());
    $("btnAutoSim").addEventListener("click", () => this.simulate());
    this.in.jsonUpload.addEventListener("change", e => this.loadDeck(e.target.files[0]));
    $("btnGenerate").addEventListener("click", () => this.generateDeck());
    $("btnDownloadDeck").addEventListener("click", () => this.downloadDeck());
    $("btnDefaultDeck").addEventListener("click", () => this.useDeck(structuredClone(MAZZO_DEFAULT), "Mazzo predefinito."));
  }
  settings() {
    const n = parseInt(this.in.numPlayers.value, 10);
    let path = parseInt(this.in.pathCardsCount.value, 10);
    if (!path || path % n) path = this.defaultPath(n);
    return { numPlayers: n, pathCardsCount: path, mode: this.in.gameMode.value, maxFatigue: parseInt(this.in.maxFatigue.value, 10), tieBreak: this.in.tieBreak.value };
  }
  orderFactory() { return TURN_ORDERS[this.in.turnOrder.value]; }
  defaultPath(n) { return (this.deckConfig.carte_per_giocatore_default || {})[n] || n * 2; }
  syncPathOptions(keep) {
    const n = parseInt(this.in.numPlayers.value, 10), prev = parseInt(this.in.pathCardsCount.value, 10), def = this.defaultPath(n);
    const opts = [...new Set([1, 2, 3, 4].map(m => m * n).concat(def))].sort((a, b) => a - b);
    this.in.pathCardsCount.innerHTML = opts.map(c => `<option value="${c}">${c} carte (${c / n} ${c / n === 1 ? "turno" : "turni"}/gioc.)</option>`).join("");
    this.in.pathCardsCount.value = String(keep && prev % n === 0 && prev > 0 ? prev : def);
  }
  newGame() {
    this.selectedUid = null;
    this.game = new Game(this.settings(), this.deckConfig, this.orderFactory()(), (t, type) => this.ui.log(t, type));
    this.ui.clearLog(); this.ui.clearDice();
    this.ui.log(`Nuova partita: ${this.game.numPlayers} giocatori, ${this.game.pathCardsCount} carte percorso. Ordine turni: ${this.game.turnOrder.label}. Turno 1: piazza ${this.game.active.name}.`, "turn");
    this.ui.render(this.game, null);
  }
  select(uid) { this.selectedUid = this.selectedUid === uid ? null : uid; this.ui.render(this.game, this.selectedUid); }
  place(i) { if (this.game.placeCard(i, this.selectedUid)) { this.selectedUid = null; this.ui.clearDice(); } this.ui.render(this.game, this.selectedUid); }
  autoPlace() { new AIPlacer(this.in.aiStrategy.value).placeTurn(this.game); this.selectedUid = null; this.ui.render(this.game, null); }
  roll() { this.ui.renderDice(this.game.rollDice()); this.ui.render(this.game, null); }
  simulate() {
    const count = Math.max(1, parseInt(this.in.simCount.value, 10) || 100);
    this.in.simCount.value = count;
    const cfg = this.settings(), strategy = this.in.aiStrategy.value;
    const stats = new Simulator(cfg, this.deckConfig, this.orderFactory(), strategy).run(count);
    const order = this.in.turnOrder.selectedOptions[0].text, label = this.in.aiStrategy.selectedOptions[0].text;
    this.ui.renderStats(stats, { ...cfg, strategy: label, order, tie: this.in.tieBreak.selectedOptions[0].text });
  }
  loadDeck(file) {
    if (!file) return;
    const r = new FileReader();
    r.onload = ev => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (!Array.isArray(parsed.carte)) throw new Error("Campo 'carte' mancante");
        this.useDeck(parsed, `Caricato mazzo personalizzato "${parsed.variante_mazzo || parsed.nome_gioco || file.name}".`);
      } catch (err) { alert("Errore nel file JSON: " + err.message); }
    };
    r.readAsText(file);
  }
  // Mette in uso un mazzo e riparte con una nuova partita
  useDeck(config, message) {
    this.deckConfig = config; this.syncFatigue(); this.syncPathOptions(false); this.newGame();
    this.ui.log(message, "turn"); this.ui.renderDeckInfo(config);
  }
  generateDeck() {
    const deck = GeneratoreMazzo.genera(this.in.genRule.value, parseInt(this.in.genTotal.value, 10),
      { ...MAZZO_DEFAULT, soglia_fatica_stop: parseInt(this.in.maxFatigue.value, 10) }); // Tiene la soglia scelta
    this.in.genTotal.value = deck.generatore.totale; // Corretto se era meno di una carta per tipo
    this.useDeck(deck, `Generato: ${deck.variante_mazzo}.`);
  }
  // Scarica il mazzo in uso come file .json (funziona anche aprendo la pagina da file)
  downloadDeck() {
    const g = this.deckConfig.generatore;
    const link = document.createElement("a");
    link.download = g ? `mazzo-${g.totale}-${g.regola}.json` : "mazzo.json";
    link.href = URL.createObjectURL(new Blob([JSON.stringify(this.deckConfig, null, 2)], { type: "application/json" }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }
}
document.addEventListener("DOMContentLoaded", () => new App());
