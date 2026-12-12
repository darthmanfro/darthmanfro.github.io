// Decide come piazzare le carte della mano del giocatore attivo
class AIPlacer {
  constructor(strategy) { this.strategy = strategy; }
  plan(active, candidates) {
    const hand = [...active.hand].sort((a, b) => Deck.difficulty(a) - Deck.difficulty(b));
    const plan = [], put = (p, card) => plan.push({ playerIndex: p.index, card });
    if (this.strategy === "coop_best") {
      for (const p of [...candidates].sort((a, b) => a.pos - b.pos)) if (hand.length) put(p, hand.shift());
      return plan;
    }
    const self = candidates.find(p => p.index === active.index);
    if (self && hand.length) put(self, hand.shift());
    let opps = candidates.filter(p => p.index !== active.index);
    // Leader per primo (posizione alta, poi meno fatica); a parità l'ordine è casuale (sort stabile dopo shuffle)
    if (this.strategy === "leader") opps = Deck.shuffle(opps).sort((x, y) => y.pos - x.pos || x.fatigue - y.fatigue);
    else if (this.strategy === "random") opps = Deck.shuffle(opps);
    for (const o of opps) if (hand.length) put(o, hand.pop());
    return plan;
  }
  placeTurn(game) {
    const plan = this.plan(game.active, game.players.filter(p => game.canReceive(p)));
    for (const s of plan) if (game.phase === "PLACEMENT") game.placeCard(s.playerIndex, s.card.uid);
  }
}
