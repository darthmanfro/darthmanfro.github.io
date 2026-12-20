// Combo per scegliere il mazzo, usata dal simulatore e dal generatore di carte:
// i mazzi pronti di js/mazzi.js oppure un file .json scelto dal disco ("Da file…").
// All'inizio nessun mazzo è scelto. onScelta(mazzo, nomeFile) riceve una copia del mazzo.
class SceltaMazzo {
  constructor(select, onScelta) {
    Object.assign(this, { select, onScelta, precedente: "", mazzoFile: null, nomeFile: "" });
    const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
    select.innerHTML = `<option value="" disabled selected>Scegli un mazzo…</option>
      <optgroup label="Mazzi pronti">${MAZZI.map((m, i) => `<option value="${i}">${esc(m.mazzo.variante_mazzo)}</option>`).join("")}</optgroup>
      <optgroup label="Altro mazzo" class="gruppo-file"><option value="file">📂 Da file…</option></optgroup>`;
    // Il selettore di file non sta nella pagina: si apre solo con la voce "Da file…"
    this.input = document.createElement("input");
    this.input.type = "file"; this.input.accept = ".json,application/json";
    select.addEventListener("change", () => this.cambia());
    this.input.addEventListener("change", () => this.leggiFile());
    this.input.addEventListener("cancel", () => this.annulla());
  }
  cambia() {
    const v = this.select.value;
    if (v === "file") { this.input.value = ""; this.input.click(); return; }
    this.precedente = v;
    if (v === "caricato") this.onScelta(structuredClone(this.mazzoFile), this.nomeFile);
    else this.onScelta(structuredClone(MAZZI[v].mazzo), MAZZI[v].file);
  }
  annulla() { this.select.value = this.precedente; }
  leggiFile() {
    const file = this.input.files[0];
    if (!file) return this.annulla();
    const r = new FileReader();
    r.onload = ev => {
      try {
        const mazzo = JSON.parse(ev.target.result);
        if (!Array.isArray(mazzo.carte) || !mazzo.carte.length) throw new Error("Campo 'carte' mancante o vuoto");
        this.mazzoFile = mazzo; this.nomeFile = file.name;
        // Il file caricato resta nella combo (prima di "Da file…") per poterlo riscegliere
        let opzione = this.select.querySelector('option[value="caricato"]');
        if (!opzione) {
          opzione = document.createElement("option"); opzione.value = "caricato";
          this.select.querySelector(".gruppo-file").prepend(opzione);
        }
        opzione.textContent = `📄 ${file.name}`;
        this.select.value = "caricato"; this.cambia();
      } catch (err) { alert("Errore nel file JSON: " + err.message); this.annulla(); }
    };
    r.readAsText(file);
  }
}
