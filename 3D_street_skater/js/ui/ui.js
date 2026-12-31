/* =========================================================
   User interface (Arabic, RTL) — main menu, chapter & level
   selection, shop, wardrobe, settings, statistics, HUD and
   in-game overlays.
   ========================================================= */
(function () {
  const U = PK.U, S = PK.Save;
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Number(n).toLocaleString('en-US');

  const UI = (PK.UI = {
    cur: 'menu',
    store: { shop: { cat: 'vehicles', sel: null }, wardrobe: { cat: 'hoodie', sel: null } },

    init() {
      document.querySelectorAll('[data-go]').forEach((b) =>
        b.addEventListener('click', () => this.go(b.dataset.go))
      );
      document.querySelectorAll('[data-back]').forEach((b) =>
        b.addEventListener('click', () => { PK.Audio.play('click'); this.show(b.dataset.back || 'menu'); })
      );
      // hero preview on main menu
      PK.Preview.add($('hero-canvas'), { mode: 'hero', getEquip: () => S.data.equipped, getVehicle: () => null });
      this.makeStore('shop');
      this.makeStore('wardrobe');
      this.bindSettings();
      this.bindHud();
      this.bindOverlays();
      this.applyTouch();
      let rz = 0;
      window.addEventListener('resize', () => { this.applyTouch(); clearTimeout(rz); rz = setTimeout(() => this.redrawPreviews(), 150); });
      window.addEventListener('orientationchange', () => setTimeout(() => { this.applyTouch(); this.redrawPreviews(); }, 250));
      // if the first tap is a real touch, make sure the buttons are on
      window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !this.sawTouch) { this.sawTouch = true; this.applyTouch(); } }, true);
      this.show('menu');
    },

    // --------------------------------------------------------
    // Navigation
    // --------------------------------------------------------
    show(id) {
      if (id !== 'game' && PK.Game.state !== 'menu') PK.Save.save();
      document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === 'scr-' + id));
      this.cur = id;
      document.body.classList.toggle('in-game', id === 'game');
      if (id !== 'game') {
        this.hideOverlays();
        if (PK.Game.state !== 'menu') {
          PK.Game.state = 'menu';
          PK.Game.L = null;
        }
        PK.Audio.playMusic('menu');
      }
      if (id === 'chapters') this.buildChapters();
      if (id === 'shop') this.renderStore('shop');
      if (id === 'wardrobe') this.renderStore('wardrobe');
      if (id === 'stats') this.buildStats();
      if (id === 'settings') this.syncSettings();
      this.refreshCoins();
    },
    go(name) {
      PK.Audio.play('click');
      if (name === 'play') {
        const n = this.nextPlayable();
        PK.Game.startLevel(n.c, n.l);
      } else this.show(name);
    },
    nextPlayable() {
      for (let c = 1; c <= PK.Chapters.length; c++)
        for (let l = 1; l <= 10; l++) if (S.levelUnlocked(c, l) && !S.result(c, l)) return { c, l };
      const last = S.data.last || { ch: 1, lv: 1 };
      return { c: last.ch, l: last.lv };
    },
    refreshCoins() {
      document.querySelectorAll('.coins-val').forEach((e) => (e.textContent = fmt(S.data.coins)));
    },
    toast(msg, kind) {
      const t = $('toast');
      t.textContent = msg;
      t.className = 'toast show ' + (kind || '');
      clearTimeout(this._tt);
      this._tt = setTimeout(() => (t.className = 'toast'), 2200);
    },
    nextView() {
      PK.Stage.setView(PK.Stage.view + 1);
      PK.Audio.play('tab');
      this.toast('🎥 ' + ['من خلف اللاعب', 'من أمام اللاعب', 'من الجانب'][PK.Stage.view]);
      this.syncSettings();
    },
    onKey(a) {
      if (a === 'pause' && (PK.Game.state === 'playing')) return this.pause();
      if (a === 'pause' && PK.Game.state === 'paused') return this.resume();
      if (a === 'view' && PK.Game.state === 'playing') return this.nextView();
      if (a === 'swap' && PK.Game.state === 'playing') return PK.Game.nextVehicle();
      if (a === 'confirm' || a === 'jump') {
        const ov = document.querySelector('.overlay.show .btn-primary');
        if (ov && PK.Game.state !== 'playing') {
          if (a === 'jump' && !$('ov-fail').classList.contains('show')) return;
          ov.click();
        }
      }
    },

    // --------------------------------------------------------
    // Chapters & levels
    // --------------------------------------------------------
    buildChapters() {
      const grid = $('chapter-grid');
      grid.innerHTML = '';
      PK.Chapters.forEach((ch) => {
        const unlocked = S.chapterUnlocked(ch.id);
        const prog = S.chapterProgress(ch.id);
        const card = U.h('button', 'chapter-card' + (unlocked ? '' : ' locked'));
        card.innerHTML = `
          <canvas class="ch-prev"></canvas>
          <div class="ch-num">الفصل ${ch.id}</div>
          <div class="ch-info">
            <h3>${ch.name}</h3>
            <p>${ch.sub}</p>
            <div class="bar"><i style="width:${prog * 10}%"></i></div>
            <div class="ch-meta"><span>${prog}/10 مستويات</span><span class="gold">★ ${S.chapterStars(ch.id)}/30</span></div>
          </div>
          ${unlocked ? '' : '<div class="lock"><span>🔒</span><small>أكمل الفصل السابق لفتحه</small></div>'}`;
        grid.appendChild(card);
        requestAnimationFrame(() => PK.Env.drawPreview(card.querySelector('canvas'), ch));
        card.addEventListener('click', () => {
          if (!unlocked) { PK.Audio.play('error'); this.toast('هذا الفصل مقفل 🔒 أكمل المستوى 10 من الفصل السابق'); return; }
          PK.Audio.play('click');
          PK.Game.menuCh = ch.id;
          this.buildLevels(ch.id);
          this.show('levels');
        });
      });
    },
    /** Chapter pictures and shop icons are drawn once, so draw them again at the new size. */
    redrawPreviews() {
      if (this.cur === 'chapters') document.querySelectorAll('#chapter-grid .ch-prev').forEach((cv, i) => PK.Env.drawPreview(cv, PK.Chapters[i]));
      if (this.cur === 'levels') PK.Env.drawPreview($('levels-banner'), PK.Chapters[this.levelsCh - 1]);
      if (this.cur === 'shop' || this.cur === 'wardrobe') this.renderStore(this.cur);
    },
    buildLevels(c) {
      const ch = PK.Chapters[c - 1];
      this.levelsCh = c;
      $('levels-title').textContent = 'الفصل ' + c + ': ' + ch.name;
      $('levels-desc').textContent = ch.desc;
      PK.Env.drawPreview($('levels-banner'), ch);
      const grid = $('level-grid');
      grid.innerHTML = '';
      for (let l = 1; l <= 10; l++) {
        const un = S.levelUnlocked(c, l), r = S.result(c, l);
        const def = PK.Levels.get(c, l);
        const b = U.h('button', 'level-btn' + (un ? '' : ' locked') + (r ? ' done' : '') + (l === 10 ? ' finale' : ''));
        b.innerHTML = `<span class="lv-n">${un ? l : '🔒'}</span>
          <span class="lv-name">${def.name}</span>
          <span class="lv-diff">${PK.Levels.difficulty(l)}</span>
          <span class="lv-stars">${r ? U.stars(r.stars) : '☆☆☆'}</span>
          ${r ? `<span class="lv-time">⏱ ${U.fmtTime(r.time)}</span>` : ''}`;
        b.addEventListener('click', () => {
          if (!un) { PK.Audio.play('error'); this.toast('أكمل المستوى السابق أولاً'); return; }
          PK.Audio.play('click');
          PK.Game.startLevel(c, l);
        });
        grid.appendChild(b);
      }
    },

    // --------------------------------------------------------
    // Shop & wardrobe (same component, two modes)
    // --------------------------------------------------------
    makeStore(mode) {
      const root = $(mode + '-body');
      root.innerHTML = `
        <div class="store">
          <aside class="store-preview panel">
            <div class="pv-wrap"><canvas class="pv"></canvas><div class="pv-label"></div></div>
            <div class="sel-info">
              <h3 class="sel-name">اختر عنصراً</h3>
              <p class="sel-desc"></p>
              <div class="sel-stats"></div>
              <div class="sel-actions"></div>
            </div>
          </aside>
          <section class="store-main">
            <div class="tabs"></div>
            <div class="item-grid"></div>
          </section>
        </div>`;
      const st = this.store[mode];
      st.root = root;
      st.pv = PK.Preview.add(root.querySelector('.pv'), {
        mode: 'cycle',
        getEquip: () => this.previewEquip(mode),
        getVehicle: () => {
          const sel = PK.Items.get(st.sel);
          if (sel && sel.slot === 'vehicle') return sel;
          return null;
        },
        onLabel: (l) => {
          const el = root.querySelector('.pv-label');
          if (el.textContent !== l) el.textContent = l;
        },
      });
    },
    previewEquip(mode) {
      const st = this.store[mode];
      const eq = Object.assign({}, S.data.equipped);
      const it = PK.Items.get(st.sel);
      if (it && it.slot !== 'vehicle') eq[it.slot] = it.id;
      return eq;
    },
    renderStore(mode) {
      const st = this.store[mode];
      const root = st.root;
      const tabs = root.querySelector('.tabs');
      tabs.innerHTML = '';
      PK.Items.categories.forEach((cat) => {
        const items = PK.Items.list.filter((i) => i.cat === cat.id && (mode === 'shop' || S.owns(i.id)));
        if (mode === 'wardrobe' && !items.length) return;
        const owned = PK.Items.list.filter((i) => i.cat === cat.id && S.owns(i.id)).length;
        const total = PK.Items.list.filter((i) => i.cat === cat.id).length;
        const b = U.h('button', 'tab' + (st.cat === cat.id ? ' active' : ''), `<span>${cat.icon}</span> ${cat.name} <small>${owned}/${total}</small>`);
        b.addEventListener('click', () => { PK.Audio.play('tab'); st.cat = cat.id; this.renderStore(mode); });
        tabs.appendChild(b);
      });
      if (mode === 'wardrobe' && !PK.Items.list.some((i) => i.cat === st.cat && S.owns(i.id))) st.cat = 'hoodie';

      const grid = root.querySelector('.item-grid');
      grid.innerHTML = '';
      const items = PK.Items.list.filter((i) => i.cat === st.cat && (mode === 'shop' || S.owns(i.id)));
      if (!items.length) grid.innerHTML = '<p class="empty">لا توجد عناصر هنا بعد — زر المتجر!</p>';
      items.forEach((it) => {
        const own = S.owns(it.id), eq = S.data.equipped[it.slot] === it.id;
        const b = U.h('button', 'item-card' + (st.sel === it.id ? ' sel' : '') + (eq ? ' equipped' : '') + (!own && S.data.coins < it.price ? ' poor' : ''));
        b.innerHTML = `<canvas class="ic"></canvas>
          <span class="it-name">${it.name}</span>
          <span class="it-price">${eq ? '✓ مُرتدى' : own ? 'مملوك' : '<i class="coin-ico"></i> ' + fmt(it.price)}</span>
          ${it.tier ? `<span class="tier t${it.tier}">${['', 'أساسي', 'احترافي', 'فاخر'][it.tier]}</span>` : ''}`;
        b.addEventListener('click', () => { PK.Audio.play('tab'); st.sel = it.id; this.renderStore(mode); });
        grid.appendChild(b);
        requestAnimationFrame(() => PK.Icons.draw(b.querySelector('canvas'), it));
      });
      if (!st.sel || !PK.Items.get(st.sel) || PK.Items.get(st.sel).cat !== st.cat) {
        st.sel = (items.find((i) => S.data.equipped[i.slot] === i.id) || items[0] || {}).id || null;
        if (st.sel) return this.renderStore(mode);
      }
      this.renderSel(mode);
      this.refreshCoins();
    },
    renderSel(mode) {
      const st = this.store[mode], root = st.root;
      const it = PK.Items.get(st.sel);
      const nm = root.querySelector('.sel-name'), ds = root.querySelector('.sel-desc'), sts = root.querySelector('.sel-stats'), act = root.querySelector('.sel-actions');
      act.innerHTML = ''; sts.innerHTML = '';
      if (!it) { nm.textContent = 'اختر عنصراً'; ds.textContent = ''; return; }
      nm.textContent = it.name;
      const catName = PK.Items.categories.find((c) => c.id === it.cat).name;
      if (it.slot === 'vehicle') {
        ds.textContent = it.desc + ' — اضغط E (أو زر ' + (it.icon || PK.Items.kindIcon[it.kind]) + ') أثناء اللعب للركوب.';
        const bar = (label, v, max) => `<div class="stat"><span>${label}</span><div class="bar"><i style="width:${Math.round((v / max) * 100)}%"></i></div></div>`;
        sts.innerHTML = bar('السرعة', it.speed - 1, 0.8) + bar('مغناطيس العملات', it.magnet, 240) + bar('القفز', it.jump - 0.9, 0.24);
      } else {
        ds.textContent = 'الفئة: ' + catName + (S.owns(it.id) ? ' — مملوك، اضغط للارتداء.' : ' — جرّبه على الشخصية قبل الشراء.');
      }
      const own = S.owns(it.id), eq = S.data.equipped[it.slot] === it.id;
      const btn = (txt, cls, fn) => { const b = U.h('button', 'btn ' + cls, txt); b.addEventListener('click', fn); act.appendChild(b); return b; };
      if (!own) {
        const can = S.data.coins >= it.price;
        const b = btn(`شراء <i class="coin-ico"></i> ${fmt(it.price)}`, 'btn-primary', () => this.buy(it, mode));
        if (!can) {
          b.classList.add('disabled');
          const need = U.h('p', 'need', `تحتاج ${fmt(it.price - S.data.coins)} عملة إضافية — اجمعها في المستويات!`);
          act.appendChild(need);
        }
      } else if (!eq) {
        btn(it.slot === 'vehicle' ? 'استخدام المركبة' : 'ارتداء', 'btn-primary', () => { PK.Audio.play('click'); S.equip(it.slot, it.id); this.renderStore(mode); this.toast('تم التجهيز ✓', 'ok'); });
      } else {
        btn('✓ مُجهّز حالياً', 'btn-ghost', () => {});
        if (PK.Items.optional[it.slot]) btn('خلع', 'btn', () => { PK.Audio.play('click'); S.equip(it.slot, null); this.renderStore(mode); });
      }
    },
    buy(it, mode) {
      if (S.data.coins < it.price) {
        PK.Audio.play('error');
        this.toast('عملاتك غير كافية 🪙');
        return;
      }
      if (S.buy(it)) {
        S.equip(it.slot, it.id);
        PK.Audio.play('buy');
        this.toast('تم الشراء والتجهيز: ' + it.name + ' 🎉', 'ok');
        const pill = document.querySelector('#scr-' + mode + ' .coin-pill');
        if (pill) { pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump'); }
        this.renderStore(mode);
      }
    },

    // --------------------------------------------------------
    // Settings & stats
    // --------------------------------------------------------
    bindSettings() {
      const s = () => S.data.settings;
      $('set-music').addEventListener('input', (e) => { s().music = +e.target.value / 100; PK.Audio.apply(); S.save(); this.syncSettings(); });
      $('set-sfx').addEventListener('input', (e) => { s().sfx = +e.target.value / 100; PK.Audio.apply(); S.save(); this.syncSettings(); });
      $('set-sfx').addEventListener('change', () => PK.Audio.play('coin'));
      $('set-mute').addEventListener('change', (e) => { s().muted = e.target.checked; PK.Audio.apply(); S.save(); this.syncSettings(); });
      $('set-shake').addEventListener('change', (e) => { s().shake = e.target.checked; S.save(); });
      $('set-touch').addEventListener('change', (e) => { s().touch = e.target.value; S.save(); this.applyTouch(); });
      $('set-quality').addEventListener('change', (e) => { s().quality = e.target.value; S.save(); PK.Stage.setQuality(s().quality); });
      $('set-view').addEventListener('change', (e) => { PK.Stage.setView(+e.target.value); });
      $('set-reset').addEventListener('click', () => {
        this.confirm('هل أنت متأكد من حذف كل التقدم والعملات والمشتريات؟ لا يمكن التراجع.', () => {
          S.reset();
          PK.Audio.apply();
          this.toast('تمت إعادة ضبط اللعبة');
          this.syncSettings();
          this.refreshCoins();
        });
      });
    },
    syncSettings() {
      const s = S.data.settings;
      $('set-music').value = Math.round(s.music * 100);
      $('set-sfx').value = Math.round(s.sfx * 100);
      $('set-music-v').textContent = Math.round(s.music * 100) + '%';
      $('set-sfx-v').textContent = Math.round(s.sfx * 100) + '%';
      $('set-mute').checked = s.muted;
      $('set-shake').checked = s.shake;
      $('set-touch').value = s.touch;
      $('set-quality').value = s.quality;
      $('set-view').value = s.view;
      $('hud-sound').textContent = s.muted ? '🔇' : '🔊';
    },
    isTouchDevice() {
      const mq = (q) => window.matchMedia && window.matchMedia(q).matches;
      const ua = navigator.userAgent || '';
      // phones/tablets: touch is the main input. Touchscreen laptops/PCs: buttons
      // appear only once the screen is actually touched.
      const ipadOS = /Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1;
      return mq('(pointer: coarse)') || /Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|Kindle/i.test(ua) || ipadOS || !!this.sawTouch;
    },
    applyTouch() {
      const m = S.data.settings.touch;
      const on = m === 'on' || (m === 'auto' && this.isTouchDevice());
      document.body.classList.toggle('touch', on);
      // device class for sizing: phone / tablet / pc
      const w = Math.min(window.innerWidth, window.innerHeight), W = Math.max(window.innerWidth, window.innerHeight);
      const dev = on && w < 600 ? 'phone' : on && W <= 1400 ? 'tablet' : 'pc';
      document.body.classList.remove('dev-phone', 'dev-tablet', 'dev-pc');
      document.body.classList.add('dev-' + dev);
      const fb = $('hud-full');
      if (fb) fb.style.display = (document.fullscreenEnabled || document.webkitFullscreenEnabled) ? '' : 'none';
    },
    goFull(auto) {
      const d = document, el = d.documentElement;
      const isFull = d.fullscreenElement || d.webkitFullscreenElement;
      try {
        if (isFull && !auto) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
        if (isFull) return;
        const req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (!req) return;
        const p = req.call(el, { navigationUI: 'hide' });
        const lock = () => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (_) {} };
        if (p && p.then) p.then(lock).catch(() => {}); else lock();
      } catch (_) {}
    },
    buildStats() {
      const st = S.data.stats;
      const h = Math.floor(st.time / 3600), m = Math.floor((st.time % 3600) / 60);
      const owned = S.data.owned.length, total = PK.Items.list.length;
      const cards = [
        ['🪙', 'رصيد العملات', fmt(S.data.coins)],
        ['💰', 'إجمالي العملات المكتسبة', fmt(st.coins)],
        ['🏁', 'المستويات المكتملة', st.levelsDone + ' / ' + PK.Chapters.length * 10],
        ['⭐', 'النجوم', S.totalStars() + ' / ' + PK.Chapters.length * 30],
        ['🦘', 'عدد القفزات', fmt(st.jumps)],
        ['💥', 'عدد السقطات', fmt(st.deaths)],
        ['🚩', 'نقاط الحفظ', fmt(st.checkpoints)],
        ['⏱', 'وقت اللعب', h + ' س ' + m + ' د'],
        ['🛍', 'العناصر المملوكة', owned + ' / ' + total],
        ['💸', 'العملات المنفقة', fmt(st.spent)],
      ];
      $('stats-grid').innerHTML = cards.map((c) => `<div class="stat-card"><span class="ico">${c[0]}</span><b>${c[2]}</b><small>${c[1]}</small></div>`).join('');
      $('stats-chapters').innerHTML = PK.Chapters.map((ch) => {
        const p = S.chapterProgress(ch.id);
        return `<div class="ch-row ${S.chapterUnlocked(ch.id) ? '' : 'locked'}"><span>${ch.name}</span><div class="bar"><i style="width:${p * 10}%"></i></div><small>${p}/10 · ★${S.chapterStars(ch.id)}</small></div>`;
      }).join('');
    },
    confirm(msg, yes) {
      $('confirm-msg').textContent = msg;
      $('ov-confirm').classList.add('show');
      $('confirm-yes').onclick = () => { $('ov-confirm').classList.remove('show'); PK.Audio.play('click'); yes(); };
      $('confirm-no').onclick = () => { $('ov-confirm').classList.remove('show'); PK.Audio.play('click'); };
    },

    // --------------------------------------------------------
    // In-game: HUD & overlays
    // --------------------------------------------------------
    enterGame(G) {
      this.show('game');
      $('hud-chapter').textContent = G.ch.name;
      $('hud-level').textContent = 'المستوى ' + G.lv + ' · ' + G.L.name;
      $('hud-total').textContent = G.L.totalCoins;
      this.vehicleButton(G);
      if (document.body.classList.contains('touch')) this.goFull(true);
      this.hideOverlays();
      this._hud = {};
      this.hud(G);
      this.syncSettings();
      this.levelIntro(G);
    },
    vehicleButton(G) {
      const v = G.vehicle;
      $('btn-interact').classList.toggle('dim', !v);
      $('btn-interact').innerHTML = (v ? v.icon || PK.Items.kindIcon[v.kind] : '🛹') + '<em>ركوب</em>';
    },
    levelIntro(G) {
      const el = $('level-intro');
      el.innerHTML = `<small>${G.ch.name} · المستوى ${G.lv}</small><b>${G.L.name}</b><span>${PK.Levels.difficulty(G.lv)}</span>`;
      el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    },
    hud(G) {
      const h = this._hud || (this._hud = {});
      const set = (id, v) => { if (h[id] !== v) { h[id] = v; $(id).textContent = v; } };
      set('hud-coins', G.coins);
      set('hud-time', U.fmtTime(G.time));
      set('hud-x2', G.x2 > 0 ? '×2 · ' + Math.ceil(G.x2) : '');
      const L = G.L;
      const p = U.clamp((G.player.x - L.startX) / (L.finish.x - L.startX), 0, 1);
      const pw = Math.round(p * 100) + '%';
      if (h.prog !== pw) { h.prog = pw; $('hud-prog').style.width = pw; $('hud-runner').style.left = 'calc(' + pw + ' - 10px)'; }
    },
    bindHud() {
      $('hud-pause').addEventListener('click', () => { PK.Audio.play('click'); this.pause(); });
      $('hud-full').addEventListener('click', () => this.goFull(false));
      $('hud-view').addEventListener('click', () => this.nextView());
      $('hud-garage').addEventListener('click', () => { PK.Audio.play('click'); this.garage(); });
      $('hud-sound').addEventListener('click', () => {
        S.data.settings.muted = !S.data.settings.muted;
        S.save(); PK.Audio.apply(); this.syncSettings();
      });
    },
    pause() {
      if (PK.Game.state !== 'playing') return;
      PK.Game.state = 'paused';
      PK.Input.clear();
      $('pause-info').textContent = PK.Game.ch.name + ' · المستوى ' + PK.Game.lv + ' — العملات: ' + (PK.Game.earned + PK.Game.giftCoins);
      $('ov-pause').classList.add('show');
    },
    /** The player's own vehicles, to change between in the middle of a level. */
    garage() {
      const G = PK.Game;
      if (G.state !== 'playing' && G.state !== 'paused') return;
      G.state = 'paused';
      PK.Input.clear();
      $('ov-pause').classList.remove('show');
      const grid = $('garage-grid'), all = G.ownVehicles();
      grid.innerHTML = all.length ? '' : '<p class="empty">لا تملك أي مركبة بعد — اشترِ واحدة من المتجر!</p>';
      all.forEach((it) => {
        const ok = G.canSwitch(it), on = G.vehicle === it;
        const b = U.h('button', 'item-card' + (on ? ' equipped' : '') + (ok ? '' : ' poor'), `<canvas class="ic"></canvas><span class="it-name">${it.name}</span><span class="it-price">${on ? '✓ الحالية' : ok ? 'اركب' : '🌊 ليس الآن'}</span>`);
        b.addEventListener('click', () => { if (G.switchVehicle(it)) this.resume(); });
        grid.appendChild(b);
        requestAnimationFrame(() => PK.Icons.draw(b.querySelector('canvas'), it));
      });
      $('ov-garage').classList.add('show');
    },
    resume() {
      if (PK.Game.state !== 'paused') return;
      $('ov-pause').classList.remove('show');
      $('ov-garage').classList.remove('show');
      PK.Input.clear();
      PK.Game.state = 'playing';
    },
    hideOverlays() {
      document.querySelectorAll('.overlay').forEach((o) => o.classList.remove('show'));
    },
    showFail(G) {
      const msgs = ['لا بأس، الأبطال يسقطون ثم ينهضون!', 'كدت تنجح! حاول مرة أخرى', 'ركّز على التوقيت', 'استخدم القفزة المزدوجة!', 'الانزلاق ينقذك من العوائق المنخفضة'];
      $('fail-msg').textContent = G.sank && !G.bestJetski() ? '🌊 اشترِ جت سكي من المتجر لتعبر البحر بسهولة!' : msgs[Math.floor(Math.random() * msgs.length)];
      $('fail-coins').textContent = G.earned + G.giftCoins > 0 ? '🪙 أُضيفت ' + fmt(G.earned + G.giftCoins) + ' من العملات التي جمعتها إلى رصيدك' : '';
      $('fail-cp').style.display = G.cpReached ? '' : 'none';
      $('fail-cp').classList.toggle('btn-primary', G.cpReached);
      $('fail-restart').classList.toggle('btn-primary', !G.cpReached);
      $('ov-fail').classList.add('show');
    },
    showComplete(r) {
      const ov = $('ov-complete');
      $('cmp-label').textContent = r.label;
      $('cmp-coins').textContent = r.coins + ' / ' + r.totalCoins;
      $('cmp-time').textContent = U.fmtTime(r.time) + (r.time <= r.par ? ' ⚡' : '');
      $('cmp-par').textContent = 'الوقت المثالي: ' + U.fmtTime(r.par);
      $('cmp-bonus').textContent = '+' + (r.base + r.starBonus + r.noDeath + r.gift);
      $('cmp-bonus-d').textContent = `إنهاء ${r.base}` + (r.starBonus ? ` · نجوم ${r.starBonus}` : '') + (r.noDeath ? ` · بدون سقوط ${r.noDeath}` : '') + (r.gift ? ` · 🎁 هدية ${fmt(r.gift)}` : '');
      $('cmp-total').textContent = '+' + r.total;
      const stars = ov.querySelectorAll('.big-stars i');
      stars.forEach((s, i) => {
        s.className = '';
        setTimeout(() => { if (i < r.stars) { s.className = 'on'; PK.Audio.play('star', i); } }, 350 + i * 300);
      });
      const nx = $('cmp-next');
      const lastCh = r.c >= PK.Chapters.length;
      if (r.l < 10) { nx.textContent = 'المستوى التالي ◀'; nx.style.display = ''; }
      else if (!lastCh) { nx.textContent = 'الفصل التالي: ' + PK.Chapters[r.c].name + ' ◀'; nx.style.display = ''; }
      else nx.style.display = 'none';
      nx.onclick = () => {
        PK.Audio.play('click');
        if (r.l < 10) PK.Game.startLevel(r.c, r.l + 1);
        else if (!lastCh) this.chapterUnlocked(r.c + 1);
      };
      ov.classList.add('show');
      this.refreshCoins();
      if (r.l === 10 && lastCh) this.toast('🏆 مبروك! أكملت كل الفصول — فصول جديدة قريباً!', 'ok');
    },
    chapterUnlocked(c) {
      this.hideOverlays();
      const ch = PK.Chapters[c - 1];
      PK.Game.menuCh = c;
      this.show('levels');
      this.buildLevels(c);
      $('unlock-name').textContent = ch.name;
      $('unlock-sub').textContent = ch.desc;
      $('ov-chapter').classList.add('show');
      PK.Audio.play('unlock');
      requestAnimationFrame(() => PK.Env.drawPreview($('unlock-canvas'), ch));
      $('unlock-go').onclick = () => { PK.Audio.play('click'); $('ov-chapter').classList.remove('show'); PK.Game.startLevel(c, 1); };
    },
    bindOverlays() {
      $('pause-resume').addEventListener('click', () => { PK.Audio.play('click'); this.resume(); });
      $('pause-garage').addEventListener('click', () => { PK.Audio.play('click'); this.garage(); });
      $('garage-close').addEventListener('click', () => { PK.Audio.play('click'); this.resume(); });
      $('pause-restart').addEventListener('click', () => { PK.Audio.play('click'); PK.Game.restart(); });
      $('pause-levels').addEventListener('click', () => { PK.Audio.play('click'); const c = PK.Game.c; this.buildLevels(c); this.show('levels'); });
      $('pause-menu').addEventListener('click', () => { PK.Audio.play('click'); this.show('menu'); });
      $('fail-cp').addEventListener('click', () => { PK.Audio.play('click'); PK.Game.respawnAtCheckpoint(); });
      $('fail-restart').addEventListener('click', () => { PK.Audio.play('click'); PK.Game.restart(); });
      $('fail-levels').addEventListener('click', () => { PK.Audio.play('click'); const c = PK.Game.c; this.buildLevels(c); this.show('levels'); });
      $('cmp-replay').addEventListener('click', () => { PK.Audio.play('click'); PK.Game.restart(); });
      $('cmp-levels').addEventListener('click', () => { PK.Audio.play('click'); const c = PK.Game.c; this.buildLevels(c); this.show('levels'); });
      $('cmp-shop').addEventListener('click', () => { PK.Audio.play('click'); this.show('shop'); });
    },
  });
})();
