/* =========================================================
   Save system — progress, coins, items, settings (localStorage)
   ========================================================= */
(function () {
  const KEY = 'yassin_parkour_save_v1';

  function merge(a, b) {
    for (const k in b) {
      if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]);
      else a[k] = b[k];
    }
    return a;
  }

  const S = (PK.Save = {
    data: null,

    defaults() {
      return {
        coins: 100,
        owned: ['hoodie_classic', 'pants_black', 'shoes_classic', 'bag_black', 'gloves_black', 'phones_red'],
        equipped: {
          top: 'hoodie_classic',
          pants: 'pants_black',
          shoes: 'shoes_classic',
          cap: null,
          backpack: 'bag_black',
          glasses: null,
          gloves: 'gloves_black',
          wrist: null,
          phones: 'phones_red',
          vehicle: null,
        },
        levels: {}, // "c-l": {stars, time}
        settings: { music: 0.55, sfx: 0.8, muted: false, shake: true, touch: 'auto' },
        stats: { jumps: 0, deaths: 0, coins: 0, levelsDone: 0, time: 0, spent: 0, items: 0, checkpoints: 0 },
        last: { ch: 1, lv: 1 },
      };
    },

    load() {
      let d = null;
      try {
        const raw = localStorage.getItem(KEY);
        d = raw ? JSON.parse(raw) : null;
      } catch (e) {
        d = null;
      }
      this.data = merge(this.defaults(), d || {});
      return this.data;
    },
    save() {
      try {
        localStorage.setItem(KEY, JSON.stringify(this.data));
      } catch (e) {
        /* storage full or disabled */
      }
    },
    reset() {
      try {
        localStorage.removeItem(KEY);
      } catch (e) {}
      this.data = this.defaults();
      this.save();
    },

    lk: (c, l) => c + '-' + l,
    result(c, l) {
      return this.data.levels[this.lk(c, l)] || null;
    },
    chapterUnlocked(c) {
      if (c <= 1) return true;
      return !!this.result(c - 1, 10);
    },
    levelUnlocked(c, l) {
      if (!this.chapterUnlocked(c)) return false;
      if (l <= 1) return true;
      return !!this.result(c, l - 1);
    },
    chapterProgress(c) {
      let n = 0;
      for (let l = 1; l <= 10; l++) if (this.result(c, l)) n++;
      return n;
    },
    chapterStars(c) {
      let n = 0;
      for (let l = 1; l <= 10; l++) {
        const r = this.result(c, l);
        if (r) n += r.stars;
      }
      return n;
    },
    totalStars() {
      let n = 0;
      for (const k in this.data.levels) n += this.data.levels[k].stars;
      return n;
    },

    /** Records a completed level. Returns info about what got unlocked. */
    complete(c, l, stars, time, coinsEarned) {
      const k = this.lk(c, l);
      const prev = this.data.levels[k];
      const chapterWasUnlocked = this.chapterUnlocked(c + 1);
      this.data.levels[k] = {
        stars: Math.max(stars, prev ? prev.stars : 0),
        time: prev ? Math.min(prev.time, time) : time,
      };
      this.data.coins += coinsEarned;
      this.data.stats.coins += coinsEarned;
      if (!prev) this.data.stats.levelsDone++;
      this.save();
      return {
        first: !prev,
        newChapter: l === 10 && !chapterWasUnlocked && this.chapterUnlocked(c + 1),
      };
    },

    owns(id) {
      return this.data.owned.indexOf(id) >= 0;
    },
    buy(item) {
      if (this.owns(item.id) || this.data.coins < item.price) return false;
      this.data.coins -= item.price;
      this.data.owned.push(item.id);
      this.data.stats.spent += item.price;
      this.data.stats.items++;
      this.save();
      return true;
    },
    equip(slot, id) {
      this.data.equipped[slot] = id;
      this.save();
    },
  });

  S.load();
})();
