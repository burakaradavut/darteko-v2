/* ==========================================================================
   DARTEKO V2 — KILLER OYUNU
   Kalabalık gruplar için. Her oyuncu 3 cana sahip. Sırası gelen önceki
   skorun üstüne atmak zorunda. Geçemezse 1 can kaybeder; yeni hedef onun
   attığı skor olur. 3 canı biten elenir. Tek hayatta kalan kazanır.
   Sıra her oyunda random (Fisher-Yates).
   ========================================================================== */

const Killer = {
  state: null,

  // ---------- KURULUM ----------
  setupSubmit() {
    const namesText = document.getElementById('killer-names').value.trim();
    if (!namesText) {
      Darteko.toast.show('En az 2 oyuncu girmen lazım');
      return;
    }
    // Virgül, satır sonu veya noktalı virgül ile ayır
    const names = namesText.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
    if (names.length < 2) {
      Darteko.toast.show('En az 2 oyuncu girmen lazım');
      return;
    }
    if (names.length > 12) {
      Darteko.toast.show('En fazla 12 oyuncu olabilir');
      return;
    }

    // Random sıra (Fisher-Yates)
    const ordered = Darteko.random.shuffle(names);

    this.state = {
      players: ordered.map((name, i) => ({
        name,
        order: i,
        lives: 3,
        eliminated: false,
        attempts: [] // her atış: { score, beat (bool), lostLife (bool) }
      })),
      currentIdx: 0,
      currentTarget: 0, // ilk turda 0, ilk oyuncu hür
      isFirstThrow: true, // ilk atış geçilecek bir şey yok
      history: [], // undo için
      winner: null,
      attempts: [] // global atış geçmişi (özet için)
    };

    Darteko.screen.show('screen-killer-game');
    this.render();
  },

  // ---------- ATIŞ ----------
  submitScore() {
    const s = this.state;
    if (!s || s.winner) return;

    const input = document.getElementById('killer-score-input');
    const score = parseInt(input.value, 10);
    if (isNaN(score) || score < 0 || score > 180) {
      Darteko.toast.show('Geçerli bir skor gir (0-180)');
      return;
    }

    const player = s.players[s.currentIdx];
    const target = s.currentTarget;

    // Snapshot (undo için)
    const snapshot = {
      currentIdx: s.currentIdx,
      currentTarget: s.currentTarget,
      isFirstThrow: s.isFirstThrow,
      playerSnapshot: JSON.parse(JSON.stringify(player)),
      attemptsLength: s.attempts.length
    };
    s.history.push(snapshot);

    let beat = false;
    let lostLife = false;

    if (s.isFirstThrow) {
      // İlk atış — geçecek bir şey yok, bar belirler
      beat = true;
      s.isFirstThrow = false;
    } else if (score >= target) {
      // Eşit ya da yüksek skor → can düşmez (kural: geçmek değil, EN AZ eşit olmak)
      beat = true;
    } else {
      lostLife = true;
      player.lives--;
      if (player.lives <= 0) {
        player.eliminated = true;
        Darteko.toast.show(`${player.name} elendi`);
        Darteko.haptic.strong();
      } else {
        Darteko.haptic.error();
      }
    }

    const attempt = { name: player.name, score, beat, lostLife, eliminated: player.eliminated };
    player.attempts.push(attempt);
    s.attempts.push(attempt);

    // Yeni hedef bu skor olur (geçip geçmediğine bakmaksızın user'ın istediği şekilde)
    s.currentTarget = score;

    input.value = '';
    Darteko.haptic.light();

    // Kazanan tespiti
    const alive = s.players.filter(p => !p.eliminated);
    if (alive.length === 1) {
      s.winner = alive[0];
      this.declareWin();
      this.render();
      return;
    }

    // Sıradaki yaşayan oyuncuya geç
    this.advance();
    this.render();
  },

  advance() {
    const s = this.state;
    const n = s.players.length;
    let next = s.currentIdx;
    for (let i = 1; i <= n; i++) {
      next = (s.currentIdx + i) % n;
      if (!s.players[next].eliminated) break;
    }
    s.currentIdx = next;
  },

  // ---------- KAZANMA ----------
  declareWin() {
    const s = this.state;
    const winner = s.winner;

    // En yüksek/düşük tek atış (TÜM oyuncular üzerinden)
    let highest = { name: '—', val: -1 };
    let lowest = { name: '—', val: null };
    s.attempts.forEach(a => {
      if (a.score > highest.val) highest = { name: a.name, val: a.score };
      if (lowest.val === null || a.score < lowest.val) lowest = { name: a.name, val: a.score };
    });

    // Highlights — kullanıcının istediği sıra: en yüksek tur → en düşük tur
    const highlights = [
      { label: 'En yüksek tur', value: highest.val >= 0 ? highest.val : '—', detail: highest.name },
      { label: 'En düşük tur',  value: lowest.val !== null ? lowest.val : '—', detail: lowest.name }
    ];

    // Leaderboard: her oyuncunun TOPLAM PUANI (tüm atışlarının toplamı), çoktan aza
    const withTotals = s.players.map(p => {
      const total = p.attempts.reduce((acc, a) => acc + a.score, 0);
      return {
        name: p.name,
        score: total,
        meta: p.eliminated
          ? `Elendi · ${p.attempts.length} atış`
          : `Kazandı · ${p.attempts.length} atış · ${p.lives}/3 can`
      };
    }).sort((a, b) => b.score - a.score);

    Darteko.overlay.show({
      winner: winner.name,
      leaderboard: withTotals,
      highlights,
      showGif: false,
      onClose: () => {}
    });
  },

  // ---------- UNDO ----------
  undo() {
    const s = this.state;
    if (!s || s.history.length === 0) {
      Darteko.toast.show('Geri alınacak atış yok');
      return;
    }
    const snap = s.history.pop();
    const pIdx = snap.playerSnapshot.order;
    s.players[pIdx] = snap.playerSnapshot;
    s.currentIdx = snap.currentIdx;
    s.currentTarget = snap.currentTarget;
    s.isFirstThrow = snap.isFirstThrow;
    // Global attempts dizisini kırp
    s.attempts.length = snap.attemptsLength;
    s.winner = null;
    Darteko.haptic.medium();
    this.render();
  },

  // ---------- RENDER ----------
  render() {
    const s = this.state;
    if (!s) return;

    // Mevcut hedef
    const targetEl = document.getElementById('killer-target-value');
    const playerEl = document.getElementById('killer-target-player');
    if (s.isFirstThrow) {
      targetEl.textContent = '—';
      playerEl.textContent = `İlk atış: ${s.players[s.currentIdx].name}`;
    } else {
      targetEl.textContent = s.currentTarget;
      playerEl.textContent = `Sıra: ${s.players[s.currentIdx].name} — en az ${s.currentTarget} atmalı`;
    }

    // Oyuncu listesi (sırayla)
    const playersHtml = s.players.map((p, i) => {
      const isNext = i === s.currentIdx && !p.eliminated && !s.winner;
      const lives = [0, 1, 2].map(k =>
        `<div class="killer-life ${k >= p.lives ? 'lost' : ''}"></div>`
      ).join('');
      return `
        <div class="killer-player ${p.eliminated ? 'eliminated' : ''} ${isNext ? 'next' : ''}">
          <div class="killer-player-info">
            <span class="killer-order">${i + 1}</span>
            <span>${p.name}</span>
          </div>
          <div class="killer-lives">${lives}</div>
        </div>
      `;
    }).join('');
    document.getElementById('killer-players').innerHTML = playersHtml;

    // Atış geçmişi
    const historyHtml = [...s.attempts].reverse().map(a => {
      let cls = 'killer-history-item';
      if (a.lostLife) cls += ' lost';
      return `
        <div class="${cls}">
          <span class="killer-history-name">${a.name}</span>
          <span class="killer-history-score">${a.score}</span>
        </div>
      `;
    }).join('');
    const histEl = document.getElementById('killer-history');
    if (histEl) {
      histEl.innerHTML = s.attempts.length === 0
        ? '<div class="text-muted text-center" style="padding:12px; font-size:13px;">Henüz atış yok</div>'
        : historyHtml;
    }
  },

  // ---------- YENİ OYUN ----------
  newGame() {
    // Aynı oyuncularla yeni shuffle ile başlat
    if (!this.state) return;
    const names = this.state.players.map(p => p.name);
    const ordered = Darteko.random.shuffle(names);
    this.state = {
      players: ordered.map((name, i) => ({
        name,
        order: i,
        lives: 3,
        eliminated: false,
        attempts: []
      })),
      currentIdx: 0,
      currentTarget: 0,
      isFirstThrow: true,
      history: [],
      winner: null,
      attempts: []
    };
    this.render();
    Darteko.toast.show('Yeni oyun — sıra yeniden karıştı');
  },

  backToSetup() {
    this.state = null;
    Darteko.screen.show('screen-killer-setup');
  }
};
