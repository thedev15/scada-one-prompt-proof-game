/* Lumen — core game logic (no DOM, no canvas).
   Works in the browser (window.LumenGame) and in Node (module.exports) for tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LumenGame = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CONFIG = {
    width: 420,
    height: 640,
    paddleY: 588,
    paddleW: 86,
    paddleH: 13,
    paddleLift: 26,          // visual glow lift; collision uses paddle top
    orbRadius: 13,
    startLives: 3,
    maxLives: 3,
    spectrumGoal: 8,
    baseFallSpeed: 148,
    speedPerLevel: 24,
    baseSpawn: 0.98,
    spawnPerLevel: 0.062,
    minSpawn: 0.3,
    baseEclipseChance: 0.12,
    eclipsePerLevel: 0.028,
    maxEclipseChance: 0.44,
    heartChance: 0.035,
    starChance: 0.09,
    keySpeed: 620,
    pointerLerp: 18,
    levelStep: 150,
    maxLevel: 14
  };

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function LumenGame(opts) {
    opts = opts || {};
    this.cfg = Object.assign({}, CONFIG, opts.config || {});
    this.rng = opts.rng || Math.random;
    this.state = 'idle'; // idle | playing | paused | over
    this.reset();
  }

  LumenGame.prototype.reset = function () {
    var c = this.cfg;
    this.score = 0;
    this.lives = c.startLives;
    this.level = 1;
    this.combo = 0;
    this.bestCombo = 0;
    this.spectrum = 0;
    this.orbs = [];
    this.particles = [];
    this.paddle = { x: c.width / 2, targetX: c.width / 2, vx: 0 };
    this.spawnTimer = 0.55;
    this.elapsed = 0;
    this.flash = 0;
    this.shake = 0;
    this.nextId = 1;
    this.input = { left: false, right: false };
    this.state = 'idle';
  };

  LumenGame.prototype.start = function () {
    this.reset();
    this.state = 'playing';
  };

  LumenGame.prototype.pause = function () {
    if (this.state === 'playing') this.state = 'paused';
  };

  LumenGame.prototype.resume = function () {
    if (this.state === 'paused') this.state = 'playing';
  };

  LumenGame.prototype.setPointer = function (x) {
    this.paddle.targetX = clamp(x, 0, this.cfg.width);
    this.pointerActive = true;
  };

  LumenGame.prototype.setKey = function (dir, down) {
    if (dir === 'left') this.input.left = down;
    else if (dir === 'right') this.input.right = down;
    if (down) this.pointerActive = false;
  };

  LumenGame.prototype.multiplier = function () {
    return 1 + Math.min(4, Math.floor(this.combo / 4));
  };

  LumenGame.prototype.difficulty = function () {
    var c = this.cfg, lv = this.level - 1;
    return {
      fallSpeed: c.baseFallSpeed + lv * c.speedPerLevel + Math.min(70, this.elapsed * 1.1),
      spawnEvery: Math.max(c.minSpawn, c.baseSpawn - lv * c.spawnPerLevel),
      eclipseChance: Math.min(c.maxEclipseChance, c.baseEclipseChance + lv * c.eclipsePerLevel)
    };
  };

  LumenGame.prototype.spawnOrb = function () {
    var c = this.cfg, d = this.difficulty(), r = this.rng();
    var kind = 'light';
    if (r < d.eclipseChance) kind = 'eclipse';
    else if (r < d.eclipseChance + c.starChance) kind = 'star';
    else if (r < d.eclipseChance + c.starChance + c.heartChance && this.lives < c.maxLives) kind = 'heart';

    var radius = kind === 'star' ? c.orbRadius + 3 : kind === 'eclipse' ? c.orbRadius + 2 : c.orbRadius;
    var margin = radius + 14;
    var x = margin + this.rng() * (c.width - margin * 2);
    var speed = d.fallSpeed * (kind === 'eclipse' ? 1.08 : 0.92 + this.rng() * 0.22);
    var orb = {
      id: this.nextId++, kind: kind, x: x, y: -radius - 4, r: radius,
      vy: speed, wobble: this.rng() * Math.PI * 2, wobbleAmp: kind === 'light' ? 8 + this.rng() * 10 : 4,
      age: 0
    };
    this.orbs.push(orb);
    return orb;
  };

  LumenGame.prototype.burst = function (events) {
    var bonus = 100;
    var cleared = 0;
    for (var i = 0; i < this.orbs.length; i++) {
      if (this.orbs[i].kind === 'eclipse') {
        this.orbs[i].dead = true;
        cleared++;
        bonus += 15;
        this.burstParticles(this.orbs[i].x, this.orbs[i].y, '#9d8cff', 6);
      }
    }
    this.score += bonus;
    this.spectrum = 0;
    this.flash = 1;
    this.shake = 10;
    events.push({ type: 'burst', bonus: bonus, cleared: cleared, x: this.paddle.x, y: this.cfg.paddleY });
  };

  LumenGame.prototype.burstParticles = function (x, y, color, n) {
    for (var i = 0; i < n; i++) {
      var a = (Math.PI * 2 * i) / n + this.rng() * 0.6;
      var sp = 60 + this.rng() * 150;
      this.particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.5 + this.rng() * 0.35, max: 0.85, color: color, size: 2 + this.rng() * 3 });
    }
  };

  LumenGame.prototype.update = function (dt) {
    var events = [];
    if (this.state !== 'playing') return events;
    var c = this.cfg;
    dt = Math.min(dt, 0.05);
    this.elapsed += dt;
    this.flash = Math.max(0, this.flash - dt * 2.4);
    this.shake = Math.max(0, this.shake - dt * 40);

    // Paddle motion
    var p = this.paddle, half = c.paddleW / 2;
    if (this.input.left) p.targetX = clamp(p.targetX - c.keySpeed * dt, half, c.width - half);
    if (this.input.right) p.targetX = clamp(p.targetX + c.keySpeed * dt, half, c.width - half);
    p.targetX = clamp(p.targetX, half, c.width - half);
    var prevX = p.x;
    p.x += (p.targetX - p.x) * Math.min(1, c.pointerLerp * dt);
    p.vx = (p.x - prevX) / Math.max(dt, 0.0001);

    // Spawning
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnOrb();
      var d = this.difficulty();
      this.spawnTimer = d.spawnEvery * (0.82 + this.rng() * 0.36);
    }

    // Orbs
    var paddleTop = c.paddleY - c.paddleH / 2;
    var paddleBottom = c.paddleY + c.paddleH / 2;
    var px0 = p.x - half, px1 = p.x + half;
    for (var i = 0; i < this.orbs.length; i++) {
      var o = this.orbs[i];
      if (o.dead) continue;
      o.age += dt;
      o.y += o.vy * dt;
      o.x += Math.cos(o.age * 2.6 + o.wobble) * o.wobbleAmp * dt;
      o.x = clamp(o.x, o.r + 4, c.width - o.r - 4);

      var nearestX = clamp(o.x, px0, px1);
      var dx = o.x - nearestX, dy = o.y - (paddleTop + c.paddleH / 2);
      var hitPaddle = (dx * dx + dy * dy) <= (o.r + c.paddleH * 0.42) * (o.r + c.paddleH * 0.42) && o.y > paddleTop - o.r * 0.6 && o.y < paddleBottom + o.r;

      if (hitPaddle) {
        o.dead = true;
        this.resolveCatch(o, events);
      } else if (o.y - o.r > c.height) {
        o.dead = true;
        if (o.kind === 'light' || o.kind === 'star') {
          if (this.combo > 0) { this.combo = 0; events.push({ type: 'comboLost' }); }
          events.push({ type: 'miss', x: o.x, kind: o.kind });
        }
      }
    }
    this.orbs = this.orbs.filter(function (o) { return !o.dead; });

    // Particles
    for (var j = 0; j < this.particles.length; j++) {
      var q = this.particles[j];
      q.life -= dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 260 * dt; q.vx *= 0.985;
    }
    this.particles = this.particles.filter(function (q) { return q.life > 0; });

    // Level
    var newLevel = Math.min(c.maxLevel, 1 + Math.floor(this.score / c.levelStep));
    if (newLevel > this.level) {
      this.level = newLevel;
      events.push({ type: 'levelUp', level: newLevel });
    }
    return events;
  };

  LumenGame.prototype.resolveCatch = function (o, events) {
    var c = this.cfg;
    if (o.kind === 'light') {
      this.combo++;
      if (this.combo > this.bestCombo) this.bestCombo = this.combo;
      var gain = 10 * this.multiplier();
      this.score += gain;
      this.burstParticles(o.x, o.y, '#ffc94d', 7);
      this.spectrum++;
      events.push({ type: 'catch', x: o.x, y: o.y, gain: gain, combo: this.combo, multiplier: this.multiplier() });
      if (this.spectrum >= c.spectrumGoal) this.burst(events);
    } else if (o.kind === 'star') {
      this.combo++;
      if (this.combo > this.bestCombo) this.bestCombo = this.combo;
      var starGain = 40 * this.multiplier();
      this.score += starGain;
      this.burstParticles(o.x, o.y, '#6ec8ff', 12);
      this.spectrum = Math.min(c.spectrumGoal, this.spectrum + 2);
      events.push({ type: 'star', x: o.x, y: o.y, gain: starGain, combo: this.combo, multiplier: this.multiplier() });
      if (this.spectrum >= c.spectrumGoal) this.burst(events);
    } else if (o.kind === 'heart') {
      this.lives = Math.min(c.maxLives, this.lives + 1);
      this.burstParticles(o.x, o.y, '#ff8fb8', 10);
      events.push({ type: 'heart', x: o.x, y: o.y });
    } else if (o.kind === 'eclipse') {
      this.lives--;
      this.combo = 0;
      this.spectrum = Math.max(0, this.spectrum - 2);
      this.shake = 14;
      this.burstParticles(o.x, o.y, '#3c3a5c', 12);
      events.push({ type: 'hit', x: o.x, y: o.y, lives: this.lives });
      if (this.lives <= 0) {
        this.lives = 0;
        this.state = 'over';
        events.push({ type: 'gameOver' });
      }
    }
  };

  LumenGame.prototype.snapshot = function () {
    return {
      state: this.state, score: this.score, lives: this.lives, level: this.level,
      combo: this.combo, bestCombo: this.bestCombo, spectrum: this.spectrum,
      spectrumGoal: this.cfg.spectrumGoal, multiplier: this.multiplier(),
      elapsed: this.elapsed, orbCount: this.orbs.length
    };
  };

  LumenGame.CONFIG = CONFIG;
  return LumenGame;
});
