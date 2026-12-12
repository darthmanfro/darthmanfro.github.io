// Gioca N partite complete in modo automatico e raccoglie le statistiche
class Simulator {
  constructor(cfg, deckConfig, orderFactory, strategy) {
    Object.assign(this, { cfg, deckConfig, orderFactory, ai: new AIPlacer(strategy) });
  }
  playOne() {
    const g = new Game(this.cfg, this.deckConfig, this.orderFactory());
    while (!g.over && g.turn < 300) g.phase === "PLACEMENT" ? this.ai.placeTurn(g) : g.rollDice();
    return g;
  }
  run(iterations) {
    const s = { iterations, turns: 0, rests: 0, ties: 0, groupWins: 0, unfinished: 0, wins: Array(this.cfg.numPlayers).fill(0) };
    for (let i = 0; i < iterations; i++) {
      const g = this.playOne();
      s.turns += g.turn; s.rests += g.rests;
      if (!g.over) s.unfinished++;
      else if (g.outcome === "turtles") s.groupWins++;
      else if (g.outcome === "players") {
        if (g.winners.length > 1) s.ties++;
        g.winners.forEach(p => (s.wins[p.index] += 1 / g.winners.length));
      }
    }
    return s;
  }
}
