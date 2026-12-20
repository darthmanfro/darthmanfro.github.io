class Dice { static d6() { return Math.floor(Math.random() * 6) + 1; } }

// Peso di ogni faccia del dado sulla carta: più l'esito è cattivo, più pesa (OK vale 0)
const PESO_ESITO = { "KO-": 3, "KO": 2, "OK-": 1 };

class Deck {
  constructor(config) {
    const cards = []; let uid = 1;
    for (const t of config.carte) {
      for (let i = 0; i < (t.quantita || 1); i++) {
        cards.push({ uid: uid++, id: t.id, nome: t.nome, peso: Deck.peso(t),
          KOM: [...(t["KO-"] || [])], KO: [...(t.KO || [])], OKM: [...(t["OK-"] || [])], OK: [...(t.OK || [])] });
      }
    }
    this.cards = Deck.shuffle(cards);
  }
  static shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // Peso stampato sulla carta: quello scritto nel JSON; per i mazzi senza "peso" si calcola dalle facce
  static peso(t) { return t.peso ?? Object.entries(PESO_ESITO).reduce((s, [esito, p]) => s + (t[esito] || []).length * p, 0); }
  static difficulty(card) { return card.peso; }
  get length() { return this.cards.length; }
  deal(n) { return this.cards.splice(0, n); }
  refill(hand, size) { while (hand.length < size && this.cards.length) hand.push(this.cards.pop()); }
}
