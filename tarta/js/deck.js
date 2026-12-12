class Dice { static d6() { return Math.floor(Math.random() * 6) + 1; } }

class Deck {
  constructor(config) {
    const cards = []; let uid = 1;
    for (const t of config.carte) {
      for (let i = 0; i < (t.quantita || 1); i++) {
        cards.push({ uid: uid++, id: t.id, nome: t.nome, KO: [...t.KO], OKM: [...t["OK-"]], OK: [...t.OK] });
      }
    }
    this.cards = Deck.shuffle(cards);
  }
  static shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // Peso/difficoltà stampata sulla carta: KO valgono 2, OK- valgono 1
  static difficulty(card) { return card.KO.length * 2 + card.OKM.length; }
  get length() { return this.cards.length; }
  deal(n) { return this.cards.splice(0, n); }
  refill(hand, size) { while (hand.length < size && this.cards.length) hand.push(this.cards.pop()); }
}
