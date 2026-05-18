/* ==========================================================================
   DARTEKO V2 — X01 OYUNU (301 / 501 / 701 / Custom)
   3 zorluk: Straight in/out, Straight in & Double out, Double in & Double out
   Ok-bazlı giriş (her ok ayrı). Triple/Double modifier'ı. Auto-bust kontrolü.
   ========================================================================== */

const X01 = {
  state: null,

  // ---------- KURULUM ----------
  setupSubmit() {
    const count = parseInt(document.getElementById('x01-player-count').value, 10);
    const players = Darteko.players.fromInputs('x01-pname', count);

    const startVal = parseInt(document.getElementById('x01-start').value, 10);
    const difficulty = document.querySelector('input[name="x01-diff"]:checked').value;

    // Zorluk: straight-out, double-out, double-in-out
    let doubleIn = false, doubleOut = false;
    if (difficulty === 'double-out') doubleOut = true;
    if (difficulty === 'double-in-out') { doubleIn = true; doubleOut = true; }

    if (!startVal || startVal < 2 || startVal > 9999) {
      Darteko.toast.show('Geçerli bir başlangıç skoru gir (2-9999)');
      return;
    }

    this.state = {
      config: { start: startVal, doubleIn, doubleOut, difficulty },
      players: players.map(p => ({
        name: p.name,
        remaining: startVal,
        startRemaining: startVal,
        totalDarts: 0,
        totalScored: 0, // ortalamalarda kullanılır
        turns: 0,
        doubleInOpen: !doubleIn, // double-in yoksa zaten açık sayılır
        bestTurn: 0,
        worstTurn: null, // sadece tam turlar (3 ok) baz alınır
        turnsLog: [],    // her tam turun toplam skoru
        checkouts: []
      })),
      currentIdx: 0,
      currentDarts: [], // sırası olan oyuncunun aktif ok girişleri
      turnStart: { remaining: startVal, doubleInOpen: !doubleIn }, // mevcut tur başlangıç snapshot'ı
      modifier: 1, // 1=Single, 2=Double, 3=Triple, 0=Miss
      history: [], // undo log: her giriş = dart bilgisi + snapshot
      winner: null
    };

    Darteko.screen.show('screen-x01-game');
    this.render();
  },

  // ---------- ATIŞ GİRİŞİ ----------
  hitTarget(target) {
    const s = this.state;
    if (!s || s.winner) return;
    if (s.currentDarts.length >= 3) {
      Darteko.toast.show('Tur doldu, sıraya geç');
      return;
    }

    let mod = s.modifier;
    let actualMod = mod;
    let value;

    // Bull özel: target=25, single bull = 25, double bull = 50 (mod=2)
    // Triple bull yok — uygulanırsa tek bull olarak değerlendir
    if (target === 25) {
      if (mod === 3) { actualMod = 2; value = 50; } // T yerine 50 say
      else if (mod === 2) value = 50;
      else value = 25;
    } else if (mod === 0) {
      // Miss
      value = 0;
      actualMod = 0;
    } else {
      value = target * mod;
    }

    this.applyDart({ target, mod: actualMod, value });
    // Modifier kullanıcı değiştirene kadar korunur (Triple seçtiyse arka arkaya tap = T20, T19...)
    this.render();
  },

  pressMiss() {
    const s = this.state;
    if (!s || s.winner) return;
    if (s.currentDarts.length >= 3) return;
    this.applyDart({ target: 0, mod: 0, value: 0, miss: true });
    this.render();
  },

  // Tur içinde kalan okları es geç
  pressPass() {
    const s = this.state;
    if (!s || s.winner) return;
    while (s.currentDarts.length < 3) {
      this.applyDart({ target: 0, mod: 0, value: 0, miss: true, passed: true });
    }
    this.render();
  },

  // ---------- DART UYGULAMA ----------
  applyDart(dart) {
    const s = this.state;
    const player = s.players[s.currentIdx];

    // Snapshot al (undo için)
    const snapshot = {
      pIdx: s.currentIdx,
      remaining: player.remaining,
      totalDarts: player.totalDarts,
      totalScored: player.totalScored,
      doubleInOpen: player.doubleInOpen,
      turns: player.turns,
      currentDarts: [...s.currentDarts],
      turnStart: { ...s.turnStart }
    };

    let scored = dart.value;

    // Double-in kontrolü
    if (!player.doubleInOpen) {
      if (dart.mod === 2) {
        player.doubleInOpen = true;
      } else {
        scored = 0; // double açılmamış, dart sayılmaz
      }
    }

    s.currentDarts.push({ ...dart, scored });
    player.totalDarts++;
    player.remaining -= scored;
    if (player.doubleInOpen) player.totalScored += scored;

    let bust = false;
    let won = false;

    if (player.remaining < 0) {
      bust = true;
    } else if (player.remaining === 0) {
      // Double-out kontrolü
      if (s.config.doubleOut) {
        if (dart.mod === 2) won = true;
        else bust = true;
      } else {
        won = true;
      }
    } else if (s.config.doubleOut && player.remaining === 1) {
      // 1 ile bitirilemez (double gerekli)
      bust = true;
    }

    s.history.push({ snapshot, bust, won });

    if (won) {
      this.declareWin();
      return;
    }

    if (bust) {
      this.handleBust();
      return;
    }

    // 3 ok girildiyse turu kapat ve sıraya geç
    if (s.currentDarts.length >= 3) {
      this.finalizeTurnAndAdvance();
    }
  },

  // ---------- BUST İŞLEME ----------
  handleBust() {
    const s = this.state;
    const player = s.players[s.currentIdx];

    // Tur başına döndür: remaining'i geri yükle
    player.remaining = s.turnStart.remaining;
    player.doubleInOpen = s.turnStart.doubleInOpen;
    // Skor istatistiğini (totalScored) düzelt: bu tur boyunca eklenen scored'ları çıkar
    let turnScored = 0;
    s.currentDarts.forEach(d => { turnScored += d.scored; });
    player.totalScored -= turnScored;

    s.currentDarts = []; // tur sıfırlanır
    Darteko.haptic.error();
    Darteko.toast.show('BUST — turu kaybettin');

    this.advancePlayer();
  },

  // ---------- TUR BİTİMİ (3 OK SONRASI) ----------
  finalizeTurnAndAdvance() {
    const s = this.state;
    const player = s.players[s.currentIdx];
    player.turns++;
    const turnTotal = s.currentDarts.reduce((a, d) => a + d.scored, 0);
    player.turnsLog.push(turnTotal);
    if (turnTotal > player.bestTurn) player.bestTurn = turnTotal;
    if (player.worstTurn === null || turnTotal < player.worstTurn) player.worstTurn = turnTotal;
    this.advancePlayer();
  },

  advancePlayer() {
    const s = this.state;
    s.currentIdx = (s.currentIdx + 1) % s.players.length;
    s.currentDarts = [];
    s.turnStart = {
      remaining: s.players[s.currentIdx].remaining,
      doubleInOpen: s.players[s.currentIdx].doubleInOpen
    };
    s.modifier = 1;
  },

  // ---------- KAZANMA ----------
  declareWin() {
    const s = this.state;
    const winner = s.players[s.currentIdx];
    s.winner = winner;
    winner.checkouts.push(s.config.start);

    // ---- Highlights: en yüksek tur, en düşük tur (3 ok), genel ortalama ----
    let bestTurnGlobal = { val: 0, name: '—' };
    let worstTurnGlobal = { val: null, name: '—' };
    s.players.forEach(p => {
      if (p.bestTurn > bestTurnGlobal.val) bestTurnGlobal = { val: p.bestTurn, name: p.name };
      if (p.worstTurn !== null && (worstTurnGlobal.val === null || p.worstTurn < worstTurnGlobal.val)) {
        worstTurnGlobal = { val: p.worstTurn, name: p.name };
      }
    });

    const highlights = [
      { label: 'En yüksek tur (3 ok)', value: bestTurnGlobal.val || '—', detail: bestTurnGlobal.name },
      { label: 'En düşük tur (3 ok)', value: worstTurnGlobal.val !== null ? worstTurnGlobal.val : '—', detail: worstTurnGlobal.name }
    ];

    // ---- Leaderboard: kazanan en başta, sonra kalan skor en az olan üstte ----
    const sorted = [...s.players].sort((a, b) => {
      if (a === winner) return -1;
      if (b === winner) return 1;
      return a.remaining - b.remaining; // kalan skoru az olan üstte (daha iyi)
    });
    const leaderboard = sorted.map(p => {
      const avg = p.totalDarts > 0 ? (p.totalScored / p.totalDarts).toFixed(1) : '—';
      return {
        name: p.name,
        score: p === winner ? '0' : String(p.remaining),
        meta: `${p.totalDarts} ok · ort ${avg}${p.bestTurn ? ` · en iyi ${p.bestTurn}` : ''}`
      };
    });

    Darteko.overlay.show({
      winner: winner.name,
      leaderboard,
      highlights,
      showGif: false, // X01 için gif yok (cricket'e özel)
      onClose: () => {}
    });
  },

  // ---------- UNDO ----------
  undo() {
    const s = this.state;
    if (!s || s.history.length === 0) {
      Darteko.toast.show('Geri alınacak ok yok');
      return;
    }
    const last = s.history.pop();
    const snap = last.snapshot;
    const player = s.players[snap.pIdx];
    player.remaining = snap.remaining;
    player.totalDarts = snap.totalDarts;
    player.totalScored = snap.totalScored;
    player.doubleInOpen = snap.doubleInOpen;
    player.turns = snap.turns;
    s.currentIdx = snap.pIdx;
    s.currentDarts = [...snap.currentDarts];
    s.turnStart = { ...snap.turnStart };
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

  // ---------- RENDER ----------
  render() {
    const s = this.state;
    if (!s) return;

    // Oyuncu listesi
    const playersHtml = s.players.map((p, i) => {
      const isCur = i === s.currentIdx;
      const avg = p.totalDarts > 0 ? (p.totalScored / p.totalDarts).toFixed(1) : '—';
      return `
        <div class="x01-player-row ${isCur ? 'current' : ''}">
          <div>
            <div class="x01-player-name">
              <span class="dot"></span>
              <span>${p.name}</span>
            </div>
            <div class="x01-meta">Ort: ${avg} · Tur: ${p.turns} · En iyi: ${p.bestTurn}</div>
          </div>
          <div class="x01-player-score">${p.remaining}</div>
        </div>
      `;
    }).join('');
    document.getElementById('x01-players').innerHTML = playersHtml;

    // Mevcut tur okları (3 chip)
    const dartsHtml = [0, 1, 2].map(i => {
      const d = s.currentDarts[i];
      if (!d) return `<div class="x01-dart-chip empty">—</div>`;
      const lbl = this.dartLabel(d);
      return `<div class="x01-dart-chip hit">${lbl}</div>`;
    }).join('');
    const turnTotal = s.currentDarts.reduce((a, d) => a + d.scored, 0);
    document.getElementById('x01-darts').innerHTML = dartsHtml;
    document.getElementById('x01-turn-total').textContent = turnTotal;

    // Modifier butonları
    document.querySelectorAll('#x01-modifiers .mod-btn').forEach(b => {
      const m = parseInt(b.dataset.mod, 10);
      b.classList.toggle('active', m === s.modifier);
    });

    // Keypad — tüm hedefler
    this.renderKeypad();
  },

  dartLabel(d) {
    if (d.miss) return d.passed ? 'P' : '0';
    if (d.target === 25) return d.mod === 2 ? '50' : '25';
    if (d.mod === 1) return String(d.target);
    if (d.mod === 2) return 'D' + d.target;
    if (d.mod === 3) return 'T' + d.target;
    return String(d.value);
  },

  renderKeypad() {
    const pad = document.getElementById('x01-keypad');
    if (!pad) return;
    let html = '';
    // 1-20 (4 satır × 5 sütun)
    for (let n = 1; n <= 20; n++) {
      html += `<button class="key" onclick="X01.hitTarget(${n})">${n}</button>`;
    }
    // Bull tek key — tüm alt satırı kaplar. S=25, D=50, T=50 olarak işler.
    html += `<button class="key bull" onclick="X01.hitTarget(25)" style="grid-column: 1 / -1; aspect-ratio: auto; padding: 14px; font-size: 14px;">BULL <span style="opacity:0.6; font-size:11px; margin-left:6px; font-weight:600;">S=25 · D=50</span></button>`;
    pad.innerHTML = html;
  },

  // ---------- YENİ OYUN ----------
  newGame() {
    if (!this.state) return;
    const config = this.state.config;
    this.state.players.forEach(p => {
      p.remaining = config.start;
      p.startRemaining = config.start;
      p.totalDarts = 0;
      p.totalScored = 0;
      p.turns = 0;
      p.doubleInOpen = !config.doubleIn;
      p.bestTurn = 0;
      p.worstTurn = null;
      p.turnsLog = [];
      p.checkouts = [];
    });
    this.state.currentIdx = 0;
    this.state.currentDarts = [];
    this.state.turnStart = { remaining: config.start, doubleInOpen: !config.doubleIn };
    this.state.modifier = 1;
    this.state.history = [];
    this.state.winner = null;
    this.render();
    Darteko.toast.show('Yeni oyun başladı');
  },

  backToSetup() {
    this.state = null;
    Darteko.screen.show('screen-x01-setup');
  }
};
