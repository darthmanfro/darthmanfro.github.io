// Solo rendering del DOM: non contiene regole di gioco
class UI {
  constructor(handlers) {
    this.h = handlers;
    const ids = ["turnBadge", "phaseBadge", "deckBadge", "bunnyBadge", "boardContainer", "handSection",
      "handTitle", "handCards", "diceSection", "diceResults", "gameLog", "statsContent", "deckInfo"];
    this.el = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
  }
  log(text, type = "") {
    const d = document.createElement("div"); d.className = `log-entry ${type}`; d.textContent = text;
    this.el.gameLog.prepend(d);
  }
  clearLog() { this.el.gameLog.innerHTML = ""; }
  // Riassunto del mazzo in uso: regolamento (deciso dalle carte), variante, tipi, carte, pesi e soglia di fatica
  renderDeckInfo(cfg) {
    const pesi = cfg.carte.map(c => Deck.peso(c)), carte = cfg.carte.reduce((s, c) => s + (c.quantita || 1), 0);
    const conKom = cfg.carte.some(c => (c["KO-"] || []).length);
    this.el.deckInfo.innerHTML = `<span class="deck-rules ${conKom ? "kom" : ""}">${conKom ? "Regolamento con KO- (KO-, KO, OK-, OK)" : "Regolamento classico (KO, OK-, OK)"}</span>
      <strong>${cfg.variante_mazzo || cfg.nome_gioco || "Mazzo personalizzato"}</strong><br/>
      ${cfg.carte.length} tipi · ${carte} carte · peso da ${Math.min(...pesi)} a ${Math.max(...pesi)} · stop a ${cfg.soglia_fatica_stop} fatica`;
  }
  // Nessun mazzo scelto: niente partita, solo l'invito a sceglierne uno
  renderNoDeck() {
    const e = this.el;
    e.turnBadge.textContent = "Nessuna partita"; e.phaseBadge.textContent = "Scegli un mazzo"; e.deckBadge.textContent = "Mazzo: —";
    e.bunnyBadge.classList.add("hidden");
    e.boardContainer.innerHTML = `<div class="board-empty">🃏 Scegli un mazzo nel pannello <strong>Mazzo</strong> per iniziare la partita o simulare.</div>`;
    e.handSection.classList.add("hidden"); e.diceSection.classList.add("hidden");
    e.deckInfo.textContent = "Nessun mazzo scelto.";
  }
  clearDice() { this.el.diceResults.innerHTML = ""; }
  renderDice(lines) {
    this.el.diceResults.innerHTML = lines.map(l => `<div class="dice-card">${l}</div>`).join("");
  }
  // Fasce del dado della carta, dalla peggiore alla migliore; gli esiti assenti non si mostrano
  blocks(c) {
    const rows = [["KO-", "kom", c.KOM], ["KO", "ko", c.KO], ["OK-", "okm", c.OKM], ["OK", "ok", c.OK]].filter(([, , f]) => f.length);
    return `<div class="blocks">${rows.map(([esito, cls, f]) =>
      `<div class="block-row block-${cls}"><span>${esito}</span><span>${f.join(",")}</span></div>`).join("")}</div>
      <div class="peso-carta">⚖️ Peso ${Deck.difficulty(c)}</div>`;
  }
  render(g, selectedUid) {
    const e = this.el, building = g.turn <= g.pathCardsCount;
    e.turnBadge.textContent = building ? `Turno: ${g.turn} / ${g.pathCardsCount} (Costruzione)` : `Turno: ${g.turn} (Corsa finale solo dadi)`;
    e.phaseBadge.textContent = g.blocked ? "⛔ Bloccata: carte in mano insufficienti per completare il turno" : { PLACEMENT: `Fase: Piazzamento (${g.active.name})`, DICE: "Fase: Tiro dei Dadi", GAME_OVER: `Partita Conclusa (${g.winnerLabel})` }[g.phase];
    e.deckBadge.textContent = `Mazzo: ${g.deck.length} carte`;
    e.bunnyBadge.classList.toggle("hidden", g.mode !== "coop");
    e.bunnyBadge.textContent = `🐇 Coniglietto: ${g.bunnyPos} / ${g.bunnyMax}`;
    this.renderBoard(g, selectedUid);
    e.handSection.classList.toggle("hidden", g.phase !== "PLACEMENT");
    e.diceSection.classList.toggle("hidden", g.phase === "PLACEMENT");
    if (g.phase === "PLACEMENT") this.renderHand(g, selectedUid);
  }
  renderBoard(g, selectedUid) {
    const rank = new Map(Standing.rank(g.players).map((p, i) => [p.index, i + 1]));
    this.el.boardContainer.innerHTML = "";
    for (const p of g.players) {
      const targetable = g.phase === "PLACEMENT" && selectedUid !== null && g.canReceive(p);
      const lane = document.createElement("div");
      lane.className = `lane tartaruga-${p.index % TURTLE_PROFILES.length} ${targetable ? "targetable" : ""}`;
      if (targetable) lane.addEventListener("click", () => this.h.onTarget(p.index));
      lane.innerHTML = `<div class="lane-header">
        <div class="player-info"><span class="color-dot"></span>
          <span>#${rank.get(p.index)} ${p.name}</span><span class="player-trait">${p.trait}</span></div>
        <div class="fatigue-box">${p.mustRest ? '<span class="resting-tag">💤 Riposa prox turno</span>' : ""}
          <span>Peso percorso: ${Game.weight(p)}${g.tieBreak === "hand" ? ` · Carta in mano: ${TIE_BREAKS.hand.score(p)}` : ""} · Fatica: ${"💦".repeat(p.fatigue) || "Nessuna"} (${p.fatigue}/${g.maxFatigue})</span></div></div>`;
      const track = document.createElement("div");
      track.className = "track";
      for (let i = 0; i <= g.goal; i++) {
        const slot = document.createElement("div"), tok = p.pos === i ? `<span class="turtle-token">${p.emoji}</span>` : "";
        const c = p.path[i];
        if (i === 0) {
          slot.className = "slot start-card";
          slot.innerHTML = `${tok}<div class="slot-title">PARTENZA<br/>${c.nome}</div><div class="slot-nota">${c.trait}</div>`;
        } else if (c) {
          slot.className = `slot ${p.pos + 1 === i ? "current-target" : ""}`;
          slot.innerHTML = `${tok}<div class="slot-title">${i}. ${c.nome}${i === g.goal ? " 🥬" : ""}</div>${this.blocks(c)}`;
        } else { slot.className = "slot empty"; slot.textContent = `Casella ${i}`; }
        track.appendChild(slot);
      }
      lane.appendChild(track); this.el.boardContainer.appendChild(lane);
    }
  }
  renderHand(g, selectedUid) {
    const missing = g.players.filter(p => g.canReceive(p)).map(p => p.name).join(", ");
    this.el.handTitle.textContent = `Mano di ${g.active.name} — Mancano: ${missing}`;
    this.el.handCards.innerHTML = "";
    for (const c of g.active.hand) {
      const d = document.createElement("div");
      d.className = `hand-card ${selectedUid === c.uid ? "selected" : ""}`;
      d.innerHTML = `<div class="hand-card-title">${c.nome}</div>${this.blocks(c)}`;
      d.addEventListener("click", () => this.h.onSelect(c.uid));
      this.el.handCards.appendChild(d);
    }
  }
  renderStats(s, info) {
    const pct = v => ((v / s.iterations) * 100).toFixed(1);
    const result = info.mode === "coop"
      ? `Vittorie del gruppo contro il coniglietto: <strong>${pct(s.groupWins)}%</strong>`
      : `Vittorie per giocatore:<br/>${s.wins.map((w, i) => `G${i + 1}: <strong>${pct(w)}%</strong>`).join(" | ")}<br/>Arrivi a pari spareggio: ${s.ties} (${pct(s.ties)}%)`;
    this.el.statsContent.innerHTML = `
      <div>Su <strong>${s.iterations} partite</strong> (${info.numPlayers} giocatori, ${info.pathCardsCount} carte percorso, stop a ${info.maxFatigue} fatica)<br/>
      Strategia IA: <em>${info.strategy}</em><br/>Ordine turni: <em>${info.order}</em><br/>Spareggio arrivo: <em>${info.tie}</em></div>
      <div class="stats-grid">
        <div class="stat-item">Durata media<strong>${(s.turns / s.iterations).toFixed(1)} turni</strong></div>
        <div class="stat-item">Stop fatica/partita<strong>${(s.rests / s.iterations).toFixed(1)}</strong></div></div>
      <div class="stats-esito">${result}${s.unfinished ? `<br/>⛔ Bloccate per carte insufficienti: ${s.unfinished} (${pct(s.unfinished)}%)` : ""}</div>`;
  }
}
