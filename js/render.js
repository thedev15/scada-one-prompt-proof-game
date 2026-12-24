/* Lumen — canvas renderer. Pure drawing; reads a LumenGame instance. */
(function (root) {
  'use strict';

  var PALETTE = {
    light: ['#ffd66b', '#ffb347'],
    star: ['#8fd8ff', '#4aa8ff'],
    heart: ['#ff9fc4', '#ff5f96'],
    eclipse: ['#4a4670', '#1a1730']
  };

  function LumenRenderer(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.w = canvas.width;
    this.h = canvas.height;
    this.dpr = 1;
    this.t = 0;
  }

  LumenRenderer.prototype.resize = function (cssW, cssH) {
    var dpr = Math.min(root.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    var w = Math.max(1, Math.round(cssW * dpr));
    var h = Math.max(1, Math.round(cssH * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.w = w;
    this.h = h;
  };

  LumenRenderer.prototype.toGameX = function (clientX) {
    var rect = this.canvas.getBoundingClientRect();
    if (!rect.width) return 0;
    var gameW = 420;
    return ((clientX - rect.left) / rect.width) * gameW;
  };

  LumenRenderer.prototype.draw = function (game, dt) {
    var ctx = this.ctx, W = this.w, H = this.h;
    this.t += dt;
    var sx = W / 420, sy = H / 640;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // Bright white room background
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.55, '#fbfcff');
    bg.addColorStop(1, '#eef3fd');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Soft pastel light pools
    this.pool(ctx, W * 0.18, H * 0.16, W * 0.55, 'rgba(255, 224, 150, 0.30)');
    this.pool(ctx, W * 0.86, H * 0.34, W * 0.5, 'rgba(255, 190, 220, 0.26)');
    this.pool(ctx, W * 0.5, H * 0.9, W * 0.7, 'rgba(170, 214, 255, 0.28)');
    this.pool(ctx, W * 0.08, H * 0.72, W * 0.42, 'rgba(190, 245, 228, 0.24)');

    // Faint light grid for depth
    ctx.strokeStyle = 'rgba(120, 140, 190, 0.07)';
    ctx.lineWidth = 1;
    var step = 40 * sx;
    for (var gx = step; gx < W; gx += step) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
    for (var gy = step; gy < H; gy += step) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

    ctx.save();
    // Screen shake
    if (game.shake > 0.1) {
      var sh = game.shake * sx;
      ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    }
    ctx.scale(sx, sy);

    // Orbs
    for (var i = 0; i < game.orbs.length; i++) this.drawOrb(ctx, game.orbs[i], game.elapsed);

    // Particles
    for (var p = 0; p < game.particles.length; p++) this.drawParticle(ctx, game.particles[p]);

    // Paddle
    this.drawPaddle(ctx, game);

    // Brilliant white burst flash
    if (game.flash > 0.01) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, game.flash);
      var fg = ctx.createRadialGradient(game.paddle.x, game.cfg.paddleY - 40, 10, game.paddle.x, game.cfg.paddleY - 40, 520);
      fg.addColorStop(0, 'rgba(255,255,255,1)');
      fg.addColorStop(0.5, 'rgba(255,248,220,0.85)');
      fg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, 420, 640);
      ctx.restore();
    }
    ctx.restore();
    ctx.restore();
  };

  LumenRenderer.prototype.pool = function (ctx, x, y, r, color) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  LumenRenderer.prototype.drawOrb = function (ctx, o, time) {
    var pal = PALETTE[o.kind] || PALETTE.light;
    ctx.save();
    ctx.translate(o.x, o.y);

    if (o.kind === 'eclipse') {
      // Dark eclipse with faint violet rim
      var halo = ctx.createRadialGradient(0, 0, o.r * 0.6, 0, 0, o.r * 2.4);
      halo.addColorStop(0, 'rgba(120, 100, 220, 0.28)');
      halo.addColorStop(1, 'rgba(120, 100, 220, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(0, 0, o.r * 2.4, 0, Math.PI * 2); ctx.fill();

      var g = ctx.createRadialGradient(-o.r * 0.35, -o.r * 0.35, 1, 0, 0, o.r);
      g.addColorStop(0, '#5a5688');
      g.addColorStop(0.55, pal[1]);
      g.addColorStop(1, '#0d0b1c');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, o.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(157, 140, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, o.r + 1.5, 0, Math.PI * 2); ctx.stroke();
      // inner star-less ring
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, o.r * 0.55, 0, Math.PI * 2); ctx.stroke();
    } else {
      var glowR = o.r * (o.kind === 'star' ? 3.0 : 2.5);
      var glow = ctx.createRadialGradient(0, 0, o.r * 0.5, 0, 0, glowR);
      glow.addColorStop(0, o.kind === 'star' ? 'rgba(110,200,255,0.55)' : o.kind === 'heart' ? 'rgba(255,143,184,0.5)' : 'rgba(255,214,107,0.55)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, glowR, 0, Math.PI * 2); ctx.fill();

      var body = ctx.createRadialGradient(-o.r * 0.35, -o.r * 0.4, 1, 0, 0, o.r);
      body.addColorStop(0, '#ffffff');
      body.addColorStop(0.45, pal[0]);
      body.addColorStop(1, pal[1]);
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(0, 0, o.r, 0, Math.PI * 2); ctx.fill();

      if (o.kind === 'star') {
        ctx.save();
        ctx.rotate(time * 1.4);
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        this.starPath(ctx, 0, 0, 4, o.r * 0.95, o.r * 0.38);
        ctx.fill();
        ctx.restore();
      } else if (o.kind === 'heart') {
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        this.heartPath(ctx, 0, 0, o.r * 0.62);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath(); ctx.arc(-o.r * 0.3, -o.r * 0.32, o.r * 0.24, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  };

  LumenRenderer.prototype.starPath = function (ctx, cx, cy, spikes, outer, inner) {
    var rot = -Math.PI / 2, step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rot) * outer, cy + Math.sin(rot) * outer);
    for (var i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot + step * (2 * i + 1)) * inner, cy + Math.sin(rot + step * (2 * i + 1)) * inner);
      ctx.lineTo(cx + Math.cos(rot + step * (2 * i + 2)) * outer, cy + Math.sin(rot + step * (2 * i + 2)) * outer);
    }
    ctx.closePath();
  };

  LumenRenderer.prototype.heartPath = function (ctx, cx, cy, s) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.9);
    ctx.bezierCurveTo(cx - s * 1.6, cy - s * 0.1, cx - s * 0.9, cy - s * 1.2, cx, cy - s * 0.35);
    ctx.bezierCurveTo(cx + s * 0.9, cy - s * 1.2, cx + s * 1.6, cy - s * 0.1, cx, cy + s * 0.9);
    ctx.closePath();
  };

  LumenRenderer.prototype.drawParticle = function (ctx, q) {
    var a = Math.max(0, q.life / q.max);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = q.color;
    ctx.beginPath();
    ctx.arc(q.x, q.y, q.size * (0.5 + a * 0.6), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  LumenRenderer.prototype.drawPaddle = function (ctx, game) {
    var c = game.cfg, p = game.paddle;
    var half = c.paddleW / 2, y = c.paddleY, h = c.paddleH;
    var tilt = Math.max(-0.16, Math.min(0.16, p.vx / 900));

    ctx.save();
    ctx.translate(p.x, y);
    ctx.rotate(tilt);

    // wide glow
    var glow = ctx.createRadialGradient(0, 6, 4, 0, 6, c.paddleW * 1.15);
    glow.addColorStop(0, 'rgba(255, 214, 107, 0.42)');
    glow.addColorStop(0.55, 'rgba(157, 140, 255, 0.18)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.ellipse(0, 10, c.paddleW * 1.15, 44, 0, 0, Math.PI * 2); ctx.fill();

    // body: white pill with pastel rim
    var body = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.55, '#fff6df');
    body.addColorStop(1, '#ffe3b0');
    ctx.fillStyle = body;
    this.roundRect(ctx, -half, -h / 2, c.paddleW, h, h / 2);
    ctx.fill();

    var rim = ctx.createLinearGradient(-half, 0, half, 0);
    rim.addColorStop(0, '#ffc94d');
    rim.addColorStop(0.5, '#ff9fc4');
    rim.addColorStop(1, '#9d8cff');
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.4;
    this.roundRect(ctx, -half, -h / 2, c.paddleW, h, h / 2);
    ctx.stroke();

    // highlight
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    this.roundRect(ctx, -half + 8, -h / 2 + 2.5, c.paddleW - 16, 2.5, 1.5);
    ctx.fill();

    // center gem
    ctx.fillStyle = '#ffd66b';
    ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  LumenRenderer.prototype.roundRect = function (ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  root.LumenRenderer = LumenRenderer;
})(typeof self !== 'undefined' ? self : this);
