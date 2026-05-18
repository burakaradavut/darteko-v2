/* ==========================================================================
   DARTEKO V2 — Ortak Yardımcı Fonksiyonlar
   Tema yönetimi, ekran geçişleri, localStorage, random shuffle, toast.
   ========================================================================== */

const Darteko = {
  // ---------- TEMA YÖNETİMİ ----------
  theme: {
    init() {
      const saved = localStorage.getItem('darteko-theme');
      const system = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
      const theme = saved || system;
      document.documentElement.setAttribute('data-theme', theme);
      this.updateIcon(theme);
    },
    toggle() {
      const current = document.documentElement.getAttribute('data-theme');
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('darteko-theme', next);
      this.updateIcon(next);
      Darteko.haptic.light();
    },
    updateIcon(theme) {
      const btn = document.querySelector('.theme-toggle');
      if (btn) btn.textContent = theme === 'dark' ? '☀︎' : '☾';
    }
  },

  // ---------- EKRAN YÖNETİMİ ----------
  screen: {
    show(id) {
      document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
      const target = document.getElementById(id);
      if (target) {
        target.classList.add('active');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    current() {
      const s = document.querySelector('.screen.active');
      return s ? s.id : null;
    }
  },

  // ---------- DEPOLAMA (LocalStorage) ----------
  store: {
    get(key, fallback = null) {
      try {
        const raw = localStorage.getItem(`darteko-${key}`);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try {
        localStorage.setItem(`darteko-${key}`, JSON.stringify(value));
      } catch (e) { /* sessiz geç */ }
    },
    remove(key) {
      localStorage.removeItem(`darteko-${key}`);
    }
  },

  // ---------- ŞANS / RANDOM ----------
  random: {
    // Fisher-Yates shuffle — gerçek random sıra
    shuffle(arr) {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    pick(arr) {
      return arr[Math.floor(Math.random() * arr.length)];
    }
  },

  // ---------- DOKUNUMSAL GERİBİLDİRİM (Haptic) ----------
  haptic: {
    light()  { if (navigator.vibrate) navigator.vibrate(8); },
    medium() { if (navigator.vibrate) navigator.vibrate(15); },
    strong() { if (navigator.vibrate) navigator.vibrate([20, 30, 20]); },
    success(){ if (navigator.vibrate) navigator.vibrate([10, 50, 10, 50, 10]); },
    error()  { if (navigator.vibrate) navigator.vibrate([30, 50, 30]); }
  },

  // ---------- TOAST (Anlık bildirim) ----------
  toast: {
    el: null,
    timer: null,
    show(message, duration = 2000) {
      if (!this.el) {
        this.el = document.createElement('div');
        this.el.className = 'toast';
        document.body.appendChild(this.el);
      }
      this.el.textContent = message;
      this.el.classList.add('show');
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.el.classList.remove('show'), duration);
    }
  },

  // ---------- KAZANAN OVERLAY (LEADERBOARD + HIGHLIGHTS) ----------
  overlay: {
    show(opts) {
      const {
        winner,                   // string — kazanan ismi
        leaderboard = [],         // [{ name, score, meta }] — çoktan aza sıralı
        highlights = [],          // [{ label, value, detail }] — en yüksek/düşük tur vs.
        onClose,
        gif = 'assets/winner.gif',
        showGif = true
      } = opts;

      let overlay = document.getElementById('winOverlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'winOverlay';
        overlay.className = 'overlay';
        document.body.appendChild(overlay);
      }

      const medals = ['🥇', '🥈', '🥉'];
      const lbHtml = leaderboard.length === 0 ? '' : `
        <div class="overlay-section">
          <div class="overlay-section-title">Final Sıralama</div>
          <div class="leaderboard">
            ${leaderboard.map((row, i) => `
              <div class="lb-row ${i === 0 ? 'lb-winner' : ''}" style="animation-delay: ${0.1 + i * 0.06}s">
                <span class="lb-medal">${medals[i] || (i + 1)}</span>
                <span class="lb-name">${row.name}</span>
                <span class="lb-score">${row.score}</span>
                ${row.meta ? `<span class="lb-meta">${row.meta}</span>` : ''}
              </div>
            `).join('')}
          </div>
        </div>
      `;

      const hlHtml = highlights.length === 0 ? '' : `
        <div class="overlay-section">
          <div class="overlay-section-title">Maç Özeti</div>
          <div class="highlights">
            ${highlights.map(h => `
              <div class="hl-row">
                <span class="hl-label">${h.label}</span>
                <span class="hl-value">
                  <strong>${h.value}</strong>
                  ${h.detail ? `<small>${h.detail}</small>` : ''}
                </span>
              </div>
            `).join('')}
          </div>
        </div>
      `;

      overlay.innerHTML = `
        <div class="overlay-card">
          <div class="overlay-header">
            ${showGif ? `<img class="overlay-gif" src="${gif}" alt="kazanan" onerror="this.style.display='none'">` : ''}
            <div class="overlay-trophy">🏆</div>
            <div class="overlay-title">KAZANAN</div>
            <div class="overlay-winner">${winner}</div>
          </div>
          ${lbHtml}
          ${hlHtml}
          <button class="btn btn-primary mt-3" id="overlayCloseBtn">Tamam</button>
        </div>
      `;

      overlay.classList.add('active');
      document.getElementById('overlayCloseBtn').onclick = () => {
        overlay.classList.remove('active');
        if (onClose) onClose();
      };
      overlay.onclick = (e) => {
        if (e.target === overlay) {
          overlay.classList.remove('active');
          if (onClose) onClose();
        }
      };
      Darteko.haptic.success();
    }
  },

  // ---------- OYUNCU OLUŞTURMA ----------
  players: {
    fromInputs(prefix, count) {
      const list = [];
      for (let i = 0; i < count; i++) {
        const el = document.getElementById(`${prefix}-${i}`);
        const val = el ? el.value.trim() : '';
        list.push({
          name: val || `Oyuncu ${i + 1}`,
          id: i
        });
      }
      return list;
    },
    renderInputs(containerId, count, prefix = 'pname') {
      const c = document.getElementById(containerId);
      if (!c) return;
      let html = '';
      for (let i = 0; i < count; i++) {
        const saved = Darteko.store.get(`lastname-${prefix}-${i}`, '');
        html += `
          <div class="input-group">
            <input type="text" id="${prefix}-${i}" class="input"
                   placeholder="Oyuncu ${i + 1}"
                   value="${saved || 'Oyuncu ' + (i + 1)}"
                   maxlength="20">
          </div>
        `;
      }
      c.innerHTML = html;
      // Yazılan ismi hatırla
      for (let i = 0; i < count; i++) {
        const el = document.getElementById(`${prefix}-${i}`);
        if (el) el.addEventListener('blur', () => {
          Darteko.store.set(`lastname-${prefix}-${i}`, el.value.trim());
        });
      }
    }
  }
};

// Sayfa yüklenince temayı aç
document.addEventListener('DOMContentLoaded', () => {
  Darteko.theme.init();
});
