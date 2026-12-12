// Strategie per scegliere CHI gioca (piazza le carte) a ogni turno. Ogni strategia è una classe (OCP).
class TurnOrder {
  constructor(label) { this.label = label; }
  activeFor(players, turn) { throw new Error("da implementare"); }
  // Dal più indietro: pos bassa, poi più fatica; a parità indice (tieSign 1: G1 prima, -1: ultimo prima)
  static byLag(players, tieSign = 1) {
    return [...players].sort((a, b) => a.pos - b.pos || b.fatigue - a.fatigue || tieSign * (a.index - b.index));
  }
}
class SequentialOrder extends TurnOrder {
  constructor() { super("1 · In fila (G1, G2, G3…)"); }
  activeFor(players, turn) { return players[(turn - 1) % players.length]; }
}
class BlockOrder extends TurnOrder {
  constructor() { super("2 · Classifica ogni N turni"); this.order = null; }
  activeFor(players, turn) {
    const n = players.length, slot = (turn - 1) % n;
    if (turn <= n) this.order = players;
    else if (slot === 0 || !this.order) this.order = TurnOrder.byLag(players);
    return this.order[slot];
  }
}
class LagOrder extends TurnOrder {
  constructor(label, tieSign) { super(label); this.tieSign = tieSign; }
  activeFor(players, turn) { return turn === 1 ? players[0] : TurnOrder.byLag(players, this.tieSign)[0]; }
}
// Più indietro ogni turno; a parità tirano un d6 i pari, il più alto gioca (in caso di nuova parità ritirano solo loro)
class LagDiceOrder extends TurnOrder {
  constructor() { super("5 · Più indietro ogni turno (parità: dado)"); }
  activeFor(players) {
    const lag = TurnOrder.byLag(players);
    let tied = lag.filter(p => p.pos === lag[0].pos && p.fatigue === lag[0].fatigue);
    while (tied.length > 1) {
      const rolls = tied.map(() => Dice.d6()), max = Math.max(...rolls);
      tied = tied.filter((_, i) => rolls[i] === max);
    }
    return tied[0];
  }
}
const TURN_ORDERS = {
  sequential: () => new SequentialOrder(),
  block: () => new BlockOrder(),
  lag: () => new LagOrder("3 · Più indietro ogni turno (parità: G1 prima)", 1),
  lagReverse: () => new LagOrder("4 · Più indietro ogni turno (parità: ultimo prima)", -1),
  lagDice: () => new LagDiceOrder()
};
