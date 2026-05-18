/* ==========================================================================
   DARTEKO V2 — CRICKET OYUNU
   Klasik cricket: 20, 19, 18, 17, 16, 15, Bull (7 hedef)
   Her oyuncu 3 işaretle hedefi kapatır. Kapattıktan sonra rakip kapatana
   kadar o hedefte puan alır. Tüm hedefleri kapatan + eşit/üst skor = kazanır.
   ========================================================================== */

const Cricket = {
  TARGETS: [
    { label: '20', value: 20 },
    { label: '19', value: 19 },
    { label: '18', value: 18 },
    { label: '17', value: 17 },
    { label: '16', value: 16 },
    { label: '15', value: 15 },
    { label: 'Bull', value: 25 }
  ],

  state: null, // Aktif oyun durumu

  // ---------- KURULUM ----------
  setupSubmit() {
    const countEl = document.getElementById('cricket-player-count');
    const count = parseInt(countEl.value, 10);
    const players = Darteko.players.fromInputs('cricket-pname', count);

    this.state = {
      players: players.map(p => ({
        name: p.name,
        marks: new Array(this.TARGETS.length).fill(0), // 0-3 her hedef için
        score: 0
      })),
      currentIdx: 0,
      modifier: 1, // 1=Single, 2=Double, 3=Triple
      history: [], // Undo için
      winner: null,
      wins: Darteko.store.get('cricket-wins', {})
    };

    Darteko.screen.show('screen-cricket-game');
    this.render();
  },

  // ---------- RENDER ----------
  render() {
    const s = this.state;
    if (!s) return;

    // Oyuncu skorları üstte
    const playersHtml = s.players.map((p, i) => `
      <div class="x01-player-row ${i === s.currentIdx ? 'current' : ''}">
        <div class="x01-player-name">
          <span class="dot"></span>
          <span>${p.name}</span>
        </div>
        <div>
          <div class="x01-player-score">${p.score}</div>
          <div class="x01-meta" style="text-align:right;">${this.countClosed(p)}/${this.TARGETS.length} kapalı</div>
        </div>
      </div>
    `).join('');
    document.getElementById('cricket-players').innerHTML = playersHtml;

    // Modifier durumu
    document.querySelectorAll('#cricket-modifiers .mod-btn').forEach(b => {
      b.classList.toggle('active', parseInt(b.dataset.mod, 10) === s.modifier);
    });

    // Hedef tablosu — her satır bir hedef, sütunlar oyuncular
    const playerCount = s.players.length;
    const grid = document.getElementById('cricket-grid');
    grid.className = `cricket-grid cols-${playerCount}`;

    let html = '';
    // Header satırı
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

    // Her hedef için satır
    this.TARGETS.forEach((t, tIdx) => {
      if (playerCount === 1) {
        html += `<div class="cricket-target">${t.label}</div>`;
        html += this.cellHtml(0, tIdx);
      } else if (playerCount === 2) {
        html += this.cellHtml(0, tIdx);
        html += `<div class="cricket-target">${t.label}</div>`;
        html += this.cellHtml(1, tIdx);
      } else if (playerCount === 3) {
        html += this.cellHtml(0, tIdx);
        html += this.cellHtml(1, tIdx);
        html += `<div class="cricket-target">${t.label}</div>`;
        html += this.cellHtml(2, tIdx);
      } else if (playerCount === 4) {
        html += this.cellHtml(0, tIdx);
        html += this.cellHtml(1, tIdx);
        html += `<div class="cricket-target">${t.label}</div>`;
        html += this.cellHtml(2, tIdx);
        html += this.cellHtml(3, tIdx);
      }
    });

    grid.innerHTML = html;
  },

  cellHtml(pIdx, tIdx) {
    const m = this.state.players[pIdx].marks[tIdx];
    let cls = 'cricket-cell';
    if (m >= 1) cls += ' hit-' + Math.min(m, 3);
    return `<div class="${cls}" data-p="${pIdx}" data-t="${tIdx}" onclick="Cricket.hit(${pIdx}, ${tIdx})"><div class="mark"></div></div>`;
  },

  countClosed(player) {
    return player.marks.filter(m => m >= 3).length;
  },

  // ---------- ATIŞ ----------
  hit(pIdx, tIdx) {
    const s = this.state;
    if (!s || s.winner) return;

    // Sıra başkasındaysa uyar ama yine de izin ver (esnek kullanım)
    if (pIdx !== s.currentIdx) {
      // Sessizce sıraya geçiş yaptır
      s.currentIdx = pIdx;
    }

    const player = s.players[pIdx];
    const target = this.TARGETS[tIdx];
    const mod = s.modifier;

    const prevMarks = player.marks[tIdx];
    const prevScore = player.score;

    // İşaretleri ekle
    const remaining = Math.max(0, 3 - prevMarks);
    const marksAdded = Math.min(mod, remaining);
    const excess = mod - marksAdded;
    player.marks[tIdx] = prevMarks + marksAdded;

    // Skor hesaplama (sadece BİR dal yürür — duplicate engellenir)
    let scoreAdded = 0;
    if (prevMarks >= 3) {
      // Hedef zaten kapalı — tüm vuruş skor olur (rakip kapatmadıysa)
      if (!this.allClosedByOthers(pIdx, tIdx)) {
        scoreAdded = target.value * mod;
      }
    } else if (excess > 0) {
      // Bu vuruş kapatıyor + fazla işaretler skor olur (rakip kapatmadıysa)
      if (!this.allClosedByOthers(pIdx, tIdx)) {
        scoreAdded = target.value * excess;
      }
    }
    player.score += scoreAdded;

    // Geçmişe ekle (undo için)
    s.history.push({ pIdx, tIdx, prevMarks, prevScore, scoreAdded });

    // Modifier kullanıcı değiştirene kadar korunur (DartConnect mantığı)

    Darteko.haptic.light();
    this.render();
    this.checkWin();
  },

  allClosedByOthers(pIdx, tIdx) {
    return this.state.players.every((p, i) => i === pIdx || p.marks[tIdx] >= 3);
  },

  // ---------- UNDO ----------
  undo() {
    const s = this.state;
    if (!s || s.history.length === 0) {
      Darteko.toast.show('Geri alınacak hamle yok');
      return;
    }
    const last = s.history.pop();
    const p = s.players[last.pIdx];
    p.marks[last.tIdx] = last.prevMarks;
    p.score = last.prevScore;
    s.winner = null;
    Darteko.haptic.medium();
    this.render();
  },

  // ---------- MODIFIER ----------
  setMod(mod) {
    this.state.modifier = mod;
    Darteko.haptic.light();
    this.render();
  },

  // ---------- SIRA ATLAMA ----------
  nextPlayer() {
    this.state.currentIdx = (this.state.currentIdx + 1) % this.state.players.length;
    this.state.modifier = 1;
    Darteko.haptic.light();
    this.render();
  },

  // ---------- KAZANAN KONTROLÜ ----------
  checkWin() {
    const s = this.state;
    // Tüm hedefleri kapatan oyuncuları bul
    const closedAllPlayers = s.players.filter(p => this.countClosed(p) === this.TARGETS.length);
    if (closedAllPlayers.length === 0) return;

    // Kapatanlardan en yüksek skor
    const maxScore = Math.max(...closedAllPlayers.map(p => p.score));

    // Henüz kapatmamış olan biri eşit ya da daha yüksek skora sahipse oyun devam
    const stillCompeting = s.players.some(
      p => !closedAllPlayers.includes(p) && p.score >= maxScore
    );
    if (stillCompeting) return;

    // Kazanan(lar) — birden fazlaysa berabere
    const winners = closedAllPlayers.filter(p => p.score === maxScore);

    // Tek kazanan ya da berabere
    const winner = winners[0]; // berabere ise ilk
    const isTie = winners.length > 1;
    s.winner = winner;
    if (!isTie) {
      s.wins[winner.name] = (s.wins[winner.name] || 0) + 1;
      Darteko.store.set('cricket-wins', s.wins);
    }

    // Leaderboard: kazanan(lar) önce, sonra skor desc
    const sorted = [...s.players].sort((a, b) => {
      // Önce kapalı sayısı, sonra skor
      const aClosed = this.countClosed(a);
      const bClosed = this.countClosed(b);
      if (aClosed !== bClosed) return bClosed - aClosed;
      return b.score - a.score;
    });
    const leaderboard = sorted.map(p => ({
      name: p.name,
      score: p.score,
      meta: `${this.countClosed(p)}/${this.TARGETS.length} kapalı`
    }));

    // Highlights: en yüksek skor, kapatma oranı vs.
    const highlights = [
      { label: 'En yüksek skor', value: sorted[0].score, detail: sorted[0].name },
      { label: 'Toplam galibiyet', value: s.wins[winner.name] || 1, detail: winner.name }
    ];

    Darteko.overlay.show({
      winner: isTie ? winners.map(w => w.name).join(' & ') + ' (Berabere)' : winner.name,
      leaderboard,
      highlights,
      showGif: true, // Cricket'e özel kutlama gif'i
      onClose: () => {}
    });
  },

  // ---------- YENİ TUR ----------
  resetMatch() {
    if (!this.state) return;
    this.state.players.forEach(p => {
      p.marks.fill(0);
      p.score = 0;
    });
    this.state.history = [];
    this.state.winner = null;
    this.state.currentIdx = 0;
    this.state.modifier = 1;
    this.render();
    Darteko.toast.show('Yeni tur başladı');
  },

  // ---------- KURULUMA GERİ DÖN ----------
  backToSetup() {
    this.state = null;
    Darteko.screen.show('screen-cricket-setup');
  }
};
