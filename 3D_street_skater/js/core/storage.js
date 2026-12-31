/* =========================================================
   Save system — progress, coins, items, settings (localStorage)
   ========================================================= */
(function () {
  const KEY = 'yassin_parkour3d_save_v1';
  const OLD_KEY = 'yassin_parkour_save_v1'; // first run: bring over progress from the 2D game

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
        levels: {}, // "c-l": {stars, time, v}
        gifts: {}, // "c-l": 1 once the golden gift of that level has been opened
        settings: { music: 0.55, sfx: 0.8, muted: false, shake: true, touch: 'auto', quality: 'auto', view: 0 },
        stats: { jumps: 0, deaths: 0, coins: 0, levelsDone: 0, time: 0, spent: 0, items: 0, checkpoints: 0 },
        last: { ch: 1, lv: 1 },
      };
    },

    load() {
      let d = null;
      try {
        const raw = localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY);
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
        localStorage.setItem(KEY, '{}'); // not removed, or the 2D save would be imported again
      } catch (e) {}
      this.data = this.defaults();
      this.save();
    },

    lk: (c, l) => c + '-' + l,
    result(c, l) {
      return this.data.levels[this.lk(c, l)] || null;
    },
    OPEN_LEVELS: 2, // the first levels of every chapter are open from the start
    chapterUnlocked(c) {
      return this.OPEN_LEVELS > 0 || c <= 1 || !!this.result(c - 1, 10);
    },
    levelUnlocked(c, l) {
      if (!this.chapterUnlocked(c)) return false;
      if (l <= Math.max(1, this.OPEN_LEVELS)) return true;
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

    LEVEL_V: 3, // raise when the courses change length: old best times then make way for new ones
    /** Records a completed level. Returns info about what got unlocked. */
    complete(c, l, stars, time, coinsEarned) {
      const k = this.lk(c, l);
      const prev = this.data.levels[k];
      this.data.levels[k] = {
        stars: Math.max(stars, prev ? prev.stars : 0),
        time: prev && prev.v === this.LEVEL_V ? Math.min(prev.time, time) : time,
        v: this.LEVEL_V,
      };
      this.data.coins += coinsEarned;
      this.data.stats.coins += coinsEarned;
      if (!prev) this.data.stats.levelsDone++;
      this.save();
      return {
        first: !prev,
        newChapter: l === 10 && !prev, // first time this chapter is finished: celebrate the next one
      };
    },

    GIFT_MIN: 100, GIFT_MAX: 1000,
    /** Golden gift: doubles the wallet (between GIFT_MIN and GIFT_MAX coins), once for every level. */
    giftOpened(c, l) { return !!this.data.gifts[this.lk(c, l)]; },
    openGift(c, l) {
      if (this.giftOpened(c, l)) return 0;
      const n = Math.max(this.GIFT_MIN, Math.min(this.GIFT_MAX, this.data.coins));
      this.data.gifts[this.lk(c, l)] = 1;
      this.data.coins += n;
      this.data.stats.coins += n;
      this.save();
      return n;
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
