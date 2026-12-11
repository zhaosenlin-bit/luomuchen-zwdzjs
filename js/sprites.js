'use strict';

/* ============================================================
   绘图基础工具
   ============================================================ */
function ell(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}
function circ(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}
function rr(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  const rad = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
function strokeLine(ctx, x1, y1, x2, y2, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
function withAlpha(ctx, a, fn) {
  ctx.save();
  ctx.globalAlpha = a;
  fn();
  ctx.restore();
}

/* ============================================================
   背景：草地 + 树篱 + 房屋（原版白天关配色）
   ============================================================ */
function drawLawn(ctx, t) {
  // 草坪底色 + 棋盘格
  ctx.fillStyle = COLORS.lawnA;
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  for (let r = 0; r < CFG.ROWS; r++) {
    for (let c = 0; c < CFG.COLS; c++) {
      if ((r + c) % 2 === 0) continue;
      ctx.fillStyle = COLORS.lawnB;
      ctx.fillRect(CFG.GRID_X + c * CFG.CELL_W, CFG.GRID_Y + r * CFG.CELL_H, CFG.CELL_W, CFG.CELL_H);
    }
  }

  // 顶部树篱（深绿色灌木带）
  ctx.fillStyle = '#38641f';
  ctx.fillRect(0, 0, CFG.W, CFG.GRID_Y);
  for (let x = 8; x < CFG.W; x += 26) {
    circ(ctx, x, CFG.GRID_Y - 2, 13, '#457a26');
    circ(ctx, x + 8, CFG.GRID_Y - 6, 9, '#4f8a2c');
  }
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect(0, CFG.GRID_Y - 4, CFG.W, 4);

  // 底部草缘
  ctx.fillStyle = '#4e8630';
  ctx.fillRect(0, CFG.GRID_Y + CFG.ROWS * CFG.CELL_H, CFG.W, CFG.H);

  // 右侧：草坪延伸到屏幕外，边缘压暗（僵尸从黑暗中走来）
  const rx = CFG.GRID_X + CFG.COLS * CFG.CELL_W;
  ctx.fillStyle = COLORS.lawnA;
  ctx.fillRect(rx, CFG.GRID_Y, CFG.W - rx, CFG.ROWS * CFG.CELL_H);
  const g = ctx.createLinearGradient(rx, 0, CFG.W, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.55, 'rgba(10,16,6,.38)');
  g.addColorStop(1, 'rgba(5,10,4,.72)');
  ctx.fillStyle = g;
  ctx.fillRect(rx, CFG.GRID_Y, CFG.W - rx, CFG.ROWS * CFG.CELL_H);

  // 草地细纹理
  ctx.strokeStyle = 'rgba(255,255,255,.05)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 70; i++) {
    const gx = CFG.GRID_X + ((i * 137) % (CFG.COLS * CFG.CELL_W));
    const gy = CFG.GRID_Y + ((i * 89) % (CFG.ROWS * CFG.CELL_H));
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 2, gy - 7);
    ctx.stroke();
  }
}

/* 左侧房屋（奶油墙 + 棕色屋顶） */
function drawHouse(ctx) {
  const w = CFG.GRID_X;

  // 墙
  ctx.fillStyle = '#e3d3a2';
  ctx.fillRect(0, 0, w, CFG.H);
  // 墙面砖缝
  ctx.strokeStyle = 'rgba(120,95,55,.18)';
  ctx.lineWidth = 2;
  for (let y = 56; y < CFG.H; y += 26) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  // 屋顶（斜面 + 封边）
  ctx.fillStyle = '#6e4a2a';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w, 40); ctx.lineTo(0, 22);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a3a20';
  ctx.fillRect(0, 0, w, 6);

  // 底部门廊台阶
  ctx.fillStyle = '#8a6b42';
  ctx.fillRect(0, CFG.H - 14, w, 14);
  ctx.fillStyle = '#77592f';
  ctx.fillRect(0, CFG.H - 14, w, 4);

  // 门
  rr(ctx, w - 48, CFG.H - 104, 38, 90, 4, '#5a3a20');
  rr(ctx, w - 43, CFG.H - 98, 28, 78, 3, '#6e4a2a');
  circ(ctx, w - 19, CFG.H - 58, 3.5, '#e8c95a');

  // 窗
  ctx.fillStyle = '#8a6b42';
  ctx.fillRect(14, CFG.H - 158, 46, 44);
  ctx.fillStyle = '#bfe0ee';
  ctx.fillRect(18, CFG.H - 154, 38, 36);
  ctx.strokeStyle = '#8a6b42'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(37, CFG.H - 154); ctx.lineTo(37, CFG.H - 118);
  ctx.moveTo(18, CFG.H - 136); ctx.lineTo(56, CFG.H - 136);
  ctx.stroke();

  // 右边缘阴影（衔接草坪）
  const g = ctx.createLinearGradient(w - 14, 0, w, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.22)');
  ctx.fillStyle = g;
  ctx.fillRect(w - 14, 0, 14, CFG.H);
}

/* ============================================================
   植物绘制（原版风格：大头 + 短茎 + 叶子）
   ============================================================ */
function drawPlant(ctx, p, t) {
  switch (p.type) {
    case 'sunflower':  drawSunflower(ctx, p.x, p.y, t); break;
    case 'peashooter': drawShooter(ctx, p.x, p.y, t, '#3e9b28', 1); break;
    case 'snowpea':    drawShooter(ctx, p.x, p.y, t, '#3f9fc4', 1); break;
    case 'repeater':   drawShooter(ctx, p.x, p.y, t, '#2f8b1e', 2); break;
    case 'wallnut':    drawNut(ctx, p.x, p.y, t, p.hp / p.maxHp, false); break;
    case 'tallnut':    drawNut(ctx, p.x, p.y, t, p.hp / p.maxHp, true); break;
    case 'cherrybomb': drawCherryBomb(ctx, p.x, p.y, t); break;
    case 'potatomine':drawPotatoMine(ctx, p.x, p.y, t, p.armed, p.armProgress); break;
    case 'chomper':    drawChomper(ctx, p.x, p.y, t, p.chewing > 0); break;
    case 'melon':      drawMelon(ctx, p.x, p.y, t); break;
  }
}

/* 茎 + 两片叶（植物通用下半身） */
function drawStem(ctx, x, y, sway) {
  ctx.strokeStyle = '#2f7a1e';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x - 2, y - 14, x + sway, y - 24);
  ctx.stroke();
  ell(ctx, x - 13, y - 8, 12, 5.5, '#3f9b28', -0.5);
  ell(ctx, x + 13, y - 6, 12, 5.5, '#358a20', 0.5);
}

function drawSunflower(ctx, x, y, t) {
  const sway = Math.sin(t * 1.6) * 2;
  drawStem(ctx, x, y, sway);
  const hx = x + sway, hy = y - 40;

  // 花瓣（外圈 12 片，不随时间旋转）
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ell(ctx, hx + Math.cos(a) * 17, hy + Math.sin(a) * 17, 9, 5.5, '#ffd23e', a);
  }
  // 花盘
  circ(ctx, hx, hy, 14, '#c97f26');
  circ(ctx, hx, hy, 12, '#e09a35');
  // 脸
  ell(ctx, hx - 4.5, hy - 3, 2.6, 3.4, '#4a2c08');
  ell(ctx, hx + 4.5, hy - 3, 2.6, 3.4, '#4a2c08');
  ctx.strokeStyle = '#4a2c08'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(hx, hy + 2, 5.5, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  circ(ctx, hx - 6, hy - 7, 3, 'rgba(255,255,255,.35)');
}

function drawShooter(ctx, x, y, t, color, barrels) {
  const sway = Math.sin(t * 1.5) * 1.6;
  drawStem(ctx, x, y, sway);
  const hx = x + sway, hy = y - 40;

  // 后炮筒（双发射手）
  if (barrels > 1) {
    rr(ctx, hx - 6, hy - 16, 24, 11, 5.5, shade(color, -18));
    circ(ctx, hx + 18, hy - 10.5, 5, '#1c3a10');
  }
  // 头
  circ(ctx, hx, hy, 16, color);
  circ(ctx, hx - 5, hy - 6, 5, shade(color, 22));
  // 炮筒
  rr(ctx, hx + 6, hy - 12, 22, 14, 7, color);
  rr(ctx, hx + 22, hy - 13, 7, 16, 3.5, shade(color, -14));
  circ(ctx, hx + 26, hy - 5, 5.5, '#17330c');
  circ(ctx, hx + 26, hy - 5, 3.2, '#0d1f06');
  // 头顶小叶
  strokeLine(ctx, hx - 2, hy - 15, hx - 6, hy - 24, '#2f7a1e', 3);
  ell(ctx, hx - 8, hy - 26, 6, 3.5, '#3f9b28', -0.6);
  // 眼
  ell(ctx, hx - 2, hy - 3, 3.4, 4.2, '#fff');
  ell(ctx, hx + 7, hy - 4, 3.4, 4.2, '#fff');
  circ(ctx, hx - 0.5, hy - 3, 1.8, '#222');
  circ(ctx, hx + 8.5, hy - 4, 1.8, '#222');
  circ(ctx, hx - 8, hy - 10, 3.5, 'rgba(255,255,255,.4)');
}

/* 颜色明暗微调（amount 正数变亮 / 负数变暗） */
function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amount));
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

function drawNut(ctx, x, y, t, hpRatio, tall) {
  const h = tall ? 60 : 46;
  const w = tall ? 30 : 36;
  const yy = y - h / 2 - 2;
  const wob = Math.sin(t * 2.2) * (tall ? 1.2 : 1.6);

  // 身体（竖椭圆坚果）
  ell(ctx, x + wob * 0.3, yy, w, h / 2, '#a8763a');
  ell(ctx, x + wob * 0.3, yy - 2, w - 3, h / 2 - 4, '#c98d4b');
  ell(ctx, x - w * 0.32 + wob * 0.3, yy - h * 0.18, w * 0.4, h * 0.28, '#dda75f');

  // 裂纹
  ctx.strokeStyle = 'rgba(90,55,20,.7)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  if (hpRatio < 0.75) {
    ctx.beginPath();
    ctx.moveTo(x + 8, yy - h * 0.3); ctx.lineTo(x + 13, yy - h * 0.08);
    ctx.lineTo(x + 6, yy + h * 0.1);
    ctx.stroke();
  }
  if (hpRatio < 0.45) {
    ctx.beginPath();
    ctx.moveTo(x - 15, yy - h * 0.1); ctx.lineTo(x - 9, yy + h * 0.05);
    ctx.lineTo(x - 14, yy + h * 0.22);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 2, yy + h * 0.3); ctx.lineTo(x + 7, yy + h * 0.14);
    ctx.stroke();
  }

  // 脸（大 oval 眼 + 呆萌嘴）
  const ex = x + wob * 0.5;
  ell(ctx, ex - 7, yy - 4, 4.5, 5.5, '#fff');
  ell(ctx, ex + 7, yy - 4, 4.5, 5.5, '#fff');
  circ(ctx, ex - 6, yy - 3.5, 2.2, '#3a2410');
  circ(ctx, ex + 8, yy - 3.5, 2.2, '#3a2410');
  ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  ctx.beginPath();
  if (hpRatio < 0.5) ctx.arc(ex, yy + 18, 6.5, 1.15 * Math.PI, 1.85 * Math.PI);  // 快碎：哭
  else ctx.arc(ex, yy + 5, 6, 0.25 * Math.PI, 0.75 * Math.PI);                    // 平时：笑
  ctx.stroke();
}

function drawCherryBomb(ctx, x, y, t) {
  const pulse = 1 + Math.sin(t * 8) * 0.08;
  // 梗
  ctx.strokeStyle = '#2f7a1e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 16); ctx.quadraticCurveTo(x - 4, y - 32, x + 2, y - 38);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 10, y - 15); ctx.quadraticCurveTo(x + 6, y - 30, x + 2, y - 38);
  ctx.stroke();
  ell(ctx, x + 5, y - 40, 7, 3.5, '#3f9b28', -0.4);

  // 两颗樱桃
  ell(ctx, x - 10, y - 10, 13 * pulse, 12.5 * pulse, '#c0251d');
  ell(ctx, x + 11, y - 9, 13.5 * pulse, 13 * pulse, '#d8322c');
  circ(ctx, x - 14, y - 15, 3.5, 'rgba(255,255,255,.45)');
  circ(ctx, x + 7, y - 15, 3.5, 'rgba(255,255,255,.45)');

  // 生气的脸
  for (const [cx2, cy2] of [[x - 10, y - 10], [x + 11, y - 9]]) {
    ctx.strokeStyle = '#4a0d08'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx2 - 5, cy2 - 5); ctx.lineTo(cx2 - 1, cy2 - 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx2 + 5, cy2 - 5); ctx.lineTo(cx2 + 1, cy2 - 3); ctx.stroke();
    circ(ctx, cx2 - 2.5, cy2 - 1, 1.8, '#4a0d08');
    circ(ctx, cx2 + 2.5, cy2 - 1, 1.8, '#4a0d08');
    ctx.beginPath();
    ctx.moveTo(cx2 - 4, cy2 + 5); ctx.lineTo(cx2 + 4, cy2 + 5);
    ctx.stroke();
  }
}

function drawPotatoMine(ctx, x, y, t, armed) {
  if (!armed) {
    // 未上膛：只露一个土堆
    ell(ctx, x, y - 2, 24, 9, '#6b4e28');
    ell(ctx, x, y - 5, 17, 7, '#7d5d33');
    circ(ctx, x, y - 10, 4, '#c9b48a');
  } else {
    // 上膛：土豆弹出来
    const p = 1 + Math.sin(t * 8) * 0.05;
    ell(ctx, x, y - 4, 24, 9, '#6b4e28');
    ell(ctx, x, y - 14 * p, 17 * p, 13 * p, '#b08a4e');
    ell(ctx, x, y - 14 * p, 14 * p, 10 * p, '#c79d58');
    // 眼
    circ(ctx, x - 5, y - 17, 2.2, '#2b1a0d');
    circ(ctx, x + 5, y - 17, 2.2, '#2b1a0d');
    // 顶灯
    strokeLine(ctx, x, y - 26, x, y - 32, '#555', 3);
    const on = Math.sin(t * 9) > 0;
    if (on) {
      circ(ctx, x, y - 35, 7, 'rgba(255,80,60,.3)');
    }
    circ(ctx, x, y - 35, 4, on ? '#ff4a3d' : '#8c2a22');
  }
}

function drawChomper(ctx, x, y, t, chewing) {
  const sway = Math.sin(t * 1.4) * 1.6;
  drawStem(ctx, x, y, sway);
  const hx = x + sway + 4, hy = y - 42;

  if (chewing) {
    // 咀嚼：嘴闭上，嘴里还插着僵尸的腿
    ell(ctx, hx, hy, 20, 17, '#8a3ab0');
    ell(ctx, hx - 5, hy - 6, 10, 6, '#a855c8');
    strokeLine(ctx, hx + 12, hy - 4, hx + 20, hy - 16, '#4b5a3d', 5);
    strokeLine(ctx, hx + 14, hy + 2, hx + 24, hy - 6, '#4b5a3d', 5);
    circ(ctx, hx - 8, hy - 10, 3.5, '#fff');
    circ(ctx, hx - 7, hy - 10, 1.9, '#111');
  } else {
    // 张着大嘴
    const open = 0.5 + Math.sin(t * 2.2) * 0.1;
    ell(ctx, hx, hy, 21, 18, '#8a3ab0');
    ell(ctx, hx - 6, hy - 7, 10, 6.5, '#a855c8');
    // 嘴腔
    ctx.fillStyle = '#5c1a75';
    ctx.beginPath();
    ctx.ellipse(hx + 10, hy + 4, 11, 15 * open + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    // 上牙
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(hx + 4 + i * 6, hy - 6);
      ctx.lineTo(hx + 7 + i * 6, hy - 6);
      ctx.lineTo(hx + 5.5 + i * 6, hy + 2);
      ctx.closePath(); ctx.fill();
    }
    // 斑点
    circ(ctx, hx - 10, hy + 6, 2.5, '#c088dd');
    circ(ctx, hx - 2, hy + 10, 2, '#c088dd');
    // 眼
    circ(ctx, hx - 9, hy - 11, 3.6, '#fff');
    circ(ctx, hx - 8, hy - 11, 1.9, '#111');
    circ(ctx, hx + 1, hy - 13, 3.6, '#fff');
    circ(ctx, hx + 2, hy - 13, 1.9, '#111');
  }
}

function drawMelon(ctx, x, y, t) {
  // 叶片底座
  ell(ctx, x, y - 3, 22, 8, '#3f8a28');
  ell(ctx, x - 14, y - 8, 10, 5, '#4f9b33', -0.5);
  // 支架（弯曲的茎）
  ctx.strokeStyle = '#2f7a1e'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  const a = -1.15 + Math.sin(t * 1.1) * 0.14;
  const mx = x + Math.cos(a) * 27, my = y - 10 + Math.sin(a) * 27;
  ctx.beginPath();
  ctx.moveTo(x, y - 8);
  ctx.quadraticCurveTo(x + 10, y - 26, mx, my);
  ctx.stroke();
  // 西瓜
  circ(ctx, mx, my, 16, '#2f8b3a');
  ctx.strokeStyle = '#1e6b28'; ctx.lineWidth = 2.4;
  for (const off of [-7, 0, 7]) {
    ctx.beginPath();
    ctx.ellipse(mx + off * 0.4, my, 15, 15, 0, -0.9 + off * 0.04, 0.9 + off * 0.04);
    ctx.stroke();
  }
  circ(ctx, mx - 5, my - 5, 4, 'rgba(255,255,255,.4)');
}

/* ============================================================
   僵尸绘制（原版风格：灰绿皮肤 + 黑西装 + 双臂前伸）
   ============================================================ */
function drawZombie(ctx, z, t) {
  const frozen = z.slowTimer > 0;
  const flash = z.flashTimer > 0;
  const x = z.x, y = z.y;
  const isFootball = z.type === 'football';
  const isPole = z.type === 'polevault';

  // 配色（冻结变蓝 / 受击闪白）
  const skin   = frozen ? '#9cc3d8' : (flash ? '#e9f2e2' : '#9fae7f');
  const skinD  = frozen ? '#7fa6bd' : (flash ? '#c8d8bd' : '#87996a');
  const suit   = frozen ? '#6f93a6' : (isFootball ? '#a83226' : (isPole ? '#cfc9b4' : '#565046'));
  const suitD  = frozen ? '#5b7d8f' : (isFootball ? '#8a251c' : (isPole ? '#b3ac93' : '#463f37'));
  const pants  = frozen ? '#5b7d8f' : (isFootball ? '#c9c9c4' : (isPole ? '#a83226' : '#635540'));
  const hair   = frozen ? '#5d7d8c' : '#4a4438';

  const eating = z.eating;
  const walk = eating ? 0 : Math.sin(t * 3.5 + z.phase);
  const bob = eating ? Math.sin(t * 10) * 1.5 : Math.abs(Math.cos(t * 3.5 + z.phase)) * 2.4;
  const lean = eating ? 2 : 4 + walk * 1.5;   // 身体前倾（向左）

  // ---- 旗杆（画在身体后面） ----
  if (z.type === 'flag') {
    strokeLine(ctx, x + 18, y - 66, x + 18, y - 4, '#6b5230', 3.5);
    const wave = Math.sin(t * 5) * 3;
    ctx.fillStyle = '#c22b22';
    ctx.beginPath();
    ctx.moveTo(x + 18, y - 66);
    ctx.quadraticCurveTo(x + 34, y - 64 + wave, x + 50, y - 60 + wave);
    ctx.lineTo(x + 46, y - 46 + wave);
    ctx.quadraticCurveTo(x + 32, y - 48 + wave, x + 18, y - 44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2e6c8';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('旗', x + 26, y - 53 + wave);
  }

  // ---- 腿 ----
  strokeLine(ctx, x - 4, y - 34, x - 5 + walk * 7, y - 4, pants, 8);
  strokeLine(ctx, x + 5, y - 34, x + 6 - walk * 7, y - 4, pants, 8);
  // 鞋
  ell(ctx, x - 7 + walk * 7, y - 3, 6.5, 3.5, '#3a3128');
  ell(ctx, x + 4 - walk * 7, y - 3, 6.5, 3.5, '#3a3128');

  // ---- 躯干（前倾） ----
  const ty = y - 62 + bob * 0.4;
  ctx.save();
  ctx.translate(x, ty + 28);
  ctx.rotate(lean * 0.014);
  ctx.translate(-x, -(ty + 28));

  rr(ctx, x - 13, ty, 26, 30, 6, suit);
  rr(ctx, x - 13, ty, 26, 30, 6, 'rgba(0,0,0,0)');
  // 白衬衫 + 领带（左侧 = 面朝方向）
  ctx.fillStyle = '#e8e4d8';
  ctx.beginPath();
  ctx.moveTo(x - 13, ty + 2); ctx.lineTo(x - 4, ty + 2);
  ctx.lineTo(x - 9, ty + 14); ctx.lineTo(x - 13, ty + 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a33327';
  ctx.beginPath();
  ctx.moveTo(x - 8, ty + 3); ctx.lineTo(x - 4, ty + 3);
  ctx.lineTo(x - 6, ty + 16); ctx.lineTo(x - 9.5, ty + 12);
  ctx.closePath(); ctx.fill();

  // ---- 双臂前伸（伸向左边） ----
  const armY1 = eating ? ty + 12 + Math.sin(t * 11) * 3 : ty + 10 + walk * 2;
  const armY2 = eating ? ty + 20 + Math.sin(t * 11 + 1) * 3 : ty + 18 - walk * 2;
  strokeLine(ctx, x - 8, ty + 9, x - 32, armY1, suitD, 7);
  strokeLine(ctx, x - 6, ty + 19, x - 28, armY2, suitD, 7);
  circ(ctx, x - 33, armY1, 3.8, skin);
  circ(ctx, x - 29, armY2, 3.8, skin);
  ctx.restore();

  // ---- 头（前倾 + 上下摆动） ----
  const hy = y - 80 + bob;
  const hx = x - 3 - lean;
  ell(ctx, hx, hy, 14.5, 15.5, skin);
  // 下巴 / 嘴
  const jawOpen = eating ? 3.5 + Math.sin(t * 12) * 2.5 : 1.2;
  rr(ctx, hx - 12, hy + 3, 15, 6 + jawOpen, 3, '#5c4a3a');
  ctx.fillStyle = '#e9e4cf';
  ctx.fillRect(hx - 9, hy + 3 + jawOpen * 0.2, 4, 3);
  ctx.fillRect(hx - 3, hy + 3 + jawOpen * 0.2, 4, 3);
  // 鼻
  ell(ctx, hx - 11, hy - 1, 3.5, 2.8, skinD);
  // 眼（无神半闭）
  ell(ctx, hx - 8, hy - 5, 3.8, 3.2, '#f4f4ea');
  ell(ctx, hx + 1, hy - 6, 3.8, 3.2, '#f4f4ea');
  circ(ctx, hx - 9, hy - 4.5, 1.7, '#20241c');
  circ(ctx, hx, hy - 5.5, 1.7, '#20241c');
  ctx.fillStyle = skinD;
  ctx.fillRect(hx - 12, hy - 8.5, 8.5, 2);   // 上眼皮
  ctx.fillRect(hx - 3, hy - 9.5, 8.5, 2);
  // 眉（皱眉）
  strokeLine(ctx, hx - 12, hy - 11, hx - 5, hy - 10, hair, 2);
  strokeLine(ctx, hx - 2, hy - 12, hx + 5, hy - 12.5, hair, 2);
  // 头发
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.ellipse(hx + 1, hy - 11, 13, 8, 0, Math.PI * 1.05, Math.PI * 2.1);
  ctx.fill();
  circ(ctx, hx - 12, hy - 4, 4.5, skinD);   // 耳朵

  // ---- 装备 ----
  switch (z.type) {
    case 'conehead': {
      // 橙色路障 + 白条纹
      ctx.fillStyle = '#e07820';
      ctx.beginPath();
      ctx.moveTo(hx - 2, hy - 38);
      ctx.lineTo(hx - 13, hy - 9);
      ctx.lineTo(hx + 10, hy - 9);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f2f2ea';
      ctx.beginPath();
      ctx.moveTo(hx - 5.5, hy - 22);
      ctx.lineTo(hx + 3, hy - 22);
      ctx.lineTo(hx + 4.5, hy - 16);
      ctx.lineTo(hx - 7, hy - 16);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c56210';
      ctx.fillRect(hx - 14, hy - 11, 25, 4);
      break;
    }
    case 'buckethead': {
      rr(ctx, hx - 13, hy - 31, 25, 22, 3, '#98a0a4');
      rr(ctx, hx - 13, hy - 31, 25, 5, 2, '#c3c9ce');
      ctx.fillStyle = '#b8bec2';
      ctx.fillRect(hx + 4, hy - 27, 5, 16);
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(hx - 13, hy - 18); ctx.lineTo(hx + 12, hy - 18); ctx.stroke();
      break;
    }
    case 'football': {
      // 红头盔 + 护面 + 护肩
      ctx.fillStyle = '#c0392b';
      ctx.beginPath();
      ctx.ellipse(hx + 1, hy - 8, 15, 13, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      rr(ctx, hx - 13, hy - 12, 10, 12, 3, '#c0392b');
      ctx.strokeStyle = '#d8d8d2'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx - 13, hy - 2); ctx.lineTo(hx - 22, hy - 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx - 22, hy - 1); ctx.lineTo(hx - 20, hy + 6); ctx.stroke();
      rr(ctx, x - 17, ty - 2, 34, 9, 4, '#c0392b');   // 护肩
      break;
    }
    case 'polevault': {
      if (z.hasPole) {
        strokeLine(ctx, x - 36, y - 46 + walk * 2, x + 20, y - 40 - walk * 2, '#b0b4ba', 4);
      }
      break;
    }
  }
}

/* ============================================================
   其它绘制
   ============================================================ */
function drawSun(ctx, x, y, t, r) {
  const g = ctx.createRadialGradient(x, y, 2, x, y, r * 2.4);
  g.addColorStop(0, 'rgba(255,240,140,.85)');
  g.addColorStop(1, 'rgba(255,210,60,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * 2.4, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 0.5);
  ctx.fillStyle = '#ffcf3e';
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(-4, 0); ctx.lineTo(0, -r - 7); ctx.lineTo(4, 0);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  circ(ctx, x, y, r, '#ffd93b');
  circ(ctx, x, y, r * 0.72, '#ffe873');
  circ(ctx, x - r * 0.3, y - r * 0.3, r * 0.42, 'rgba(255,255,255,.8)');
}

function drawPea(ctx, x, y, r, cold) {
  if (cold) {
    circ(ctx, x, y, r + 2.5, 'rgba(160,225,245,.35)');
  }
  circ(ctx, x, y, r, cold ? '#8fdcf2' : '#59b52e');
  circ(ctx, x - r * 0.3, y - r * 0.3, r * 0.4, 'rgba(255,255,255,.55)');
}

function drawMower(ctx, x, y) {
  // 把手（朝左上，朝向房子）
  strokeLine(ctx, x - 12, y - 14, x - 20, y - 30, '#8a8f94', 3.5);
  strokeLine(ctx, x - 23, y - 32, x - 17, y - 33, '#8a8f94', 3.5);
  // 车身
  rr(ctx, x - 16, y - 18, 32, 13, 4, '#c93a2e');
  rr(ctx, x - 16, y - 18, 32, 5, 3, '#e05a4c');
  rr(ctx, x + 8, y - 24, 8, 8, 2, '#8f2a22');    // 引擎鼓包
  // 滚刀
  rr(ctx, x - 18, y - 8, 10, 8, 2, '#6a6f74');
  // 轮子
  circ(ctx, x - 10, y - 2, 5.5, '#2c2c2c');
  circ(ctx, x + 9, y - 2, 5.5, '#2c2c2c');
  circ(ctx, x - 10, y - 2, 2.2, '#9a9a9a');
  circ(ctx, x + 9, y - 2, 2.2, '#9a9a9a');
}

function drawText(ctx, text, x, y, size, color, align = 'center') {
  ctx.font = 'bold ' + size + 'px "Microsoft YaHei", sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0,0,0,.6)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
