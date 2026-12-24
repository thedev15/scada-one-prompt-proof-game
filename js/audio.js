/* Lumen — tiny Web Audio synth. No assets, no network, no autoplay. */
(function (root) {
  'use strict';

  function LumenAudio() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  LumenAudio.prototype.ensure = function () {
    if (this.ctx) return true;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return false;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      return true;
    } catch (e) {
      this.ctx = null;
      return false;
    }
  };

  LumenAudio.prototype.unlock = function () {
    if (!this.ensure()) return;
    if (this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) {} }
  };

  LumenAudio.prototype.setMuted = function (m) {
    this.muted = !!m;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
  };

  LumenAudio.prototype.tone = function (freq, start, dur, type, peak) {
    if (this.muted || !this.ensure()) return;
    var ctx = this.ctx, t0 = ctx.currentTime + (start || 0);
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak || 0.16, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.03);
  };

  LumenAudio.prototype.catchLight = function (combo) {
    var step = Math.min(combo || 0, 12);
    var f = 440 * Math.pow(2, step / 12);
    this.tone(f, 0, 0.16, 'sine', 0.15);
    this.tone(f * 1.5, 0.03, 0.12, 'triangle', 0.06);
  };

  LumenAudio.prototype.star = function () {
    this.tone(880, 0, 0.12, 'sine', 0.13);
    this.tone(1174.7, 0.07, 0.14, 'sine', 0.11);
    this.tone(1568, 0.14, 0.18, 'triangle', 0.07);
  };

  LumenAudio.prototype.heart = function () {
    this.tone(523.3, 0, 0.14, 'sine', 0.12);
    this.tone(784, 0.09, 0.2, 'sine', 0.11);
  };

  LumenAudio.prototype.hit = function () {
    this.tone(150, 0, 0.26, 'sawtooth', 0.12);
    this.tone(92, 0.05, 0.3, 'square', 0.06);
  };

  LumenAudio.prototype.burst = function () {
    var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    for (var i = 0; i < notes.length; i++) this.tone(notes[i], i * 0.07, 0.34, 'sine', 0.12);
    this.tone(261.6, 0, 0.6, 'triangle', 0.07);
  };

  LumenAudio.prototype.levelUp = function () {
    this.tone(659.25, 0, 0.14, 'triangle', 0.09);
    this.tone(987.77, 0.1, 0.22, 'triangle', 0.09);
  };

  LumenAudio.prototype.miss = function () {
    this.tone(330, 0, 0.1, 'sine', 0.05);
  };

  LumenAudio.prototype.gameOver = function () {
    var notes = [659.25, 523.25, 392, 329.63];
    for (var i = 0; i < notes.length; i++) this.tone(notes[i], i * 0.13, 0.3, 'sine', 0.11);
  };

  root.LumenAudio = LumenAudio;
})(typeof self !== 'undefined' ? self : this);
