// ==========================================================================
// GENERATORE DI MAZZI (solo calcoli, nessun accesso alla pagina)
// Ogni carta divide le facce del dado 1-6 in fasce consecutive, dalla peggiore
// alla migliore: KO-, KO, OK-, OK. Una carta usa 3 o 4 esiti, ognuno su almeno
// una faccia. Le regole opzionali tolgono le carte che non le rispettano.
// Il regolamento classico usa solo KO, OK-, OK (tutti e tre su ogni carta).
// Le copie seguono una campana sui tipi di carta ordinati per peso: i tipi a
// metà classifica hanno più copie, i più facili e i più difficili meno
// (almeno una copia per tipo).
// Usa PESO_ESITO di js/deck.js. Lo usa strumenti/genera-mazzi.js per creare i mazzi pronti.
// ==========================================================================

const ESITI_DADO = ["KO-", "KO", "OK-", "OK"]; // Dal peggiore al migliore, come le facce 1 → 6

const REGOLE_GENERATORE = {
  classico: { label: "classico (KO, OK-, OK)", classico: true },
  nessuna:  { label: "con KO-, nessuna regola", seiOk: false, unoKom: false },
  seiOk:    { label: "con KO-, 6 sempre OK", seiOk: true, unoKom: false },
  unoKom:   { label: "con KO-, 1 sempre KO-", seiOk: false, unoKom: true },
  entrambe: { label: "con KO-, 6 sempre OK e 1 sempre KO-", seiOk: true, unoKom: true }
};

// Impostazioni del mazzo non legate alle carte: carte per corsia consigliate e soglia di fatica
const IMPOSTAZIONI_MAZZO = {
  nome_gioco: "Corsa all'Insalata",
  carte_per_giocatore_default: { "2": 10, "3": 9, "4": 8, "5": 10 },
  soglia_fatica_stop: 2
};

// Un terreno per ogni peso possibile (da 3 a 15), dal più facile al più difficile
const NOMI_PER_PESO = {
  3: "Prato Rasato", 4: "Terra Battuta", 5: "Erba Alta", 6: "Sentiero di Foglie", 7: "Sabbia Morbida",
  8: "Fango Appiccicoso", 9: "Radici Intrecciate", 10: "Muro di Rovi", 11: "Ruscello Gelato",
  12: "Palude Nebbiosa", 13: "Roccia Scoscesa", 14: "Tana della Volpe", 15: "Bosco Oscuro"
};

const TOTALE_CARTE_PREDEFINITO = 110;

class GeneratoreMazzo {
  // Tutti i modi di dividere 'facce' in 'parti' fasce consecutive non vuote: [[1,1,4], [1,2,3], ...]
  static divisioni(facce, parti) {
    if (parti === 1) return [[facce]];
    const out = [];
    for (let prima = 1; prima <= facce - parti + 1; prima++) {
      for (const resto of GeneratoreMazzo.divisioni(facce - prima, parti - 1)) out.push([prima, ...resto]);
    }
    return out;
  }

  // Gruppi di esiti usati da una carta, sempre in ordine: con KO- tutti e 4 oppure 3 (togliendone uno);
  // nel classico solo KO, OK-, OK
  static gruppiEsiti(regola) {
    if (regola.classico) return [["KO", "OK-", "OK"]];
    return [ESITI_DADO, ...ESITI_DADO.map(tolto => ESITI_DADO.filter(e => e !== tolto))];
  }

  // Tipi di carta ammessi dalla regola, ognuno con le sue facce per esito
  static tipi(regola) {
    const tipi = [];
    for (const esiti of GeneratoreMazzo.gruppiEsiti(regola)) {
      if (regola.seiOk && esiti[esiti.length - 1] !== "OK") continue;
      if (regola.unoKom && esiti[0] !== "KO-") continue;
      for (const div of GeneratoreMazzo.divisioni(6, esiti.length)) {
        const carta = Object.fromEntries(ESITI_DADO.map(e => [e, []]));
        let faccia = 1;
        esiti.forEach((e, i) => { for (let k = 0; k < div[i]; k++) carta[e].push(faccia++); });
        carta.peso = ESITI_DADO.reduce((s, e) => s + carta[e].length * (PESO_ESITO[e] || 0), 0);
        tipi.push(carta);
      }
    }
    // Ordine per peso; a parità prima le carte con più facce buone (OK, poi OK-...), così l'ordine è sempre lo stesso
    const firma = c => [...ESITI_DADO].reverse().map(e => String(6 - c[e].length)).join("");
    return tipi.sort((a, b) => a.peso - b.peso || firma(a).localeCompare(firma(b)));
  }

  // Copie per tipo: 1 a testa, le restanti distribuite a campana sulla posizione in classifica
  static copie(numeroTipi, totale) {
    const centro = (numeroTipi - 1) / 2, larghezza = Math.max(1, numeroTipi / 4);
    const campana = Array.from({ length: numeroTipi }, (_, i) => Math.exp(-((i - centro) ** 2) / (2 * larghezza ** 2)));
    const somma = campana.reduce((a, b) => a + b, 0), restanti = totale - numeroTipi;
    const quote = campana.map(v => (v / somma) * restanti);
    const copie = quote.map(q => 1 + Math.floor(q));
    // Le copie avanzate dagli arrotondamenti vanno ai tipi con il resto più grande
    let avanzo = totale - copie.reduce((a, b) => a + b, 0);
    quote.map((q, i) => [q - Math.floor(q), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1])
      .slice(0, avanzo).forEach(([, i]) => copie[i]++);
    return copie;
  }

  // Nome dal peso; se più tipi hanno lo stesso peso, si numerano (Fango Appiccicoso 1, 2...)
  static nomi(tipi) {
    const perPeso = {};
    tipi.forEach(t => (perPeso[t.peso] = (perPeso[t.peso] || 0) + 1));
    const visti = {};
    return tipi.map(t => {
      const base = NOMI_PER_PESO[t.peso] || `Terreno ${t.peso}`;
      visti[t.peso] = (visti[t.peso] || 0) + 1;
      return perPeso[t.peso] > 1 ? `${base} ${visti[t.peso]}` : base;
    });
  }

  // Mazzo completo nel formato dei file JSON
  static genera(idRegola, totaleRichiesto, base = IMPOSTAZIONI_MAZZO) {
    const regola = REGOLE_GENERATORE[idRegola] || REGOLE_GENERATORE.nessuna;
    const tipi = GeneratoreMazzo.tipi(regola);
    const totale = Math.max(tipi.length, Math.round(totaleRichiesto) || TOTALE_CARTE_PREDEFINITO);
    const copie = GeneratoreMazzo.copie(tipi.length, totale), nomi = GeneratoreMazzo.nomi(tipi);
    return {
      nome_gioco: base.nome_gioco,
      variante_mazzo: `${totale} carte, ${regola.label}, ${tipi.length} tipi`,
      generatore: { regola: idRegola, totale },
      carte_per_giocatore_default: base.carte_per_giocatore_default,
      soglia_fatica_stop: base.soglia_fatica_stop,
      carte: tipi.map((t, i) => ({
        id: i + 1, nome: nomi[i], quantita: copie[i], peso: t.peso,
        "KO-": t["KO-"], KO: t.KO, "OK-": t["OK-"], OK: t.OK
      }))
    };
  }
}
