'use strict';

/* ============================================================
   冒险模式答题门票：
   1. 种植物前必须先答对一题，答对得 1~3 株种植额度（quota）
   2. HUD「🌻 强化向日葵」：答对一题，本局向日葵产阳光间隔 -1.5 秒（下限 4 秒）
   题目复用学习中心 LESSONS 的测验池
   ============================================================ */
const Exercise = {
  source: 'plant',     // plant 种植门票 | boost 强化向日葵
  deck: [],
  cursor: 0,
  stats: { right: 0, total: 0 },
  item: null,
  picked: -1,

  init() {
    document.getElementById('btn-quiz-continue').addEventListener('click', () => {
      SFX.click();
      this.close();
    });
    document.getElementById('btn-quiz-boost').addEventListener('click', () => {
      SFX.click();
      this.openQuiz('boost');
    });
  },

  reset() {
    this.deck = [];
    this.cursor = 0;
    this.stats = { right: 0, total: 0 };
    Game.plantQuota = 0;
    Game.sunflowerInterval = null;
  },

  shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  },

  nextItem() {
    if (!this.deck.length || this.cursor >= this.deck.length) {
      this.deck = this.shuffle(LESSONS.flatMap((l, i) =>
        l.quiz.map(q => Object.assign({ chapter: i + 1 }, q))));
      this.cursor = 0;
    }
    return this.deck[this.cursor++];
  },

  /* 种植门票：额度不足时拦截种植，答题成功发放额度 */
  needPlant() {
    if (Game.mode !== 'adventure' || Game.state !== 'playing') return false;
    if (Game.plantQuota > 0) return false;
    this.openQuiz('plant');
    return true;
  },

  boost() {
    if (Game.mode !== 'adventure' || Game.state !== 'playing') return;
    if (Game.sunflowerInterval !== null && Game.sunflowerInterval <= 4) {
      UI.toast('向日葵已是最高效率');
      return;
    }
    this.openQuiz('boost');
  },

  openQuiz(source) {
    this.source = source;
    this.item = this.nextItem();
    this.picked = -1;
    Game.state = 'quiz';

    document.getElementById('quiz-tag').textContent = source === 'plant'
      ? '种植门票 · 答对获得 1~3 株种植额度（第 ' + this.item.chapter + ' 章）'
      : '强化向日葵 · 答对缩短产阳光间隔（第 ' + this.item.chapter + ' 章）';
    document.getElementById('quiz-stat').textContent = this.statText();
    document.getElementById('quiz-q').textContent = this.item.q;
    document.getElementById('btn-quiz-continue').classList.add('hidden');

    const why = document.getElementById('quiz-why');
    why.className = 'hidden';
    why.textContent = '';

    const box = document.getElementById('quiz-opts');
    box.innerHTML = '';
    this.item.opts.forEach((o, oi) => {
      const b = document.createElement('button');
      b.className = 'lq-opt';
      b.textContent = String.fromCharCode(65 + oi) + '. ' + o;
      b.addEventListener('click', () => this.pick(oi));
      box.appendChild(b);
    });

    for (const s of document.querySelectorAll('.screen')) s.classList.add('hidden');
    document.getElementById('screen-quiz').classList.remove('hidden');
  },

  pick(oi) {
    if (this.picked >= 0) return;
    const right = oi === this.item.a;
    this.stats.total++;
    if (!right) {
      // 答错：不显示解析、不锁选项，直接重出一道新题继续答
      SFX.hit();
      this.openQuiz(this.source);
      return;
    }
    this.picked = oi;
    this.stats.right++;
    let tip;
    if (this.source === 'plant') {
      const gain = 1 + Math.floor(Math.random() * 3);
      Game.plantQuota += gain;
      tip = '✔ 答对了，获得 ' + gain + ' 株种植额度！';
    } else {
      const cur = Game.sunflowerInterval === null ? PLANTS.sunflower.interval : Game.sunflowerInterval;
      Game.sunflowerInterval = Math.max(4, cur - 1.5);
      tip = '✔ 答对了，向日葵产阳光间隔缩短为 ' + Game.sunflowerInterval + ' 秒！对新种下的向日葵生效。';
    }
    SFX.sunGet();

    document.querySelectorAll('#quiz-opts .lq-opt').forEach((b, i) => {
      b.disabled = true;
      if (i === this.item.a) b.classList.add('correct');
    });
    const why = document.getElementById('quiz-why');
    why.className = 'lq-why ok';
    why.textContent = tip;
    document.getElementById('quiz-stat').textContent = this.statText();
    document.getElementById('btn-quiz-continue').classList.remove('hidden');
    UI.refreshSeedBar();
  },

  statText() {
    return '本局答对 ' + this.stats.right + ' / ' + this.stats.total;
  },

  close() {
    document.getElementById('screen-quiz').classList.add('hidden');
    Game.state = 'playing';
    SFX.resume();
  },
};

Exercise.init();
