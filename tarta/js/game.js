const TURTLE_PROFILES = [
  { name: "Guizzo", trait: "Scatto iniziale", emoji: "🐢" },
  { name: "Corazza", trait: "Guscio robusto", emoji: "🐢" },
  { name: "Lenta", trait: "Passo costante", emoji: "🐢" },
  { name: "Foglia", trait: "Fiuto per l'insalata", emoji: "🐢" },
  { name: "Saetta", trait: "Spirito temerario", emoji: "🐢" }
];

class Standing {
  // Migliore: pos alta, poi meno fatica, poi indice minore
  static compare(a, b) { return b.pos - a.pos || a.fatigue - b.fatigue || a.index - b.index; }
  static rank(players) { return [...players].sort(Standing.compare); }
}

// Motore di gioco: nessuna dipendenza dal DOM (usato sia dalla UI sia dal simulatore)
class Game {
  constructor(cfg, deckConfig, turnOrder, log = () => {}) {
    Object.assign(this, cfg); // numPlayers, pathCardsCount, mode, maxFatigue
    this.goal = this.pathCardsCount; // l'ultima carta posata è il traguardo: l'insalata è una sola, al centro del tavolo
    this.handSize = this.numPlayers + 1;
    this.log = log; this.turnOrder = turnOrder;
    this.deck = new Deck(deckConfig);
    this.players = Array.from({ length: this.numPlayers }, (_, i) => {
      const t = TURTLE_PROFILES[i % TURTLE_PROFILES.length];
      return { ...t, index: i, name: `${t.name} (G${i + 1})`, pos: 0, fatigue: 0, mustRest: false,
        hand: [], path: [{ isStart: true, nome: t.name, trait: t.trait }] };
    });
    this.turn = 1; this.rests = 0; this.phase = "PLACEMENT"; this.placed = new Set();
    this.bunnyPos = 0; this.bunnyMax = this.goal + 1 + Math.ceil(this.numPlayers * 1.5);
    this.winners = []; this.outcome = null; this.winnerLabel = null;
    this.active = turnOrder.activeFor(this.players, 1);
    this._drawHand();
  }
  static weight(p) { return TIE_BREAKS.path.score(p); }
  // All'inizio della fase di posa il giocatore attivo pesca fino a N+1 carte (nessuna pesca a percorso completo)
  _drawHand() { this.deck.refill(this.active.hand, this.handSize); }
  get over() { return this.phase === "GAME_OVER"; }
  // Turno di posa impossibile da completare: la mano del giocatore attivo ha meno carte delle corsie da riempire
  get blocked() {
    return this.phase === "PLACEMENT" && this.active.hand.length < this.players.filter(p => this.canReceive(p)).length;
  }
  canReceive(p) { return !this.placed.has(p.index) && p.path.length <= this.pathCardsCount; }

  placeCard(targetIdx, uid) {
    const target = this.players[targetIdx], from = this.active;
    const i = from.hand.findIndex(c => c.uid === uid);
    if (this.phase !== "PLACEMENT" || i < 0 || !this.canReceive(target)) return false;
    const [card] = from.hand.splice(i, 1);
    target.path.push(card); this.placed.add(targetIdx);
    this.log(`${from.name} piazza "${card.nome}" sulla corsia di ${target.name}.`);
    if (this.players.every(p => this.placed.has(p.index) || p.path.length > this.pathCardsCount)) {
      this.phase = "DICE";
    }
    return true;
  }

  // Tutti tirano insieme; l'ordine di risoluzione non influenza l'esito
  rollDice() {
    if (this.phase !== "DICE") return [];
    const lines = this.players.filter(p => p.pos < this.goal).map(p => this._step(p));
    lines.forEach(l => this.log(l));
    this._checkVictory();
    if (!this.over) this._nextTurn();
    return lines;
  }

  _step(p) {
    if (p.mustRest) { p.mustRest = false; p.fatigue = 0; this.rests++; return `${p.name}: 💤 Riposa e rimuove tutta la fatica.`; }
    const card = p.path[p.pos + 1];
    if (!card) return `${p.name}: In attesa della prossima casella sul percorso.`;
    const roll = Dice.d6(); let msg;
    if (card.KOM.includes(roll)) msg = `Dado ${roll} su "${card.nome}" → ⛔ KO- (resta fermo, +1 fatica)${this._tire(p)}`;
    else if (card.KO.includes(roll)) msg = `Dado ${roll} su "${card.nome}" → ❌ KO (resta fermo)`;
    else if (card.OKM.includes(roll)) {
      p.pos++;
      msg = `Dado ${roll} su "${card.nome}" → ⚠️ OK- (casella ${p.pos}, +1 fatica)${this._tire(p)}`;
    } else { p.pos++; msg = `Dado ${roll} su "${card.nome}" → ✅ OK (casella ${p.pos})`; }
    return `${p.name}: ${msg}${p.pos >= this.goal ? " 🥬 HA RAGGIUNTO L'INSALATA!" : ""}`;
  }

  // +1 fatica (OK- e KO-): alla soglia la tartaruga salterà il prossimo tiro per riposare
  _tire(p) {
    p.fatigue++;
    p.mustRest = p.fatigue >= this.maxFatigue;
    return p.mustRest ? " [salterà il prossimo turno]" : "";
  }

  // Spareggio: meno fatica, poi punteggio della regola scelta (percorso o carta in mano); se ancora pari, pari merito
  pickWinners(arrived) {
    const score = TIE_BREAKS[this.tieBreak || "path"].score;
    const s = [...arrived].sort((a, b) => a.fatigue - b.fatigue || score(b) - score(a));
    return s.filter(p => p.fatigue === s[0].fatigue && score(p) === score(s[0]));
  }

  _checkVictory() {
    if (this.mode === "competitive") {
      const arrived = this.players.filter(p => p.pos >= this.goal);
      if (!arrived.length) return;
      this.winners = this.pickWinners(arrived);
      if (arrived.length > 1) {
        const tb = TIE_BREAKS[this.tieBreak || "path"];
        this.log(`Arrivo simultaneo: spareggio per fatica e ${tb.label} (${arrived.map(p => `${p.name}: fatica ${p.fatigue}, ${tb.score(p)}`).join(" | ")}).`, "turn");
      }
      this.winnerLabel = this.winners.map(p => p.name).join(" + ") + (this.winners.length > 1 ? " (pari merito)" : "");
      return this._finish("players", `🏆 PARTITA TERMINATA! Vince: ${this.winnerLabel}`, "win");
    }
    this.bunnyPos++;
    if (this.players.every(p => p.pos >= this.goal)) {
      this.winners = [...this.players]; this.winnerLabel = "Tutte le tartarughe";
      this._finish("turtles", "🏆 VITTORIA COLLABORATIVA! Tutte le tartarughe hanno mangiato l'insalata.", "win");
    } else if (this.bunnyPos >= this.bunnyMax) {
      this.winnerLabel = "Coniglietto";
      this._finish("bunny", `🐇 SCONFITTA! Il coniglietto ha mangiato l'insalata al turno ${this.turn}.`, "lose");
    }
  }
  _finish(outcome, msg, type) { this.outcome = outcome; this.phase = "GAME_OVER"; this.log(msg, type); }

  _nextTurn() {
    this.turn++; this.placed.clear();
    this.active = this.turnOrder.activeFor(this.players, this.turn);
    this.phase = this.turn <= this.pathCardsCount ? "PLACEMENT" : "DICE";
    if (this.phase === "PLACEMENT") this._drawHand();
    this.log(this.phase === "PLACEMENT" ? `Turno ${this.turn}: piazza ${this.active.name}.` : `Turno ${this.turn}: solo dadi.`, "turn");
  }
}
