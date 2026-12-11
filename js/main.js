'use strict';

/* ============================================================
   启动
   ============================================================ */
(function boot() {
  Progress.load();
  UI.init();

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;

  // 支持用地址栏直接跳关： index.html?level=3
  const search = (typeof window !== 'undefined' && window.location) ? window.location.search : '';
  const params = new URLSearchParams(search || '');
  const wantLevel = parseInt(params.get('level'), 10);

  if (wantLevel >= 1 && wantLevel <= LEVELS.length) {
    UI.hideAllScreens();
    Game.startLevel(wantLevel);
    UI.buildSeedBar();
  } else {
    UI.showLoad();
  }

  // 调试/截图用： ?demo=1 直接摆一套示例阵容
  if (params.get('demo') === '1') {
    Game.sun = 9999;
    const layout = [
      ['sunflower', 0, 0], ['sunflower', 0, 1], ['sunflower', 0, 2],
      ['peashooter', 2, 0], ['peashooter', 2, 1], ['peashooter', 2, 2],
      ['snowpea', 3, 3], ['repeater', 3, 4], ['wallnut', 5, 0], ['wallnut', 5, 1],
      ['tallnut', 5, 2], ['cherrybomb', 4, 3], ['potatomine', 1, 4], ['chomper', 4, 4],
      ['melon', 3, 2],
    ];
    for (const [type, col, row] of layout) {
      Game.plants.push(new Plant(type, col, row));
    }
    const zombies = [
      ['normal', 0, 760], ['conehead', 1, 830], ['buckethead', 2, 900],
      ['polevault', 3, 800], ['football', 4, 880], ['normal', 1, 640],
    ];
    for (const [type, row, x] of zombies) {
      Game.zombies.push(new Zombie(type, row, x));
    }
    Game.suns.push(new Sun(300, 260, 260, true, 25));
    Game.suns.push(new Sun(640, 180, 180, true, 25));
  }

  let last = performance.now();
  let errShown = 0;   // 出错后画布上显示错误信息的时间戳
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;

    // 任何一帧出错都不允许杀死循环：记录并继续跑，画布上提示
    try {
      if (Game.state === 'title') Game.updateTitleScene(dt);
      Game.update(dt, t);
      Game.render(ctx, t);
      UI.updateHud(dt);
      if (errShown && t - errShown > 6) errShown = 0;
    } catch (err) {
      console.error('[PvZ 帧错误]', err);
      errShown = errShown || t;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.65)';
      ctx.fillRect(0, 0, 960, 70);
      ctx.fillStyle = '#ff8b7e';
      ctx.font = 'bold 16px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('渲染出错（游戏已自动恢复）: ' + err.message, 12, 28);
      ctx.fillStyle = '#e8e0c8';
      ctx.fillText('如反复出现，请按 Ctrl+Shift+R 强制刷新页面', 12, 52);
      ctx.restore();
    }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // 画布上下文丢失/恢复（GPU 重置等）：恢复后自动重绘
  canvas.addEventListener('contextlost', (e) => {
    e.preventDefault();
    console.warn('[PvZ] 画布上下文丢失，等待恢复…');
  });
  canvas.addEventListener('contextrestored', () => {
    console.info('[PvZ] 画布上下文已恢复');
    _bgCache = null;   // 重建背景缓存
  });

  // 首次交互时解锁音频上下文
  const unlock = () => { SFX.resume(); };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
})();
