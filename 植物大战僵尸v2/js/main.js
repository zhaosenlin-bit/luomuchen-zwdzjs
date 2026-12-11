/* =========================================================================
 *  main.js — 启动与主循环
 * ========================================================================= */
'use strict';

(function () {
  const canvas = document.getElementById('game');

  Game.init(canvas);
  UI.init();
  UI.showMenu();

  // 暂停按钮
  const pauseBtn = document.getElementById('btn-pause');
  if (pauseBtn) {
    pauseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (Game.state === 'game' || Game.state === 'paused') UI.togglePause();
    });
  }

  /* ---------------- 全屏 ---------------- */
  const fullBtn = document.getElementById('btn-full');
  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }
  if (fullBtn) {
    fullBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFullscreen();
    });
  }
  document.addEventListener('fullscreenchange', () => {
    document.body.classList.toggle('fs', !!document.fullscreenElement);
    Game.resize();
  });
  // 首次点击画面自动进入全屏（浏览器规定必须由用户手势触发）
  let fsTried = false;
  document.addEventListener('pointerdown', () => {
    if (fsTried || document.fullscreenElement) return;
    fsTried = true;
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'f' || e.key === 'F') {
      if (Game.state !== 'menu' || document.fullscreenElement) toggleFullscreen();
    }
  });

  // 关卡选择展开 / 重置进度
  const levelsBtn = document.getElementById('btn-levels');
  if (levelsBtn) {
    levelsBtn.addEventListener('click', () => {
      document.getElementById('level-wrap').classList.toggle('hidden');
    });
  }
  const resetBtn = document.getElementById('btn-reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (confirm('确定要清空全部关卡进度吗？')) {
        Progress.reset();
        UI.buildLevelList();
      }
    });
  }

  // 首次交互时解锁音频
  const unlock = () => {
    Audio.init();
    Audio.resume();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  // 自动暂停（切标签页）
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && Game.state === 'game') UI.togglePause();
  });

  /* ---------------- 调试参数 ---------------- */
  const params = new URLSearchParams(location.search);
  if (params.has('nomusic')) Audio.musicOn = false;
  if (params.get('panel') === 'pause') {
    setTimeout(() => UI.togglePause(), 60);
  }
  if (params.get('panel') === 'win') {
    setTimeout(() => UI.showResult(true, LEVELS[0], 23), 60);
  }
  if (params.get('panel') === 'lose') {
    setTimeout(() => UI.showResult(false, LEVELS[0], 3), 60);
  }
  // 调试：直接打开选卡界面（?panel=pick 或 ?panel=pick&level=N）
  if (params.get('panel') === 'pick') {
    const li = params.has('level')
      ? Math.max(0, Math.min(LEVELS.length - 1, parseInt(params.get('level'), 10) || 0))
      : Math.min(Progress.data.unlocked, LEVELS.length - 1);
    setTimeout(() => UI.showSeedSelect(li), 60);
  }
  if (params.has('level')) {
    const i = Math.max(0, Math.min(LEVELS.length - 1, parseInt(params.get('level'), 10) || 0));
    setTimeout(() => {
      Game.startLevel(i);
      if (params.has('demo')) seedDemo();
      if (params.has('wave')) {
        const n = parseInt(params.get('wave'), 10) || 1;
        for (let w = 0; w < n; w++) Game.nextWave();
      }
    }, 60);
  }

  function seedDemo() {
    const layout = [
      ['sunflower', 0, 0], ['sunflower', 0, 1], ['sunflower', 0, 2],
      ['sunflower', 1, 0], ['sunflower', 1, 1],
      ['peashooter', 2, 0], ['peashooter', 2, 2], ['peashooter', 2, 4],
      ['wallnut', 4, 1], ['wallnut', 4, 3],
      ['snowpea', 1, 3], ['repeater', 2, 1],
      ['potatomine', 3, 4], ['cherrybomb', 3, 0],
      ['torchwood', 3, 2], ['garlic', 4, 2], ['squash', 3, 3],
    ];
    const scene = Game.scene.key;
    for (const [k, col, row] of layout) {
      if (!PLANTS[k]) continue;
      const water = Game.isWater(row);
      let key = k;
      if (water) key = col % 3 === 0 ? 'cattail' : 'lilypad';
      const p = new Plant(key, col, row);
      p.potted = scene === 'roof';
      p.padded = water && key !== 'lilypad';
      Game.grid[row][col] = p;
      Game.plants.push(p);
    }
    // 南瓜头外壳演示
    const shellHost = Game.grid[0][1];
    if (shellHost) shellHost.pumpkin = { hp: PLANTS.pumpkin.hp, maxHp: PLANTS.pumpkin.hp };
    // 屋顶补两个投手（花盆托着）
    if (scene === 'roof') {
      for (const [c, k] of [[6, 'cabbagepult'], [7, 'melonpult']]) {
        const p = new Plant(k, c, 2);
        p.potted = true;
        Game.grid[2][c] = p;
        Game.plants.push(p);
      }
    }
    Game.sun = 325;
    Game.spawnZombie('normal', 0);
    Game.spawnZombie('cone', 1);
    Game.spawnZombie('bucket', 2);
    Game.spawnZombie('pole', 3);
    Game.spawnZombie('football', 4);
    Game.spawnZombie('normal', 2);
    Game.zombies.forEach((z, i) => { z.x = 620 + i * 34; });
    // 视觉验收：一只被冻住、一只被策反
    if (Game.zombies.length >= 3) {
      Game.zombies[1].frozenT = 999;
      Game.zombies[2].frozenT = 999;
    }
    const charm = new Zombie('normal', 3, 300);
    charm.charmed = true;
    Game.zombies.push(charm);
    Game.suns.push(new Sun(300, 220, 260, 25, true));
    Game.suns.push(new Sun(520, 340, 380, 25, true));
  }

  let last = performance.now();
  let errCount = 0;

  function loop(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.08) dt = 0.08;      // 防止卡顿后瞬移
    if (dt < 0) dt = 0;

    try {
      Game.update(dt);
      Game.render();
      errCount = 0;
    } catch (err) {
      console.error('[frame error]', err);
      // 把错误画到画面底部，方便无头环境排查
      try {
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'rgba(110,0,0,0.88)';
        ctx.fillRect(0, 548, 800, 52);
        ctx.fillStyle = '#ffe27a';
        ctx.font = '12px monospace';
        ctx.fillText(String(err && (err.stack || err.message) || err).slice(0, 130), 8, 568);
        ctx.fillText(String(err && err.stack || '').split('\n')[1] || '', 8, 584);
      } catch (e2) { /* ignore */ }
      if (++errCount > 120) return;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
