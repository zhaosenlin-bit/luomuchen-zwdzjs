'use strict';

/* ============================================================
   植物
   ============================================================ */
class Plant {
  constructor(type, col, row) {
    this.type = type;
    this.def = PLANTS[type];
    this.col = col;
    this.row = row;
    this.x = CFG.GRID_X + col * CFG.CELL_W + CFG.CELL_W / 2;
    this.y = CFG.GRID_Y + row * CFG.CELL_H + CFG.CELL_H - 16;

    this.maxHp = this.def.hp;
    this.hp = this.maxHp;
    this.dead = false;

    this.timer = 0;                 // 攻击计时
    this.sunTimer = this.def.interval ? this.def.interval * 0.4 : 0;
    this.armed = !this.def.arm;     // 土豆地雷是否上膛
    this.armProgress = 0;
    this.chewing = 0;
    this.chewTarget = null;
    this.pendingShots = 0;
    this.shotTimer = 0;
    this.flash = 0;
    this.plantedT = 0;
  }

  get hpRatio() { return this.hp / this.maxHp; }

  damage(amount) {
    this.hp -= amount;
    this.flash = 0.12;
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
    }
  }

  update(dt, game) {
    this.plantedT += dt;
    if (this.flash > 0) this.flash -= dt;

    switch (this.def.kind) {
      case 'producer': {
        const interval = game.sunflowerInterval || this.def.interval;
        this.sunTimer += dt;
        if (this.sunTimer >= interval) {
          this.sunTimer -= interval;
          game.spawnSun(this.x, this.y - 34, this.def.sun, false);
          SFX.sunProduce();
        }
        break;
      }

      case 'shooter':
        this.timer += dt;
        if (this.pendingShots > 0) {
          this.shotTimer -= dt;
          if (this.shotTimer <= 0) {
            this.fire(game);
            this.pendingShots--;
            this.shotTimer = this.def.gap || 0.16;
          }
        } else if (this.timer >= this.def.interval) {
          if (game.hasZombieAhead(this.row, this.x)) {
            this.timer = 0;
            this.pendingShots = this.def.shots || 1;
            this.shotTimer = 0;
          }
        }
        break;

      case 'melon':
        this.timer += dt;
        if (this.timer >= this.def.interval) {
          const target = game.frontZombie(this.row, this.x);
          if (target) {
            this.timer = 0;
            game.spawnProjectile('melon', this.x + 6, this.y - 36, this.row, this.def.dmg, {
              targetX: target.x, splash: this.def.splash, slow: false,
            });
            SFX.melonShoot();
          }
        }
        break;

      case 'bomb':
        this.timer += dt;
        if (this.timer >= 1.2) {
          game.explode(this.x, this.y, this.def.radius || 1.5, this.def.dmg, this);
        }
        break;

      case 'mine':
        if (!this.armed) {
          this.armProgress += dt / this.def.arm;
          if (this.armProgress >= 1) {
            this.armProgress = 1;
            this.armed = true;
          }
        } else {
          const z = game.zombieOverCell(this.row, this.col);
          if (z) {
            game.explode(this.x, this.y, 0.75, this.def.dmg, this);
          }
        }
        break;

      case 'chomper':
        if (this.chewing > 0) {
          this.chewing -= dt;
        } else {
          const z = game.zombieNear(this.row, this.x, 46);
          if (z) {
            z.hp = 0;
            z.dead = true;
            z.eaten = true;
            this.chewing = this.def.chew;
            this.chewTarget = z;
            SFX.chomp();
          }
        }
        break;

      case 'wall':
      default:
        break;
    }
  }

  fire(game) {
    const cold = !!this.def.slow;
    game.spawnProjectile(cold ? 'snowpea' : 'pea', this.x + 24, this.y - 38, this.row, this.def.dmg, { slow: cold });
    if (cold) SFX.snowShoot(); else SFX.shoot();
  }
}

/* ============================================================
   僵尸
   ============================================================ */
class Zombie {
  constructor(type, row, x) {
    this.type = type;
    this.def = ZOMBIES[type];
    this.row = row;
    this.x = x;
    this.y = CFG.GRID_Y + row * CFG.CELL_H + CFG.CELL_H - 12;

    this.maxHp = this.def.hp;
    this.hp = this.maxHp;
    this.speed = this.def.speed;
    this.dps = this.def.dps;

    this.eating = false;
    this.phase = Math.random() * Math.PI * 2;
    this.slowTimer = 0;
    this.flashTimer = 0;
    this.hasPole = type === 'polevault';
    this.vaulted = false;
    this.dead = false;
    this.eaten = false;
    this.deathT = 0;
  }

  get hpRatio() { return this.hp / this.maxHp; }

  damage(amount) {
    // 橄榄球僵尸有护甲，减伤 40%
    if (this.type === 'football') amount *= 0.6;
    this.hp -= amount;
    this.flashTimer = 0.08;
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
    }
  }

  update(dt, game) {
    if (this.dead) { this.deathT += dt; return; }
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.slowTimer > 0) this.slowTimer -= dt;

    // 已经触发小推车，停在原地等着被推走
    if (this.reached) { this.eating = false; return; }

    const spd = this.speed * (this.slowTimer > 0 ? 0.5 : 1);

    // 撑杆跳
    if (this.hasPole && !this.vaulted) {
      const plant = game.plantNear(this.row, this.x, 90);
      if (plant) {
        this.x = plant.x + 58;
        this.vaulted = true;
        this.hasPole = false;
        game.spawnPuff(this.x, this.y - 60, '#d8c9a0');
        return;
      }
    }

    // 找面前的植物
    const target = game.plantInFront(this.row, this.x);
    if (target) {
      this.eating = true;
      target.damage(this.dps * dt);
      if (target.dead) {
        game.onPlantDestroyed(target);
      }
    } else {
      this.eating = false;
      this.x -= spd * dt;
    }

    if (this.x < CFG.LOSE_X) {
      game.onZombieReachedHouse(this);
    }
  }
}

/* ============================================================
   投射物
   ============================================================ */
class Projectile {
  constructor(type, x, y, row, dmg, opts = {}) {
    this.type = type;
    this.x = x;
    this.y = y;
    this.row = row;
    this.dmg = dmg;
    this.vx = opts.vx ?? 330;
    this.slow = !!opts.slow;
    this.splash = opts.splash || 0;
    this.targetX = opts.targetX ?? null;
    this.startX = x;
    this.startY = y;
    this.t = 0;
    this.duration = 0;
    this.dead = false;
    this.r = type === 'melon' ? 13 : 8;
  }

  update(dt, game) {
    this.t += dt;
    if (this.type === 'melon') {
      const dist = Math.abs(this.targetX - this.startX);
      this.duration = Math.max(0.45, dist / this.vx);
      const k = Math.min(1, this.t / this.duration);
      this.x = this.startX + (this.targetX - this.startX) * k;
      this.y = this.startY - Math.sin(k * Math.PI) * 90;
      if (k >= 1) {
        game.splashDamage(this.x, this.y, this.splash, this.dmg);
        this.dead = true;
      }
      return;
    }

    this.x += this.vx * dt;
    if (this.x > CFG.W + 30) { this.dead = true; return; }

    const hit = game.zombieHitAt(this.row, this.x, this.y, 14);
    if (hit) {
      hit.damage(this.dmg);
      if (this.slow) hit.slowTimer = 3.5;
      game.spawnPuff(this.x, this.y, this.slow ? '#9fe4f7' : '#a8e07a');
      SFX.hit();
      this.dead = true;
    }
  }
}

/* ============================================================
   阳光
   ============================================================ */
class Sun {
  constructor(x, y, targetY, fromSky, value) {
    this.x = x;
    this.y = y;
    this.targetY = targetY;
    this.fromSky = fromSky;
    this.value = value || CFG.SUN_VALUE;
    this.r = 17;
    this.vy = fromSky ? 32 : -38;
    this.life = CFG.SUN_LIFETIME;
    this.collected = false;
    this.collectT = 0;
    this.collectedDone = false;
    this.spin = Math.random() * Math.PI * 2;
    this.settled = !fromSky ? false : false;
  }

  update(dt, game) {
    if (this.collected) {
      this.collectT += dt;
      this.x -= 3;
      this.y -= 4;
      if (this.collectT > 0.45) this.collectedDone = true;
      return;
    }
    if (this.fromSky) {
      this.y += this.vy * dt;
      this.vy = Math.min(46, this.vy + 14 * dt);
      if (this.y >= this.targetY) {
        this.y = this.targetY;
        this.settled = true;
      }
    } else {
      this.y += this.vy * dt;
      this.vy += 90 * dt;
      if (this.y >= this.targetY) { this.y = this.targetY; this.settled = true; }
    }
    if (this.settled) {
      this.life -= dt;
      if (this.life <= 0) this.collectedDone = true;
    }
  }
}

/* ============================================================
   小推车
   ============================================================ */
class Mower {
  constructor(row) {
    this.row = row;
    this.x = CFG.MOWER_X;
    this.y = CFG.GRID_Y + row * CFG.CELL_H + CFG.CELL_H - 14;
    this.active = false;
    this.used = false;
  }
  update(dt, game) {
    if (!this.active) return;
    this.x += CFG.MOWER_SPEED * dt;
    if (this.x > CFG.W + 40) {
      this.active = false;
      this.used = true;
      return;
    }
    for (const z of game.zombies) {
      if (z.dead) continue;
      if (z.row === this.row && Math.abs(z.x - this.x) < 34) {
        z.hp = 0;
        z.dead = true;
        game.spawnPuff(z.x, z.y - 40, '#d84a3a');
      }
    }
  }
}

/* ============================================================
   粒子 / 飘字
   ============================================================ */
class Particle {
  constructor(x, y, vx, vy, life, color, size, gravity = 140) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.life = life; this.maxLife = life;
    this.color = color; this.size = size; this.gravity = gravity;
    this.dead = false;
  }
  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vy += this.gravity * dt;
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }
}

class FloatingText {
  constructor(x, y, text, color, size = 18) {
    this.x = x; this.y = y; this.text = text; this.color = color; this.size = size;
    this.life = 1.1; this.dead = false;
  }
  update(dt) {
    this.y -= 26 * dt;
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }
}
