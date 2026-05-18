/* ==========================================================================
   DARTEKO V2 — CRICKET 10 (Asıl Cricket — D/T/B/H'lı)
   10 hedef: 20, 19, 18, 17, 16, 15, D (any double), T (any triple),
              B (bull), H (house)
   Mantık: Tap-to-cycle. Her hücreye tıkla → işaret artar (0→1→2→3=kapalı).
   Tüm 10 hedefi ilk kapatan kazanır. Skor takibi yok.
   Eski darteko reposundaki orijinal davranış birebir korunmuştur.
   ========================================================================== */

const Cricket10 = {
  TARGETS: ['20', '19', '18', '17', '16', '15', 'D', 'T', 'B', 'H'],

  state: null,

  setupSubmit() {
    const count = parseInt(document.getElementById('c10-player-count').value, 10);
    const players = Darteko.players.fromInputs('c10-pname', count);

    this.state = {
      players: players.map(p => ({
        name: p.name,
        marks: new Array(this.TARGETS.length).fill(0)
      })),
      currentIdx: 0,
      history: [],
      winner: null,
      wins: Darteko.store.get('cricket10-wins', {})
    };

    Darteko.screen.show('screen-c10-game');
    this.render();
  },

  // Tap-to-cycle: 0 → 1 → 2 → 3 (kapalı, kalıcı)
  hit(pIdx, tIdx) {
    const s = this.state;
    if (!s || s.winner) return;

    const player = s.players[pIdx];
    const prev = player.marks[tIdx];
    if (prev >= 3) return; // zaten kapalı, dokunma

    player.marks[tIdx] = prev + 1;
    s.history.push({ pIdx, tIdx, prev });
    s.currentIdx = pIdx;

    Darteko.haptic.light();
    this.render();
    this.checkWin();
  },

  undo() {
    const s = this.state;
    if (!s || s.history.length === 0) {
      Darteko.toast.show('Geri alınacak hamle yok');
      return;
    }
    const last = s.history.pop();
    s.players[last.pIdx].marks[last.tIdx] = last.prev;
    s.winner = null;
    Darteko.haptic.medium();
    this.render();
  },

  nextPlayer() {
    this.state.currentIdx = (this.state.currentIdx + 1) % this.state.players.length;
    Darteko.haptic.light();
    this.render();
  },

  checkWin() {
    const s = this.state;
    const winner = s.players.find(p => p.marks.every(m => m >= 3));
    if (!winner) return;

    s.winner = winner;
    s.wins[winner.name] = (s.wins[winner.name] || 0) + 1;
    Darteko.store.set('cricket10-wins', s.wins);

    // Leaderboard — kapatma sayısına göre çoktan aza
    const sorted = [...s.players].sort((a, b) => {
      const ac = a.marks.filter(m => m >= 3).length;
      const bc = b.marks.filter(m => m >= 3).length;
      return bc - ac;
    });
    const leaderboard = sorted.map(p => {
      const closed = p.marks.filter(m => m >= 3).length;
      return {
        name: p.name,
        score: `${closed}/${this.TARGETS.length}`,
        meta: closed === this.TARGETS.length ? 'Hepsi kapalı 🎯' : `${this.TARGETS.length - closed} hedef kaldı`
      };
    });

    const highlights = [
      { label: 'Toplam galibiyet', value: s.wins[winner.name], detail: winner.name }
    ];

    Darteko.overlay.show({
      winner: winner.name,
      leaderboard,
      highlights,
      showGif: true,
      onClose: () => {}
    });
  },

  render() {
    const s = this.state;
    if (!s) return;

    // Oyuncu satırları üstte (kapatma sayısı)
    const playersHtml = s.players.map((p, i) => {
      const closed = p.marks.filter(m => m >= 3).length;
      return `
        <div class="x01-player-row ${i === s.currentIdx ? 'current' : ''}">
          <div class="x01-player-name">
            <span class="dot"></span>
            <span>${p.name}</span>
          </div>
          <div>
            <div class="x01-player-score">${closed}/${this.TARGETS.length}</div>
          </div>
        </div>
      `;
    }).join('');
    document.getElementById('c10-players').innerHTML = playersHtml;

    // Tahta
    const playerCount = s.players.length;
    const grid = document.getElementById('c10-grid');
    grid.className = `cricket-grid cols-${playerCount}`;

    let html = '';
    // Header
    if (playerCount === 1) {
      html += `<div class="cricket-head">Hedef</div><div class="cricket-head current">${s.players[0].name}</div>`;
    } else if (playerCount === 2) {
      html += `<div class="cricket-head ${s.currentIdx === 0 ? 'current' : ''}">${s.players[0].name}</div>`;
      html += `<div class="cricket-head">Hedef</div>`;
      html += `<div class="cricket-head ${s.currentIdx === 1 ? 'current' : ''}">${s.players[1].name}</div>`;
    } else if (playerCount === 3) {
      html += `<div class="cricket-head ${s.currentIdx === 0 ? 'current' : ''}">${s.players[0].name}</div>`;
      html += `<div class="cricket-head ${s.currentIdx === 1 ? 'current' : ''}">${s.players[1].name}</div>`;
      html += `<div class="cricket-head">Hedef</div>`;
      html += `<div class="cricket-head ${s.currentIdx === 2 ? 'current' : ''}">${s.players[2].name}</div>`;
    } else if (playerCount === 4) {
      html += `<div class="cricket-head ${s.currentIdx === 0 ? 'current' : ''}">${s.players[0].name}</div>`;
      html += `<div class="cricket-head ${s.currentIdx === 1 ? 'current' : ''}">${s.players[1].name}</div>`;
      html += `<div class="cricket-head">Hedef</div>`;
      html += `<div class="cricket-head ${s.currentIdx === 2 ? 'current' : ''}">${s.players[2].name}</div>`;
      html += `<div class="cricket-head ${s.currentIdx === 3 ? 'current' : ''}">${s.players[3].name}</div>`;
    }

    this.TARGETS.forEach((t, tIdx) => {
      const targetCell = `<div class="cricket-target">${t}</div>`;
      if (playerCount === 1) {
        html += targetCell + this.cellHtml(0, tIdx);
      } else if (playerCount === 2) {
        html += this.cellHtml(0, tIdx) + targetCell + this.cellHtml(1, tIdx);
      } else if (playerCount === 3) {
        html += this.cellHtml(0, tIdx) + this.cellHtml(1, tIdx) + targetCell + this.cellHtml(2, tIdx);
      } else if (playerCount === 4) {
        html += this.cellHtml(0, tIdx) + this.cellHtml(1, tIdx) + targetCell + this.cellHtml(2, tIdx) + this.cellHtml(3, tIdx);
      }
    });

    grid.innerHTML = html;
  },

  cellHtml(pIdx, tIdx) {
    const m = this.state.players[pIdx].marks[tIdx];
    let cls = 'cricket-cell';
    if (m >= 1) cls += ' hit-' + Math.min(m, 3);
    return `<div class="${cls}" onclick="Cricket10.hit(${pIdx}, ${tIdx})"><div class="mark"></div></div>`;
  },

  resetMatch() {
    if (!this.state) return;
    this.state.players.forEach(p => p.marks.fill(0));
    this.state.history = [];
    this.state.winner = null;
    this.state.currentIdx = 0;
    this.render();
    Darteko.toast.show('Yeni tur başladı');
  },

  backToSetup() {
    this.state = null;
    Darteko.screen.show('screen-c10-setup');
  }
};
