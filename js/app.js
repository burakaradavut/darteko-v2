/* ==========================================================================
   DARTEKO V2 — Ana Router
   Oyun seçimi, ekran geçişleri, setup form'ların ayarlanması.
   ========================================================================== */

const App = {
  init() {
    // Ana menüye dön
    Darteko.screen.show('screen-home');

    // Oyun kartları için event'ler app HTML'de inline onclick olarak bağlı
    // ama burada da JS-only bağlantı yapabiliriz:
    this.bindEvents();

    // Cricket setup oyuncu sayısı değişimi
    this.refreshPlayerInputs('cricket');
    this.refreshPlayerInputs('c10');
    this.refreshPlayerInputs('x01');

    // X01 başlangıç seçimi: 301/501/701/custom radio
    this.wireX01StartSelector();
  },

  bindEvents() {
    // Tema toggle
    const themeBtn = document.querySelector('.theme-toggle');
    if (themeBtn) themeBtn.onclick = () => Darteko.theme.toggle();

    // Cricket player count değişince input alanlarını yenile
    const ccount = document.getElementById('cricket-player-count');
    if (ccount) ccount.onchange = () => this.refreshPlayerInputs('cricket');

    // Cricket 10 player count
    const c10count = document.getElementById('c10-player-count');
    if (c10count) c10count.onchange = () => this.refreshPlayerInputs('c10');

    // X01 player count
    const xcount = document.getElementById('x01-player-count');
    if (xcount) xcount.onchange = () => this.refreshPlayerInputs('x01');
  },

  // ---------- NAVİGASYON ----------
  goHome() {
    Darteko.screen.show('screen-home');
  },

  openGame(game) {
    Darteko.haptic.light();
    if (game === 'cricket') {
      this.refreshPlayerInputs('cricket');
      Darteko.screen.show('screen-cricket-setup');
    } else if (game === 'cricket10') {
      this.refreshPlayerInputs('c10');
      Darteko.screen.show('screen-c10-setup');
    } else if (game === 'x01') {
      this.refreshPlayerInputs('x01');
      Darteko.screen.show('screen-x01-setup');
    } else if (game === 'killer') {
      Darteko.screen.show('screen-killer-setup');
    }
  },

  // ---------- OYUNCU GİRİŞLERİ ----------
  refreshPlayerInputs(game) {
    const sel = document.getElementById(`${game}-player-count`);
    if (!sel) return;
    const count = parseInt(sel.value, 10);
    Darteko.players.renderInputs(`${game}-pnames-container`, count, `${game}-pname`);
  },

  // ---------- X01 BAŞLANGIÇ SEÇİCİ ----------
  wireX01StartSelector() {
    document.querySelectorAll('.x01-start-preset').forEach(btn => {
      btn.onclick = () => {
        const val = btn.dataset.val;
        document.getElementById('x01-start').value = val;
        document.querySelectorAll('.x01-start-preset').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        Darteko.haptic.light();
      };
    });
  }
};

// DOM hazır olduğunda başlat
document.addEventListener('DOMContentLoaded', () => {
  // Önce shared.js içindeki tema init zaten çalışmış olur
  App.init();
});
