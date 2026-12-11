/* =========================================================================
 *  art.js — 程序化美术库
 *  所有造型按原版《植物大战僵尸》的视觉语言重绘（圆润 blob + 深色描边 + 高光）
 *  局部坐标约定：
 *    植物  drawPlant(ctx, key, cx, cy, o)   (cx,cy)=格子中心，植物底边落在 cy+38
 *    僵尸  drawZombie(ctx, key, fx, fy, o)  (fx,fy)=脚底中心
 * ========================================================================= */
'use strict';

const Art = (() => {

  /* ---------------------------- 基础原语 ---------------------------- */

  function ls(ctx, fill, lw = 2.4, stroke = 'rgba(26,20,10,0.82)') {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (lw > 0) {
      ctx.lineWidth = lw;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function ell(ctx, x, y, rx, ry, rot = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  }

  function grad(ctx, x0, y0, x1, y1, c0, c1) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    return g;
  }

  function radial(ctx, x, y, r0, r1, c0, c1) {
    const g = ctx.createRadialGradient(x - r1 * 0.3, y - r1 * 0.4, r0, x, y, r1);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    return g;
  }

  /* 卡通眼睛：白眼球 + 黑瞳 + 高光 */
  function eye(ctx, x, y, rx, ry, lookX = 0, lookY = 0, angry = false) {
    ell(ctx, x, y, rx, ry);
    ls(ctx, '#fffdf3', 1.6);
    ell(ctx, x + lookX, y + lookY, rx * 0.46, ry * 0.5);
    ctx.fillStyle = '#1a1410';
    ctx.fill();
    if (angry) {
      ctx.beginPath();
      ctx.moveTo(x - rx * 1.1, y - ry * 0.95);
      ctx.lineTo(x + rx * 0.9, y - ry * 1.25);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#2a2015';
      ctx.stroke();
    }
  }

  function leaf(ctx, x, y, dir, s, c0 = '#6FBF3A', c1 = '#3D8A22') {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir * s, s);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(9, -6, 20, -4, 26, 2);
    ctx.bezierCurveTo(18, 9, 7, 8, 0, 0);
    ls(ctx, grad(ctx, 0, -4, 20, 6, c0, c1), 1.8);
    ctx.beginPath();
    ctx.moveTo(3, 1);
    ctx.quadraticCurveTo(13, 1, 22, 2);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.stroke();
    ctx.restore();
  }

  /* ---------------------------- 植物 ---------------------------- */

  const P = {};

  /* 向日葵：12 片花瓣 + 棕色花盘 + 笑脸 */
  P.sunflower = (ctx, t) => {
    const sway = Math.sin(t * 1.6) * 0.06;
    // 茎
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-3, -14, 3, -24, 0, -32);
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#3E8E28';
    ctx.lineCap = 'round';
    ctx.stroke();
    leaf(ctx, -2, -8, -1, 1.05);
    leaf(ctx, 2, -16, 1, 0.9);

    ctx.save();
    ctx.translate(0, -50);
    ctx.rotate(sway);
    // 花瓣（分明的放射尖瓣，瓣间留隙）
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.sin(t * 0.9) * 0.03;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.bezierCurveTo(8.5, -15, 7.5, -27, 0, -31);
      ctx.bezierCurveTo(-7.5, -27, -8.5, -15, 0, -11);
      ctx.closePath();
      ls(ctx, grad(ctx, 0, -30, 0, -12, '#FFE45C', '#F2A81D'), 1.9);
      ctx.restore();
    }
    // 花盘
    ell(ctx, 0, 0, 15.5, 15.5);
    ls(ctx, radial(ctx, 0, 0, 3, 16, '#C98B4B', '#7A4A22'), 2.2);
    // 籽点
    ctx.fillStyle = 'rgba(70,40,15,0.45)';
    for (let i = 0; i < 9; i++) {
      const a = i * 2.39, r = 4 + (i % 3) * 3.6;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 1.15, 0, 7);
      ctx.fill();
    }
    // 脸
    eye(ctx, -5.5, -2.5, 3.4, 4.1, 0, 0.4);
    eye(ctx, 5.5, -2.5, 3.4, 4.1, 0, 0.4);
    ctx.beginPath();
    ctx.arc(0, 3.5, 5.2, 0.25, Math.PI - 0.25);
    ctx.lineWidth = 1.9;
    ctx.strokeStyle = '#2a1a0c';
    ctx.stroke();
    ctx.restore();
  };

  /* 豌豆射手通用（color 参数控制寒冰/普通） */
  function shooter(ctx, t, o) {
    const c0 = o.c0, c1 = o.c1, pc0 = o.pc0, pc1 = o.pc1;
    const breathe = 1 + Math.sin(t * 2.2) * 0.018;
    const recoil = o.recoil || 0;

    // 茎
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-4, -12, 2, -22, 0, -28);
    ctx.lineWidth = 8;
    ctx.strokeStyle = c1;
    ctx.lineCap = 'round';
    ctx.stroke();
    leaf(ctx, -3, -6, -1, 1.1, c0, c1);
    leaf(ctx, 3, -14, 1, 0.85, c0, c1);

    ctx.save();
    ctx.translate(0, -46);
    ctx.scale(breathe, breathe);

    // 头
    ell(ctx, 0, 0, 21, 19.5);
    ls(ctx, radial(ctx, 0, 0, 2, 22, c0, c1), 2.3);

    // 头顶小芽
    ctx.beginPath();
    ctx.moveTo(-2, -18);
    ctx.quadraticCurveTo(-6, -27, 2, -30);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#2F7A1C';
    ctx.stroke();
    ell(ctx, 3.5, -30.5, 4, 2.8, -0.5);
    ls(ctx, '#5FB233', 1.4);

    // 炮管
    const bx = 13 - recoil * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 3, -9);
    ctx.lineTo(bx + 12, -11);
    ctx.lineTo(bx + 13, 8);
    ctx.lineTo(bx - 3, 9);
    ctx.closePath();
    ls(ctx, grad(ctx, bx, -10, bx + 13, 9, pc0, pc1), 2.1);
    ell(ctx, bx + 13, -1, 3.4, 8.4);
    ls(ctx, '#1E4A12', 1.6);

    // 眼
    eye(ctx, 3, -3.5, 4.4, 5.2, 0.8, 0.6);
    // 眉
    ctx.beginPath();
    ctx.moveTo(-1.5, -9.5);
    ctx.lineTo(7.5, -10.6);
    ctx.lineWidth = 2.3;
    ctx.strokeStyle = '#245D13';
    ctx.stroke();

    // 腮红
    ctx.beginPath();
    ctx.ellipse(-4, 4, 4.4, 2.8, 0, 0, 7);
    ctx.fillStyle = 'rgba(255,120,110,0.30)';
    ctx.fill();
    ctx.restore();
  }

  P.peashooter = (ctx, t, o) => shooter(ctx, t, {
    ...o, c0: '#8BD93F', c1: '#4E9B1E', pc0: '#6FBF2E', pc1: '#3B7A15',
  });

  P.snowpea = (ctx, t, o) => {
    shooter(ctx, t, {
      ...o, c0: '#A8E8FA', c1: '#3F9FC4', pc0: '#7ED3EE', pc1: '#317E9E',
    });
    // 头顶雪花
    ctx.save();
    ctx.translate(4, -76);
    ctx.strokeStyle = 'rgba(220,245,255,0.95)';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3 + t * 0.6);
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.lineTo(5, 0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  };

  P.repeater = (ctx, t, o) => {
    shooter(ctx, t, {
      ...o, c0: '#7ECC36', c1: '#3F8A18', pc0: '#5FA827', pc1: '#2E6411',
    });
    // 第二根炮管
    ctx.save();
    ctx.translate(14, -34);
    ctx.beginPath();
    ctx.moveTo(-4, -6);
    ctx.lineTo(11, -7.5);
    ctx.lineTo(12, 5);
    ctx.lineTo(-4, 6);
    ctx.closePath();
    ls(ctx, grad(ctx, 0, -6, 12, 6, '#6FBF2E', '#35700F'), 2);
    ell(ctx, 12, -1, 3, 6);
    ls(ctx, '#1E4A12', 1.5);
    ctx.restore();
  };

  P.threepeater = (ctx, t, o) => {
    // 后两个头
    ctx.save();
    ctx.globalAlpha = 0.92;
    for (const dy of [-26, 26]) {
      ctx.save();
      ctx.translate(2, dy * 0.55 - 46);
      ctx.scale(0.82, 0.82);
      ctx.globalAlpha = 0.95;
      ell(ctx, 0, 0, 19, 17);
      ls(ctx, '#5FA827', 2.2);
      ctx.beginPath();
      ctx.moveTo(12, -7);
      ctx.lineTo(24, -8);
      ctx.lineTo(25, 7);
      ctx.lineTo(12, 8);
      ctx.closePath();
      ls(ctx, '#4E9120', 1.8);
      eye(ctx, 3, -2, 3.8, 4.4, 0.8, 0.5);
      ctx.restore();
    }
    ctx.restore();
    shooter(ctx, t, {
      ...o, c0: '#7ECC36', c1: '#3F8A18', pc0: '#5FA827', pc1: '#2E6411',
    });
  };

  /* 坚果墙：三阶段裂纹 */
  P.wallnut = (ctx, t, o) => {
    const hpR = o.hpRatio === undefined ? 1 : o.hpRatio;
    const sq = 1 + Math.sin(t * 1.8) * 0.02;
    ctx.save();
    ctx.translate(0, -33);
    ctx.scale(1 / sq, sq);
    ell(ctx, 0, 0, 26, 32);
    ls(ctx, radial(ctx, 0, 0, 4, 34, '#D9A05B', '#8A5424'), 2.6);

    // 高光
    ctx.beginPath();
    ctx.ellipse(-9, -12, 8, 12, -0.35, 0, 7);
    ctx.fillStyle = 'rgba(255,240,200,0.30)';
    ctx.fill();

    // 脸
    eye(ctx, -8.5, -5, 4.6, 5.6, 0, 0.5);
    eye(ctx, 8.5, -5, 4.6, 5.6, 0, 0.5);
    if (hpR > 0.66) {
      ctx.beginPath();
      ctx.arc(0, 4, 8, 0.2, Math.PI - 0.2);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#4A2A10';
      ctx.stroke();
    } else if (hpR > 0.33) {
      ctx.beginPath();
      ctx.moveTo(-7, 7);
      ctx.quadraticCurveTo(0, 3, 7, 7);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#4A2A10';
      ctx.stroke();
    } else {
      ell(ctx, 0, 7, 5, 4);
      ls(ctx, '#5A3216', 1.8);
    }

    // 裂纹
    if (hpR < 0.66) {
      ctx.beginPath();
      ctx.moveTo(14, -24);
      ctx.lineTo(9, -14);
      ctx.lineTo(15, -8);
      ctx.lineTo(10, -1);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(60,32,10,0.65)';
      ctx.stroke();
    }
    if (hpR < 0.33) {
      ctx.beginPath();
      ctx.moveTo(-16, -20);
      ctx.lineTo(-11, -10);
      ctx.lineTo(-17, -4);
      ctx.moveTo(-7, 16);
      ctx.lineTo(-2, 10);
      ctx.lineTo(4, 17);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(60,32,10,0.7)';
      ctx.stroke();
    }
    ctx.restore();
  };

  /* 樱桃炸弹 */
  P.cherrybomb = (ctx, t, o) => {
    const pulse = 1 + Math.sin(t * 14) * 0.05 * ((o.fuseRatio || 0) + 0.3);
    ctx.save();
    ctx.scale(pulse, pulse);
    // 梗
    ctx.beginPath();
    ctx.moveTo(-9, -44);
    ctx.quadraticCurveTo(-2, -56, 6, -50);
    ctx.moveTo(9, -52);
    ctx.quadraticCurveTo(4, -58, 6, -50);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#3E7A22';
    ctx.stroke();

    for (const [cx, cy, r, ph] of [[-12, -26, 17, 0], [11, -34, 16, 1.4]]) {
      ell(ctx, cx, cy, r, r * 0.96);
      ls(ctx, radial(ctx, cx, cy, 3, r + 2, '#F04B3C', '#A3140C'), 2.4);
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.32, cy - r * 0.38, r * 0.3, r * 0.22, -0.6, 0, 7);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fill();
      eye(ctx, cx - 4, cy - 2, 3.4, 4, 0, 0.6);
      eye(ctx, cx + 4.5, cy - 2, 3.4, 4, 0, 0.6);
    }
    ctx.restore();
  };

  /* 土豆雷 */
  P.potatomine = (ctx, t, o) => {
    const armed = o.armed;
    ell(ctx, 0, -16, 24, 15.5);
    ls(ctx, radial(ctx, 0, -16, 3, 26, '#D8B87A', '#8E6B36'), 2.3);
    // 斑点
    ctx.fillStyle = 'rgba(90,64,26,0.35)';
    for (const [x, y, r] of [[-11, -19, 2.4], [6, -12, 2], [-2, -22, 1.7], [13, -20, 1.9]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
    }
    if (!armed) {
      // 埋土状态：只露个头
      ctx.beginPath();
      ctx.ellipse(0, -2, 26, 8, 0, 0, 7);
      ctx.fillStyle = '#7A5A2E';
      ctx.fill();
      ell(ctx, 0, -22, 3, 2.4);
      ctx.fillStyle = '#4A3418';
      ctx.fill();
    } else {
      // 天线 + 红灯
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(0, -40);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#5A4520';
      ctx.stroke();
      const blink = 0.55 + Math.sin(t * 9) * 0.45;
      ell(ctx, 0, -43, 4.6, 4.6);
      ls(ctx, `rgba(230,60,40,${blink})`, 1.6, 'rgba(80,20,10,0.6)');
      eye(ctx, -8, -17, 3.4, 3.9, 0, 0.5);
      eye(ctx, 8, -17, 3.4, 3.9, 0, 0.5);
    }
  };

  /* 大嘴花 */
  P.chomper = (ctx, t, o) => {
    const chew = o.chewing ? 1 : 0;
    const open = o.bite ? 1 : 0;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-5, -14, 3, -26, 0, -34);
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#3E8E28';
    ctx.lineCap = 'round';
    ctx.stroke();
    leaf(ctx, -3, -8, -1, 1.1);
    leaf(ctx, 4, -18, 1, 0.9);

    ctx.save();
    ctx.translate(0, -52);
    const wob = Math.sin(t * 3 + (chew ? t * 6 : 0)) * (chew ? 0.1 : 0.03);
    ctx.rotate(wob);

    // 上颚
    ctx.save();
    ctx.translate(0, open * -10);
    ctx.rotate(-open * 0.35);
    ctx.beginPath();
    ctx.moveTo(-18, 2);
    ctx.bezierCurveTo(-20, -18, 10, -24, 20, -8);
    ctx.bezierCurveTo(22, 0, 6, 6, -18, 2);
    ls(ctx, radial(ctx, 0, -6, 3, 22, '#C85A9E', '#7C2C64'), 2.3);
    // 牙
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const x = -12 + i * 8;
      ctx.moveTo(x, 2);
      ctx.lineTo(x + 3.5, 9);
      ctx.lineTo(x + 7, 2);
    }
    ctx.fillStyle = '#FFF8E6';
    ctx.fill();
    ctx.restore();

    // 下颚
    ctx.save();
    ctx.translate(0, open * 9);
    ctx.rotate(open * 0.3);
    ctx.beginPath();
    ctx.moveTo(-18, 3);
    ctx.bezierCurveTo(-18, 16, 12, 20, 20, 6);
    ctx.bezierCurveTo(18, 0, 2, -2, -18, 3);
    ls(ctx, radial(ctx, 0, 6, 3, 20, '#B84A8C', '#6A2456'), 2.3);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const x = -10 + i * 8;
      ctx.moveTo(x, 3);
      ctx.lineTo(x + 3.5, -3);
      ctx.lineTo(x + 6.5, 3);
    }
    ctx.fillStyle = '#FFF8E6';
    ctx.fill();
    ctx.restore();

    // 眼睛
    eye(ctx, -4, -18, 3.6, 4.4, 0, 0.4);
    eye(ctx, 8, -19, 3.6, 4.4, 0, 0.4);
    ctx.restore();
  };

  /* 火爆辣椒 */
  P.jalapeno = (ctx, t, o) => {
    ctx.save();
    ctx.translate(0, -40);
    ctx.rotate(Math.sin(t * 2) * 0.04);
    ctx.beginPath();
    ctx.moveTo(-8, -18);
    ctx.bezierCurveTo(-22, -6, -20, 20, -6, 22);
    ctx.bezierCurveTo(8, 24, 14, 6, 8, -18);
    ctx.closePath();
    ls(ctx, grad(ctx, -14, -18, 12, 22, '#F2563E', '#A8100A'), 2.4);
    // 高光
    ctx.beginPath();
    ctx.ellipse(-9, 2, 3.4, 9, 0.2, 0, 7);
    ctx.fillStyle = 'rgba(255,220,200,0.35)';
    ctx.fill();
    // 梗
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(-2, -28, 6, -30);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#3E7A22';
    ctx.stroke();
    // 脸
    eye(ctx, -5, -6, 3.2, 3.8, 0, 0.5, true);
    eye(ctx, 5, -6, 3.2, 3.8, 0, 0.5, true);
    ctx.beginPath();
    ctx.arc(0, 6, 4.5, 0.3, Math.PI - 0.3);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#4A0A06';
    ctx.stroke();
    ctx.restore();
  };

  /* ---------------------------- 僵尸 ---------------------------- */

  const Z = {};

  /* 通用僵尸身体。o: { t, walk, armSwing, headTilt, flash, dead, eating, shield } */
  function zombieBody(ctx, p, o) {
    const t = o.t || 0;
    const walk = o.walk === undefined ? 1 : o.walk;   // 0..1 行走幅度
    const ph = o.phase || 0;

    // ---------- 腿 ----------
    const swing = Math.sin(t * 5.2 + ph) * 8 * walk;
    const skin = '#A9C084', skinS = '#8AA167';
    const suit = '#5E5B6E', suitS = '#43414F';

    for (const s of [-1, 1]) {
      const off = s > 0 ? swing : -swing;
      ctx.beginPath();
      ctx.moveTo(s * 5, -34);
      ctx.quadraticCurveTo(s * 7 + off * 0.4, -18, s * 6 + off * 0.7, -2);
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#3A3947';
      ctx.lineCap = 'round';
      ctx.stroke();
      // 鞋
      ell(ctx, s * 6 + off * 0.7 + 2 * s, -2, 8, 5);
      ls(ctx, '#2B2A35', 1.6);
    }

    // ---------- 躯干 ----------
    ctx.save();
    ctx.translate(0, -34);
    ctx.rotate(Math.sin(t * 2.6 + ph) * 0.035 * walk);
    // 西装外套
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.bezierCurveTo(-17, -14, -13, -26, -6, -28);
    ctx.lineTo(6, -28);
    ctx.bezierCurveTo(13, -26, 17, -14, 14, 2);
    ctx.closePath();
    ls(ctx, grad(ctx, -14, 0, 14, 0, suit, suitS), 2.2);
    // 衬衫 V
    ctx.beginPath();
    ctx.moveTo(-6, -27);
    ctx.lineTo(0, -10);
    ctx.lineTo(7, -27);
    ctx.closePath();
    ls(ctx, '#D8D2C0', 1.4);
    // 领带
    ctx.beginPath();
    ctx.moveTo(-2, -24);
    ctx.lineTo(2, -24);
    ctx.lineTo(3, -8);
    ctx.lineTo(0, -4);
    ctx.lineTo(-3, -8);
    ctx.closePath();
    ls(ctx, '#8E2B2B', 1.3);
    // 破洞
    ctx.beginPath();
    ctx.arc(9, -18, 2.6, 0, 7);
    ctx.fillStyle = 'rgba(20,18,26,0.55)';
    ctx.fill();
    ctx.restore();

    // ---------- 手臂（双臂向左前方伸出，僵尸面向左）----------
    const armWave = Math.sin(t * 5.2 + ph + 1) * 4 * walk;
    for (const s of [0, 1]) {
      const dy = s ? armWave : -armWave;
      const ay = -28 + dy * 0.4;
      // 袖子
      ctx.beginPath();
      ctx.moveTo(11, ay - 4);
      ctx.lineTo(-2, ay - 3);
      ctx.lineWidth = 9;
      ctx.strokeStyle = s ? suitS : suit;
      ctx.stroke();
      // 手臂
      ctx.beginPath();
      ctx.moveTo(8, ay);
      ctx.quadraticCurveTo(-10, ay - 6 + dy, -22, ay + 3 + dy);
      ctx.lineWidth = 8;
      ctx.strokeStyle = skinS;
      ctx.lineCap = 'round';
      ctx.stroke();
      // 手
      ell(ctx, -25, ay + 4 + dy, 5.5, 4.6);
      ls(ctx, skin, 1.6);
    }

    // ---------- 头 ----------
    ctx.save();
    ctx.translate(0, -40);
    const tilt = (o.headTilt || 0) + Math.sin(t * 2.2 + ph) * 0.05;
    ctx.rotate(tilt);
    // 脖子
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, 14);
    ctx.lineWidth = 7;
    ctx.strokeStyle = skinS;
    ctx.stroke();
    // 头骨
    ell(ctx, 0, -8, 13.5, 15.5);
    ls(ctx, radial(ctx, 0, -8, 3, 17, skin, skinS), 2.3);
    // 下颌
    ctx.beginPath();
    ctx.moveTo(-8, 3);
    ctx.quadraticCurveTo(0, 12, 9, 2);
    ls(ctx, skin, 1.8);
    // 耳朵
    ell(ctx, -13, -7, 3, 4.4);
    ls(ctx, skinS, 1.4);
    // 眼睛（凹陷发黑）
    ctx.beginPath();
    ctx.ellipse(-5, -11, 4, 3.6, -0.12, 0, 7);
    ctx.fillStyle = 'rgba(40,50,30,0.55)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(5.5, -11, 4, 3.6, 0.12, 0, 7);
    ctx.fillStyle = 'rgba(40,50,30,0.55)';
    ctx.fill();
    ell(ctx, -5, -11, 1.9, 1.9);
    ctx.fillStyle = '#12100E';
    ctx.fill();
    ell(ctx, 5.5, -11, 1.9, 1.9);
    ctx.fillStyle = '#12100E';
    ctx.fill();
    // 嘴 + 牙
    ctx.beginPath();
    ctx.moveTo(-6, -1);
    ctx.quadraticCurveTo(0, 4, 7, -1);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#3A3226';
    ctx.stroke();
    ctx.fillStyle = '#FFF6DE';
    for (let i = 0; i < 3; i++) {
      const x = -4.5 + i * 4.6;
      ctx.fillRect(x, -1.5, 3, 3.4);
    }
    ctx.strokeStyle = 'rgba(60,50,35,0.45)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-4.5, -1.5, 12.5, 3.4);
    // 头顶稀疏短发
    ctx.beginPath();
    ctx.moveTo(-4, -21);
    ctx.lineTo(-5.5, -24.5);
    ctx.moveTo(0, -22.5);
    ctx.lineTo(0.5, -26);
    ctx.moveTo(4, -21);
    ctx.lineTo(5.5, -24);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#3E3A2E';
    ctx.stroke();
    ctx.restore();
  }

  /* 路障 */
  function drawCone(ctx, t) {
    ctx.save();
    ctx.translate(0, -40);
    ctx.rotate(-0.06);
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(11, 3);
    ctx.quadraticCurveTo(0, 6, -11, 3);
    ctx.closePath();
    ls(ctx, grad(ctx, -11, 0, 11, 0, '#F2A03C', '#C06A12'), 2.2);
    // 反光条
    ctx.beginPath();
    ctx.moveTo(-5.5, -9);
    ctx.lineTo(5.5, -9);
    ctx.lineTo(7, -2);
    ctx.lineTo(-7, -2);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,238,200,0.75)';
    ctx.fill();
    // 底座
    ell(ctx, 0, 3, 13, 3.8);
    ls(ctx, '#B8600F', 1.8);
    ctx.restore();
  }

  /* 铁桶 */
  function drawBucket(ctx, t) {
    ctx.save();
    ctx.translate(0, -44);
    ctx.beginPath();
    ctx.moveTo(-15, 10);
    ctx.lineTo(-13, -24);
    ctx.lineTo(13, -24);
    ctx.lineTo(15, 10);
    ctx.closePath();
    ls(ctx, grad(ctx, -15, 0, 15, 0, '#B9BDC4', '#6E7278'), 2.2);
    // 桶沿
    ell(ctx, 0, -24, 13.5, 3.8);
    ls(ctx, '#D6DAE0', 1.8);
    // 高光条
    ctx.beginPath();
    ctx.moveTo(-8, 7);
    ctx.lineTo(-7, -21);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.stroke();
    // 锈斑
    ctx.beginPath();
    ctx.arc(6, -6, 3, 0, 7);
    ctx.fillStyle = 'rgba(120,70,30,0.4)';
    ctx.fill();
    ctx.restore();
  }

  /* 橄榄球头盔 */
  function drawHelmet(ctx, t) {
    ctx.save();
    ctx.translate(0, -44);
    ell(ctx, 0, -14, 16, 15);
    ls(ctx, grad(ctx, -16, -26, 16, -2, '#C8302B', '#7A1512'), 2.2);
    // 面罩
    ctx.beginPath();
    ctx.moveTo(-14, -12);
    ctx.quadraticCurveTo(-21, -3, -12, 3);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#E4E0D6';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-15, -7);
    ctx.lineTo(-5, -5);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#E4E0D6';
    ctx.stroke();
    // 条纹
    ctx.beginPath();
    ctx.moveTo(0, -29);
    ctx.lineTo(0, -13);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.stroke();
    ctx.restore();
  }

  /* 撑杆（扛在肩后，向后上方倾斜，略带弯曲的竹竿） */
  function drawPole(ctx, t) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(16, -30);
    ctx.quadraticCurveTo(26, -66, 29, -100);
    // 深色底边
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#5E4520';
    ctx.stroke();
    // 竿身
    ctx.beginPath();
    ctx.moveTo(16, -30);
    ctx.quadraticCurveTo(26, -66, 29, -100);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#B08A46';
    ctx.stroke();
    // 竿身高光
    ctx.beginPath();
    ctx.moveTo(17, -32);
    ctx.quadraticCurveTo(25, -66, 27.6, -96);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(240,214,150,0.55)';
    ctx.stroke();
    ctx.restore();
  }

  /* 旗帜 */
  function drawFlag(ctx, t) {
    ctx.save();
    ctx.translate(25, -86);
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, 58);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#8A6A3A';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.quadraticCurveTo(17, 6 + Math.sin(t * 6) * 2, 24, 12);
    ctx.quadraticCurveTo(15, 17, 0, 23);
    ctx.closePath();
    ls(ctx, '#B33A3A', 1.8);
    ctx.restore();
  }

  Z.normal = (ctx, o) => zombieBody(ctx, 'normal', o);

  Z.cone = (ctx, o) => {
    zombieBody(ctx, 'cone', o);
    drawCone(ctx, o.t || 0);
  };

  Z.bucket = (ctx, o) => {
    zombieBody(ctx, 'bucket', o);
    drawBucket(ctx, o.t || 0);
  };

  Z.football = (ctx, o) => {
    // 橄榄球僵尸：更壮，穿球衣
    ctx.save();
    ctx.scale(1.1, 1.02);
    zombieBody(ctx, 'football', o);
    ctx.restore();
    drawHelmet(ctx, o.t || 0);
  };

  Z.pole = (ctx, o) => {
    zombieBody(ctx, 'pole', o);
    drawPole(ctx, o.t || 0);
  };

  Z.flag = (ctx, o) => {
    zombieBody(ctx, 'flag', o);
    drawFlag(ctx, o.t || 0);
  };

  /* -------------------- 新增僵尸装备 -------------------- */

  function drawPaper(ctx, t) {
    ctx.save();
    ctx.translate(-20, -48);
    ctx.rotate(-0.12);
    ctx.beginPath();
    ctx.rect(-17, -22, 30, 40);
    ls(ctx, '#F2EAD2', 1.8);
    ctx.strokeStyle = 'rgba(90,80,60,0.45)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(-13, -16 + i * 5.5);
      ctx.lineTo(8, -16 + i * 5.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDoor(ctx, t) {
    ctx.save();
    ctx.translate(-24, -46);
    ctx.rotate(-0.05);
    ctx.beginPath();
    ctx.rect(-9, -30, 20, 62);
    ls(ctx, grad(ctx, -9, 0, 11, 0, '#B4B9C0', '#6C7178'), 2.2);
    ctx.strokeStyle = 'rgba(45,50,56,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-7 + i * 5, -27);
      ctx.lineTo(-7 + i * 5, 29);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(6, 2, 2.6, 0, 7);
    ctx.fillStyle = '#4A4F55';
    ctx.fill();
    ctx.beginPath();
    ctx.rect(-11, -32, 24, 5);
    ls(ctx, '#8A9098', 1.6);
    ctx.restore();
  }

  function drawLadder(ctx, t) {
    ctx.save();
    ctx.translate(-4, -52);
    ctx.rotate(-0.55);
    for (const dx of [-7, 7]) {
      ctx.beginPath();
      ctx.moveTo(dx, -34);
      ctx.lineTo(dx, 40);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#C09A55';
      ctx.stroke();
    }
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#B08A45';
    for (let i = 0; i < 6; i++) {
      const y = -30 + i * 13;
      ctx.beginPath();
      ctx.moveTo(-7, y);
      ctx.lineTo(7, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPogo(ctx, t) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -30);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#9AA0A8';
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const y = -2 - i * 5;
      ctx.moveTo(-7, y);
      ctx.lineTo(7, y - 3);
    }
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#7A8088';
    ctx.stroke();
    ell(ctx, 0, -30, 11, 3.4);
    ls(ctx, '#6A7078', 1.6);
    ctx.beginPath();
    ctx.moveTo(-12, -34);
    ctx.lineTo(12, -34);
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = '#8A9098';
    ctx.stroke();
  }

  function drawBalloon(ctx, t) {
    const sway = Math.sin(t * 2.2) * 4;
    ctx.beginPath();
    ctx.moveTo(0, -86);
    ctx.quadraticCurveTo(sway * 0.5, -105, sway, -122);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(240,240,240,0.75)';
    ctx.stroke();
    ctx.save();
    ctx.translate(sway, -142);
    ell(ctx, 0, 0, 17, 21);
    ls(ctx, radial(ctx, 0, 0, 2, 22, '#F26A5A', '#B01E14'), 2);
    ctx.beginPath();
    ctx.moveTo(-4, 19);
    ctx.lineTo(0, 24);
    ctx.lineTo(4, 19);
    ctx.closePath();
    ctx.fillStyle = '#C03024';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-6, -7, 4.4, 6, -0.5, 0, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fill();
    ctx.restore();
  }

  function drawClown(ctx, t) {
    ctx.save();
    ctx.translate(0, -58);
    ctx.rotate(Math.sin(t * 4) * 0.08);
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(0, -26);
    ctx.lineTo(12, 0);
    ctx.closePath();
    ls(ctx, grad(ctx, -12, 0, 12, -26, '#F0D24A', '#C88A10'), 2);
    ell(ctx, 0, -26, 4.4, 4.4);
    ls(ctx, '#E2503A', 1.6);
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(0, -33, 15, 6, 0, 0, 7);
    ctx.fillStyle = 'rgba(235,90,140,0.9)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(120,20,60,0.6)';
    ctx.stroke();
  }

  function drawSnorkel(ctx, t) {
    ctx.save();
    ctx.translate(-2, -48);
    ell(ctx, 0, 0, 13, 8);
    ls(ctx, 'rgba(150,220,240,0.55)', 2.2, 'rgba(30,50,60,0.7)');
    ell(ctx, -5, -1, 4.4, 3.6);
    ctx.fillStyle = '#12202A';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, -4);
    ctx.quadraticCurveTo(18, -20, 14, -34);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#E8C24A';
    ctx.stroke();
    ctx.restore();
  }

  function drawDuck(ctx, t) {
    ctx.save();
    ctx.translate(0, -18);
    ell(ctx, 0, 0, 24, 9);
    ls(ctx, grad(ctx, -24, 0, 24, 0, '#FFC93C', '#E07A10'), 2);
    ell(ctx, 0, -2, 24, 6);
    ls(ctx, 'rgba(255,255,255,0.35)', 1.2);
    ctx.restore();
  }

  function drawDolphin(ctx, t) {
    ctx.save();
    ctx.translate(2, -6);
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.bezierCurveTo(-14, -14, 12, -14, 26, -2);
    ctx.bezierCurveTo(14, 6, -12, 8, -26, 0);
    ctx.closePath();
    ls(ctx, grad(ctx, -26, 0, 26, 0, '#9FC4DC', '#4F7A98'), 2);
    ctx.beginPath();
    ctx.moveTo(-24, -1);
    ctx.lineTo(-34, -10);
    ctx.lineTo(-34, 6);
    ctx.closePath();
    ls(ctx, '#5E8AA8', 1.8);
    ctx.beginPath();
    ctx.arc(16, -4, 1.8, 0, 7);
    ctx.fillStyle = '#1A2A34';
    ctx.fill();
    ctx.restore();
  }

  function drawZomboni(ctx, t) {
    ctx.save();
    ctx.translate(0, -6);
    ctx.beginPath();
    ctx.moveTo(-30, 0);
    ctx.lineTo(-26, -30);
    ctx.lineTo(26, -30);
    ctx.lineTo(32, 0);
    ctx.closePath();
    ls(ctx, grad(ctx, 0, -30, 0, 0, '#7FB8D8', '#2E6484'), 2.2);
    ctx.beginPath();
    ctx.moveTo(-16, -30);
    ctx.lineTo(-12, -48);
    ctx.lineTo(10, -48);
    ctx.lineTo(14, -30);
    ctx.closePath();
    ls(ctx, 'rgba(180,225,245,0.65)', 2);
    ctx.beginPath();
    ctx.moveTo(-30, 0);
    ctx.lineTo(-42, -12);
    ctx.lineTo(-30, -22);
    ctx.closePath();
    ls(ctx, '#B9C4CC', 2);
    ell(ctx, -16, 0, 8, 7);
    ls(ctx, '#2A3038', 1.8);
    ell(ctx, 16, 0, 8, 7);
    ls(ctx, '#2A3038', 1.8);
    ctx.restore();
  }

  function drawCatapultParts(ctx, t) {
    ctx.save();
    ctx.translate(0, -6);
    ctx.beginPath();
    ctx.moveTo(-30, 0);
    ctx.lineTo(-22, -34);
    ctx.lineTo(22, -34);
    ctx.lineTo(30, 0);
    ctx.closePath();
    ls(ctx, grad(ctx, -30, 0, 30, 0, '#B08A54', '#7A5426'), 2.2);
    ctx.save();
    ctx.translate(6, -34);
    ctx.rotate(-0.9);
    ctx.beginPath();
    ctx.rect(-3, -30, 6, 30);
    ls(ctx, '#9A6E3C', 1.8);
    ell(ctx, 0, -32, 8, 7);
    ls(ctx, '#8A8F96', 1.8);
    ctx.restore();
    ell(ctx, -18, 0, 7, 7);
    ls(ctx, '#3A3026', 1.8);
    ell(ctx, 18, 0, 7, 7);
    ls(ctx, '#3A3026', 1.8);
    ctx.restore();
  }

  function drawBungee(ctx, t) {
    ctx.beginPath();
    ctx.moveTo(0, -160);
    ctx.lineTo(0, -84);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(230,230,230,0.7)';
    ctx.stroke();
    ell(ctx, 0, -84, 5, 5);
    ctx.fillStyle = '#9AA0A8';
    ctx.fill();
  }

  function drawDancer(ctx, t) {
    ctx.save();
    ctx.translate(0, -58);
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ctx.lineTo(Math.cos(a) * (15 + (i % 2) * 5), Math.sin(a) * (14 + (i % 2) * 5));
    }
    ctx.closePath();
    ls(ctx, '#2A2218', 2);
    ctx.fillStyle = 'rgba(240,220,120,0.85)';
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + t * 0.6;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 9, Math.sin(a) * 8, 1.5, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }

  Z.news = (ctx, o) => { zombieBody(ctx, 'news', o); drawPaper(ctx, o.t || 0); };
  Z.door = (ctx, o) => { zombieBody(ctx, 'door', o); drawDoor(ctx, o.t || 0); };
  Z.ladder = (ctx, o) => { zombieBody(ctx, 'ladder', o); drawLadder(ctx, o.t || 0); };
  Z.pogo = (ctx, o) => { zombieBody(ctx, 'pogo', o); drawPogo(ctx, o.t || 0); };
  Z.balloon = (ctx, o) => { zombieBody(ctx, 'balloon', o); drawBalloon(ctx, o.t || 0); };
  Z.jackbox = (ctx, o) => { zombieBody(ctx, 'jackbox', o); drawClown(ctx, o.t || 0); };
  Z.snokel = (ctx, o) => { zombieBody(ctx, 'snokel', o); drawSnorkel(ctx, o.t || 0); };
  Z.duck = (ctx, o) => { zombieBody(ctx, 'duck', o); drawDuck(ctx, o.t || 0); };
  Z.dolphin = (ctx, o) => { zombieBody(ctx, 'dolphin', o); drawDolphin(ctx, o.t || 0); };
  Z.zomboni = (ctx, o) => { zombieBody(ctx, 'zomboni', o); drawZomboni(ctx, o.t || 0); };
  Z.catapult = (ctx, o) => { zombieBody(ctx, 'catapult', o); drawCatapultParts(ctx, o.t || 0); };
  Z.bungee = (ctx, o) => { drawBungee(ctx, o.t || 0); zombieBody(ctx, 'bungee', o); };
  Z.dancer = (ctx, o) => { zombieBody(ctx, 'dancer', o); drawDancer(ctx, o.t || 0); };

  Z.gargantuar = (ctx, o) => {
    ctx.save();
    ctx.scale(1.52, 1.58);
    zombieBody(ctx, 'gargantuar', o);
    ctx.restore();
    ctx.save();
    ctx.translate(-30, -70);
    ctx.rotate(-0.15);
    ctx.beginPath();
    ctx.rect(-4, -46, 8, 96);
    ls(ctx, '#8A6A44', 2);
    ctx.restore();
  };

  Z.imp = (ctx, o) => {
    ctx.save();
    ctx.scale(0.64, 0.64);
    zombieBody(ctx, 'imp', o);
    ctx.restore();
  };

  /* ---------------------------- 蘑菇通用 ---------------------------- */
  /* o: capR 帽半径, capH 帽高, stemH 茎高, c0/c1 帽色, s0/s1 茎色,
        spots 斑点数, spotColor, glow 发光色, face 是否带脸 */
  function shroom(ctx, t, o) {
    const capR = o.capR || 21;
    const capH = o.capH || 15;
    const stemH = o.stemH || 17;
    const br = 1 + Math.sin(t * 2.1 + (o.ph || 0)) * 0.022;

    if (o.glow) {
      const g = ctx.createRadialGradient(0, -stemH - capH, 2, 0, -stemH - capH, capR * 2.1);
      g.addColorStop(0, o.glow);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -stemH - capH, capR * 2.1, 0, 7);
      ctx.fill();
    }

    ctx.save();
    ctx.scale(br, 1);

    // 茎
    ctx.beginPath();
    ctx.moveTo(-8.5, 0);
    ctx.quadraticCurveTo(-9.5, -stemH * 0.6, -7.5, -stemH);
    ctx.lineTo(7.5, -stemH);
    ctx.quadraticCurveTo(9.5, -stemH * 0.6, 8.5, 0);
    ctx.closePath();
    ls(ctx, grad(ctx, -8, 0, 8, 0, o.s0 || '#E8DCC0', o.s1 || '#BFB08C'), 2);

    // 帽
    ctx.beginPath();
    ctx.moveTo(-capR, -stemH + 3);
    ctx.bezierCurveTo(-capR * 1.02, -stemH - capH * 1.85, capR * 1.02, -stemH - capH * 1.85, capR, -stemH + 3);
    ctx.quadraticCurveTo(0, -stemH + 7.5, -capR, -stemH + 3);
    ctx.closePath();
    ls(ctx, radial(ctx, 0, -stemH - capH * 0.7, 3, capR * 1.15, o.c0, o.c1), 2.2);

    // 斑点
    const spots = o.spots === undefined ? 3 : o.spots;
    ctx.fillStyle = o.spotColor || 'rgba(255,255,255,0.78)';
    for (let i = 0; i < spots; i++) {
      const a = -2.55 + (i / Math.max(1, spots - 1)) * 2.0;
      const rr = capR * 0.62;
      const sx = Math.cos(a) * rr;
      const sy = -stemH - capH * 0.55 + Math.sin(a) * rr * 0.42;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 3.2, 2.4, a * 0.2, 0, 7);
      ctx.fill();
    }

    // 脸
    if (o.face !== false) {
      eye(ctx, -4.2, -stemH + 8, 3.2, 3.8, 0, 0.4);
      eye(ctx, 4.2, -stemH + 8, 3.2, 3.8, 0, 0.4);
    }
    ctx.restore();
  }

  P.puffshroom = (ctx, t) => shroom(ctx, t, {
    capR: 15, capH: 11, stemH: 13,
    c0: '#C9A6D8', c1: '#7E5A96', s0: '#EFE6F5', s1: '#C4B4CE',
  });

  P.sunshroom = (ctx, t, o) => {
    const grown = o.grown;
    shroom(ctx, t, {
      capR: grown ? 24 : 15, capH: grown ? 16 : 11, stemH: grown ? 19 : 13,
      c0: '#FFE066', c1: '#E8961A', s0: '#F5EBD0', s1: '#CDBB92',
      spotColor: 'rgba(255,255,255,0.85)', spots: 4,
      glow: 'rgba(255,220,90,0.34)',
    });
  };

  P.fumeshroom = (ctx, t, o) => {
    shroom(ctx, t, {
      capR: 29, capH: 17, stemH: 20,
      c0: '#B98BC9', c1: '#5E3A72', s0: '#EDE5F2', s1: '#B8A8C4',
      spots: 4, spotColor: 'rgba(240,220,255,0.6)',
    });
    // 喷出的孢子
    ctx.save();
    ctx.globalAlpha = 0.34;
    for (let i = 0; i < 3; i++) {
      const p = ((t * 0.5 + i * 0.33) % 1);
      ctx.beginPath();
      ctx.arc(24 + p * 22, -30 + Math.sin(p * 6 + i) * 5, 9 * (1 - p * 0.4), 0, 7);
      ctx.fillStyle = 'rgba(214,190,236,0.9)';
      ctx.fill();
    }
    ctx.restore();
  };

  P.hypnoshroom = (ctx, t) => shroom(ctx, t, {
    capR: 21, capH: 15, stemH: 17,
    c0: '#F09AC4', c1: '#B03A78', s0: '#FBEFF5', s1: '#D3A9C0',
    spotColor: 'rgba(255,230,245,0.85)',
  });

  P.iceshroom = (ctx, t) => {
    shroom(ctx, t, {
      capR: 21, capH: 15, stemH: 17,
      c0: '#BFEFFF', c1: '#3E9FC4', s0: '#EFFAFF', s1: '#A8CFDD',
      spotColor: 'rgba(255,255,255,0.9)',
      glow: 'rgba(160,230,255,0.3)',
    });
    ctx.save();
    ctx.strokeStyle = 'rgba(220,248,255,0.8)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + t * 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 26, -34 + Math.sin(a) * 9);
      ctx.lineTo(Math.cos(a) * 32, -34 + Math.sin(a) * 11);
      ctx.stroke();
    }
    ctx.restore();
  };

  P.doomshroom = (ctx, t) => {
    shroom(ctx, t, {
      capR: 27, capH: 18, stemH: 19,
      c0: '#7A4E8E', c1: '#33194A', s0: '#D8CCE2', s1: '#9A87AC',
      spots: 5, spotColor: 'rgba(210,60,70,0.8)',
      face: false,
    });
    // 骷髅眼
    ctx.fillStyle = '#1A0E24';
    ctx.beginPath();
    ctx.ellipse(-7, -32, 4.4, 5.2, -0.2, 0, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(7, -32, 4.4, 5.2, 0.2, 0, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(230,90,100,0.9)';
    ctx.beginPath();
    ctx.arc(-7, -32, 1.8, 0, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(7, -32, 1.8, 0, 7);
    ctx.fill();
  };

  P.gravesbuster = (ctx, t) => {
    // 绿色吞噬者：一张大口
    const open = 0.5 + Math.sin(t * 3) * 0.28;
    ctx.save();
    ctx.translate(0, -22);
    ctx.beginPath();
    ctx.moveTo(-24, 2);
    ctx.bezierCurveTo(-16, -22 - open * 6, 16, -22 - open * 6, 24, 2);
    ctx.bezierCurveTo(12, 20, -12, 20, -24, 2);
    ls(ctx, radial(ctx, 0, -4, 3, 26, '#7CBF3A', '#3C7A18'), 2.3);
    ctx.beginPath();
    ctx.moveTo(-16, -6);
    ctx.quadraticCurveTo(0, -2 - open * 8, 16, -6);
    ctx.quadraticCurveTo(0, 6 + open * 4, -16, -6);
    ctx.fillStyle = '#3A1E14';
    ctx.fill();
    ctx.fillStyle = '#FFF6E0';
    for (let i = 0; i < 4; i++) {
      const x = -12 + i * 8;
      ctx.beginPath();
      ctx.moveTo(x, -3);
      ctx.lineTo(x + 3.4, 3 + open * 2);
      ctx.lineTo(x + 6.6, -3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  /* ---------------------------- 水面 / 地面 ---------------------------- */
  P.lilypad = (ctx, t) => {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -4, 27, 11, 0, 0, 7);
    ls(ctx, radial(ctx, 0, -6, 3, 28, '#8FD44B', '#3E8C24'), 2.2);
    // 缺口
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(22, -11);
    ctx.lineTo(20, -1);
    ctx.closePath();
    ctx.fillStyle = 'rgba(70,150,180,0.55)';
    ctx.fill();
    // 叶脉
    ctx.strokeStyle = 'rgba(40,100,20,0.35)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      const a = -0.6 + i * 0.5;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(Math.cos(a) * 24, -4 + Math.sin(a) * 9);
      ctx.stroke();
    }
    ctx.restore();
  };

  P.spikeweed = (ctx, t) => {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 17 - 7, 4);
      ctx.lineTo(i * 17, -16);
      ctx.lineTo(i * 17 + 7, 4);
      ctx.closePath();
      ls(ctx, grad(ctx, 0, -16, 0, 4, '#B9C4C8', '#6A757A'), 1.8);
    }
    // 底座
    ctx.beginPath();
    ctx.ellipse(0, 5, 26, 6, 0, 0, 7);
    ctx.fillStyle = 'rgba(40,70,20,0.35)';
    ctx.fill();
  };

  P.torchwood = (ctx, t) => {
    // 木桩
    ctx.beginPath();
    ctx.moveTo(-13, 2);
    ctx.lineTo(-11, -34);
    ctx.lineTo(11, -34);
    ctx.lineTo(13, 2);
    ctx.closePath();
    ls(ctx, grad(ctx, -13, 0, 13, 0, '#A87A46', '#6E4A22'), 2.2);
    // 年轮
    ell(ctx, 0, -34, 11, 3.6);
    ls(ctx, '#C79A62', 1.8);
    // 火焰
    const f = Math.sin(t * 11) * 2.4;
    for (let i = 2; i >= 0; i--) {
      const s = 1 - i * 0.28;
      ctx.beginPath();
      ctx.moveTo(-11 * s, -34);
      ctx.bezierCurveTo(-13 * s, -46 * s + f, -4 * s, -56 * s - f, 0, -60 * s);
      ctx.bezierCurveTo(4 * s, -56 * s + f, 13 * s, -46 * s - f, 11 * s, -34);
      ctx.closePath();
      ctx.fillStyle = ['rgba(255,120,20,0.9)', 'rgba(255,190,40,0.95)', 'rgba(255,248,180,0.95)'][i];
      ctx.fill();
    }
  };

  P.tallnut = (ctx, t, o) => {
    ctx.save();
    ctx.scale(1, 1.32);          // 只拉长，底边保持在原点
    P.wallnut(ctx, t, o);
    ctx.restore();
  };

  P.pumpkin = (ctx, t, o) => {
    ctx.save();
    if (o.shell) ctx.globalAlpha *= 0.62;   // 外壳模式：半透明罩在植物外面
    ctx.translate(0, -32);
    // 瓜体
    ell(ctx, 0, 0, 28, 30);
    ls(ctx, radial(ctx, 0, 0, 3, 32, '#F2A03C', '#B85A10'), 2.4);
    // 瓣纹
    ctx.strokeStyle = 'rgba(120,55,10,0.4)';
    ctx.lineWidth = 1.6;
    for (const dx of [-14, -5, 5, 14]) {
      ctx.beginPath();
      ctx.moveTo(dx, -27);
      ctx.quadraticCurveTo(dx * 1.25, 0, dx, 27);
      ctx.stroke();
    }
    // 蒂
    ctx.beginPath();
    ctx.moveTo(-3, -29);
    ctx.quadraticCurveTo(-5, -38, 3, -39);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#5A7A22';
    ctx.stroke();
    // 镂空口（可看到里面的植物）
    ctx.beginPath();
    ctx.ellipse(0, 6, 17, 14, 0, 0, 7);
    ctx.fillStyle = 'rgba(30,16,6,0.55)';
    ctx.fill();
    // 脸（外壳模式不画脸）
    if (!o.shell) {
      ctx.fillStyle = '#FFE08A';
      ctx.beginPath();
      ctx.moveTo(-13, -8);
      ctx.lineTo(-5, -8);
      ctx.lineTo(-9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(13, -8);
      ctx.lineTo(5, -8);
      ctx.lineTo(9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-12, 12);
      ctx.lineTo(-6, 7);
      ctx.lineTo(0, 12);
      ctx.lineTo(6, 7);
      ctx.lineTo(12, 12);
      ctx.lineTo(8, 18);
      ctx.lineTo(-8, 18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  P.flowerpot = (ctx, t) => {
    ctx.beginPath();
    ctx.moveTo(-19, -26);
    ctx.lineTo(19, -26);
    ctx.lineTo(14, 4);
    ctx.lineTo(-14, 4);
    ctx.closePath();
    ls(ctx, grad(ctx, -19, 0, 19, 0, '#D9855A', '#9A4A28'), 2.2);
    // 盆沿
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-22, -32, 44, 8, 3) : ctx.rect(-22, -32, 44, 8);
    ls(ctx, '#E8A074', 2);
    // 土
    ell(ctx, 0, -27, 17, 3.6);
    ctx.fillStyle = '#5A4028';
    ctx.fill();
  };

  P.garlic = (ctx, t) => {
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.bezierCurveTo(14, -28, 22, -12, 18, 2);
    ctx.bezierCurveTo(8, 6, -8, 6, -18, 2);
    ctx.bezierCurveTo(-22, -12, -14, -28, 0, -34);
    ctx.closePath();
    ls(ctx, radial(ctx, 0, -14, 3, 26, '#FFFDF2', '#D8CFB8'), 2.2);
    ctx.strokeStyle = 'rgba(160,140,110,0.45)';
    ctx.lineWidth = 1.3;
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.moveTo(dx * 0.4, -30);
      ctx.quadraticCurveTo(dx * 1.4, -12, dx, 2);
      ctx.stroke();
    }
    eye(ctx, -5, -12, 3.2, 3.6, 0, 0.4);
    eye(ctx, 5, -12, 3.2, 3.6, 0, 0.4);
    ctx.beginPath();
    ctx.arc(0, -2, 4.6, 0.3, Math.PI - 0.3);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#7A6A50';
    ctx.stroke();
  };

  P.marigold = (ctx, t) => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-3, -18, 0, -30);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#3E8E28';
    ctx.stroke();
    leaf(ctx, -2, -8, -1, 1);
    leaf(ctx, 2, -16, 1, 0.85);
    ctx.save();
    ctx.translate(0, -46);
    for (let i = 0; i < 10; i++) {
      ctx.save();
      ctx.rotate((i / 10) * Math.PI * 2 + Math.sin(t) * 0.04);
      ell(ctx, 0, -14, 7, 10);
      ls(ctx, grad(ctx, 0, -24, 0, -6, '#FFD24A', '#F08A1E'), 1.8);
      ctx.restore();
    }
    ell(ctx, 0, 0, 10, 10);
    ls(ctx, '#F5A623', 2);
    ell(ctx, 0, 0, 5, 5);
    ls(ctx, '#C46A0E', 1.6);
    ctx.restore();
  };

  P.squash = (ctx, t, o) => {
    const rage = o.bite ? 1 : 0;
    ctx.save();
    ctx.translate(0, -22);
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.bezierCurveTo(22, -20, 26, 8, 0, 14);
    ctx.bezierCurveTo(-26, 8, -22, -20, 0, -22);
    ctx.closePath();
    ls(ctx, radial(ctx, 0, -4, 3, 28, '#B8DC5A', '#5E8E1E'), 2.3);
    // 纹路
    ctx.strokeStyle = 'rgba(60,100,20,0.35)';
    ctx.lineWidth = 1.4;
    for (const dx of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.moveTo(dx, -20);
      ctx.quadraticCurveTo(dx * 1.2, -2, dx, 12);
      ctx.stroke();
    }
    // 蒂
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(-2, -30);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#3E6A18';
    ctx.stroke();
    // 凶脸
    eye(ctx, -7, -8, 4, 4.6, 0, 0.5, true);
    eye(ctx, 7, -8, 4, 4.6, 0, 0.5, true);
    ctx.beginPath();
    ctx.arc(0, 3, 7 + rage * 2, 0.25, Math.PI - 0.25);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#2A4A0E';
    ctx.stroke();
    ctx.restore();
  };

  /* ---------------------------- 投手 ---------------------------- */
  function pult(ctx, t, o) {
    const fire = o.recoil || 0;
    // 底座
    ctx.beginPath();
    ctx.moveTo(-20, 2);
    ctx.lineTo(-15, -18);
    ctx.lineTo(15, -18);
    ctx.lineTo(20, 2);
    ctx.closePath();
    ls(ctx, grad(ctx, -20, 0, 20, 0, '#B88A54', '#7A5426'), 2.2);
    // 支点
    ell(ctx, 0, -22, 6, 6);
    ls(ctx, '#8A6438', 1.8);
    // 摆臂
    ctx.save();
    ctx.translate(0, -22);
    ctx.rotate(-0.5 + fire * 0.9);
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.lineTo(-3, -24);
    ctx.lineTo(3, -24);
    ctx.lineTo(3, 0);
    ctx.closePath();
    ls(ctx, '#9A6E3C', 1.8);
    // 弹药
    if (o.ammo === 'cabbage') {
      ell(ctx, 0, -28, 10, 9);
      ls(ctx, radial(ctx, 0, -28, 2, 11, '#C8E86A', '#5E9E24'), 1.8);
    } else if (o.ammo === 'kernel') {
      ell(ctx, 0, -28, 8, 9);
      ls(ctx, grad(ctx, 0, -36, 0, -20, '#FFE066', '#E0A020'), 1.8);
      ctx.fillStyle = 'rgba(200,140,20,0.5)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(-3 + (i % 2) * 6, -32 + Math.floor(i / 2) * 6, 1.6, 0, 7);
        ctx.fill();
      }
    } else if (o.ammo === 'melon') {
      ell(ctx, 0, -29, 11, 11);
      ls(ctx, radial(ctx, 0, -29, 2, 12, '#7ED44B', '#2A6A18'), 1.8);
      ctx.strokeStyle = 'rgba(20,60,10,0.4)';
      ctx.lineWidth = 1.4;
      for (const dx of [-5, 0, 5]) {
        ctx.beginPath();
        ctx.moveTo(dx, -38);
        ctx.quadraticCurveTo(dx * 1.4, -29, dx, -20);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  P.cabbagepult = (ctx, t, o) => pult(ctx, t, { ...o, ammo: 'cabbage' });
  P.kernelpult = (ctx, t, o) => pult(ctx, t, { ...o, ammo: 'kernel' });
  P.melonpult = (ctx, t, o) => pult(ctx, t, { ...o, ammo: 'melon' });

  /* 香蒲：草丛 + 两根棕色穗，攻击任意行 */
  P.cattail = (ctx, t) => {
    ctx.save();
    ctx.translate(0, 4);
    // 草丛
    for (const [dx, a] of [[-10, -0.5], [0, 0], [10, 0.5]]) {
      ctx.beginPath();
      ctx.moveTo(dx * 0.3, 0);
      ctx.quadraticCurveTo(dx * 0.6, -16, dx + Math.sin(t + dx) * 2, -26);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#4E9B1E';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    // 两根穗
    for (const dx of [-7, 8]) {
      const sway = Math.sin(t * 1.6 + dx) * 1.6;
      ctx.beginPath();
      ctx.moveTo(dx, -14);
      ctx.lineTo(dx + sway, -34);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#6E5222';
      ctx.stroke();
      ctx.save();
      ctx.translate(dx + sway, -44);
      ell(ctx, 0, 0, 5, 11);
      ls(ctx, grad(ctx, -5, -11, 5, 11, '#C49A4A', '#7A5A22'), 1.8);
      // 穗顶绒毛
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(0, -16);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#B08A45';
      ctx.stroke();
      ctx.restore();
    }
    // 小脸
    eye(ctx, -4.5, -8, 3, 3.5, 0, 0.4);
    eye(ctx, 4.5, -8, 3, 3.5, 0, 0.4);
    ctx.restore();
  };

  /* 路灯花：灯泡照亮浓雾 */
  P.plantern = (ctx, t) => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-3, -10, 0, -18);
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#3E8E28';
    ctx.lineCap = 'round';
    ctx.stroke();
    leaf(ctx, -2, -6, -1, 0.9);
    leaf(ctx, 3, -12, 1, 0.8);
    ctx.save();
    ctx.translate(0, -34);
    const pulse = 1 + Math.sin(t * 2.4) * 0.03;
    // 光晕
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 30 * pulse);
    g.addColorStop(0, 'rgba(255,244,180,0.65)');
    g.addColorStop(1, 'rgba(255,244,180,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 30 * pulse, 0, 7);
    ctx.fill();
    // 灯泡
    ell(ctx, 0, 0, 13, 15 * pulse);
    ls(ctx, radial(ctx, 0, 0, 2, 15, '#FFFCE0', '#E8C24A'), 2.2);
    // 灯座
    ctx.beginPath();
    ctx.moveTo(-6, 13);
    ctx.lineTo(6, 13);
    ctx.lineTo(4, 18);
    ctx.lineTo(-4, 18);
    ctx.closePath();
    ls(ctx, '#8A8F96', 1.6);
    ctx.restore();
  };

  /* ---------------------------- 对外接口 ---------------------------- */

  function drawPlant(ctx, key, cx, cy, o = {}) {
    const fn = P[key];
    if (!fn) return;
    ctx.save();
    ctx.translate(cx, cy + 38);       // 底边对齐
    const s = o.scale || 1;
    if (s !== 1) ctx.scale(s, s);
    if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
    if (o.dead) {
      ctx.globalAlpha = (o.alpha === undefined ? 1 : o.alpha) * 0.55;
      ctx.rotate(-0.5);
    }
    fn(ctx, o.t || 0, o);
    ctx.restore();
  }

  function drawZombie(ctx, key, fx, fy, o = {}) {
    const fn = Z[key] || Z.normal;
    ctx.save();
    ctx.translate(fx, fy);
    const s = o.scale || 1;
    ctx.scale(s, s);
    if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
    if (o.flash > 0) ctx.filter = `brightness(${1 + o.flash * 1.9}) saturate(0.45)`;
    if (o.frozen) ctx.filter = 'hue-rotate(160deg) saturate(0.7)';
    if (o.charmed) ctx.filter = 'hue-rotate(258deg) saturate(1.45) brightness(1.06)';
    fn(ctx, o);
    ctx.restore();
  }

  /* 阳光 */
  function drawSun(ctx, x, y, r, t = 0, o = {}) {
    const rot = t * 0.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = o.alpha === undefined ? 1 : o.alpha;
    // 光晕
    const g = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.4);
    g.addColorStop(0, 'rgba(255,240,150,0.55)');
    g.addColorStop(1, 'rgba(255,220,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.4, 0, 7);
    ctx.fill();
    // 光芒
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a0 = (i / 10) * Math.PI * 2;
      const a1 = a0 + 0.14;
      ctx.lineTo(Math.cos(a0) * r * 1.55, Math.sin(a0) * r * 1.55);
      ctx.lineTo(Math.cos(a1) * r * 1.02, Math.sin(a1) * r * 1.02);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,215,70,0.95)';
    ctx.fill();
    // 芯
    const g2 = ctx.createRadialGradient(-r * 0.25, -r * 0.3, 0, 0, 0, r);
    g2.addColorStop(0, '#FFF9C4');
    g2.addColorStop(0.65, '#FFD54F');
    g2.addColorStop(1, '#F5A623');
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 7);
    ctx.fillStyle = g2;
    ctx.fill();
    ctx.restore();
  }

  /* 割草机 */
  function drawMower(ctx, x, y, o = {}) {
    ctx.save();
    ctx.translate(x, y);
    const vib = o.spin ? Math.sin((o.t || 0) * 40) * 1.2 : 0;
    ctx.translate(0, vib);
    // 车身
    ctx.beginPath();
    ctx.moveTo(-20, 6);
    ctx.lineTo(-18, -10);
    ctx.quadraticCurveTo(-14, -16, -2, -16);
    ctx.lineTo(12, -16);
    ctx.quadraticCurveTo(20, -12, 20, 2);
    ctx.lineTo(20, 6);
    ctx.closePath();
    ls(ctx, grad(ctx, 0, -16, 0, 6, '#C9302C', '#8E1410'), 2);
    // 刀盘
    ell(ctx, 14, -2, 7, 7);
    ls(ctx, '#B9BDC4', 1.6);
    if (o.spin) {
      ctx.save();
      ctx.translate(14, -2);
      ctx.rotate((o.t || 0) * 30);
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.moveTo(0, -6);
      ctx.lineTo(0, 6);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#7E8288';
      ctx.stroke();
      ctx.restore();
    }
    // 轮子
    for (const wx of [-11, 12]) {
      ell(ctx, wx, 7, 6, 6);
      ls(ctx, '#2E2E38', 1.6);
      ell(ctx, wx, 7, 2.4, 2.4);
      ctx.fillStyle = '#8A8A96';
      ctx.fill();
    }
    // 扶手
    ctx.beginPath();
    ctx.moveTo(-16, -10);
    ctx.lineTo(-26, -24);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#5A5A66';
    ctx.stroke();
    ctx.restore();
  }

  /* 豌豆弹 */
  function drawPea(ctx, x, y, frozen, fire) {
    ctx.save();
    ctx.translate(x, y);
    if (frozen || fire) {
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, 7);
      ctx.fillStyle = fire ? 'rgba(255,150,40,0.35)' : 'rgba(150,230,255,0.35)';
      ctx.fill();
    }
    ell(ctx, 0, 0, 6.2, 6.2);
    const g = fire
      ? radial(ctx, 0, 0, 1, 7, '#FFE08A', '#D8451A')
      : radial(ctx, 0, 0, 1, 7, frozen ? '#DFF6FF' : '#A8E05A', frozen ? '#4FA8CC' : '#4E9B1E');
    ls(ctx, g, 1.4);
    ctx.beginPath();
    ctx.arc(-2, -2, 1.8, 0, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fill();
    ctx.restore();
  }

  return {
    drawPlant, drawZombie, drawSun, drawMower, drawPea,
    ell, ls, grad, radial, leaf, eye,
    P, Z,           // 导出注册表，便于调试与图鉴
  };
})();
