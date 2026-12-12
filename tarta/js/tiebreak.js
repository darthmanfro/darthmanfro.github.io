// Regole di spareggio all'arrivo simultaneo (dopo "meno fatica"): vince il punteggio più alto
const TIE_BREAKS = {
  path: { label: "peso del percorso", score: p => p.path.reduce((s, c) => s + (c.isStart ? 0 : Deck.difficulty(c)), 0) },
  hand: { label: "peso della carta in mano", score: p => Math.max(0, ...p.hand.map(c => Deck.difficulty(c))) }
};
