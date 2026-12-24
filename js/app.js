/* Lumen — UI wiring: input, HUD, screens, persistence, game loop. */
(function (root) {
  'use strict';

  var BEST_KEY = 'lumen.bestScore';
  var MUTE_KEY = 'lumen.muted';

  function $(id) { return document.getElementById(id); }

  function safeGet(key) {
    try { return root.localStorage.getItem(key); } catch (e) { return null; }
  }
  function safeSet(key, val) {
    try { root.localStorage.setItem(key, val); } catch (e) {}
  }

  function boot() {
    var Game = root.LumenGame, Renderer = root.LumenRenderer, Audio = root.LumenAudio;
    if (!Game || !Renderer) return;

    var canvas = $('gameCanvas');
    var stageWrap = $('stageWrap');
    var game = new Game();
    var renderer = new Renderer(canvas);
    var audio = new Audio();

    var best = parseInt(safeGet(BEST_KEY) || '0', 10) || 0;
    var muted = safeGet(MUTE_KEY) === '1';
    audio.setMuted(muted);

    var el = {
      score: $('scoreValue'), best: $('bestValue'), level: $('levelValue'),
      hearts: $('hearts'), scoreCard: document.querySelector('.score-card'),
      spectrumFill: $('spectrumFill'), spectrumCount: $('spectrumCount'), spectrumTrack: $('spectrumTrack'),
      comboPill: $('comboPill'), live: $('liveRegion'),
      screenStart: $('screenStart'), screenPause: $('screenPause'), screenOver: $('screenOver'),
      startBest: $('startBest'), finalScore: $('finalScore'), finalBest: $('finalBest'),
      finalCombo: $('finalCombo'), finalLevel: $('finalLevel'), overNote: $('overNote'),
      overTitle: $('overTitle'), overEyebrow: $('overEyebrow'),
      pauseBtn: $('pauseBtn'), soundBtn: $('soundBtn')
    };

    var lastHud = { score: -1, best: -1, level: -1, lives: -1, spectrum: -1, combo: -1 };
    var rafId = 0, lastTime = 0;

    function heartSvg(filled) {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z" fill="' + (filled ? '#ff6fa0' : '#c9d2e6') + '" stroke="' + (filled ? '#ff4d88' : '#b6c1da') + '" stroke-width="1.4"/></svg>';
    }

    function renderHearts(lives) {
      var html = '';
      for (var i = 0; i < game.cfg.maxLives; i++) html += '<span class="heart' + (i < lives ? '' : ' lost') + '">' + heartSvg(i < lives) + '</span>';
      el.hearts.innerHTML = html;
      el.hearts.setAttribute('aria-label', lives + (lives === 1 ? ' life remaining' : ' lives remaining'));
    }

    function syncHud(force) {
      var snap = game.snapshot();
      if (force || snap.score !== lastHud.score) {
        el.score.textContent = snap.score;
        if (lastHud.score >= 0 && snap.score > lastHud.score) {
          el.scoreCard.classList.remove('bump'); void el.scoreCard.offsetWidth; el.scoreCard.classList.add('bump');
        }
        lastHud.score = snap.score;
      }
      if (force || best !== lastHud.best) { el.best.textContent = best; el.startBest.textContent = best; lastHud.best = best; }
      if (force || snap.level !== lastHud.level) { el.level.textContent = snap.level; lastHud.level = snap.level; }
      if (force || snap.lives !== lastHud.lives) { renderHearts(snap.lives); lastHud.lives = snap.lives; }
      if (force || snap.spectrum !== lastHud.spectrum) {
        var pct = Math.round((snap.spectrum / snap.spectrumGoal) * 100);
        el.spectrumFill.style.width = pct + '%';
        el.spectrumCount.textContent = snap.spectrum + ' / ' + snap.spectrumGoal;
        el.spectrumTrack.setAttribute('aria-valuenow', String(snap.spectrum));
        el.spectrumTrack.classList.toggle('ready', snap.spectrum >= snap.spectrumGoal - 1);
        lastHud.spectrum = snap.spectrum;
      }
      if (force || snap.combo !== lastHud.combo) {
        var m = snap.multiplier;
        el.comboPill.textContent = 'Combo \u00d7' + m + (snap.combo > 0 ? ' \u00b7 ' + snap.combo + ' streak' : '');
        el.comboPill.classList.toggle('hot', m > 1);
        if (snap.combo > lastHud.combo) { el.comboPill.classList.remove('pop'); void el.comboPill.offsetWidth; el.comboPill.classList.add('pop'); }
        lastHud.combo = snap.combo;
      }
    }

    function announce(msg) { el.live.textContent = msg; }

    function showScreen(name) {
      el.screenStart.hidden = name !== 'start';
      el.screenPause.hidden = name !== 'pause';
      el.screenOver.hidden = name !== 'over';
    }

    function setPauseEnabled(on) {
      el.pauseBtn.disabled = !on;
      el.pauseBtn.setAttribute('aria-label', on ? 'Pause game' : 'Pause game (not running)');
    }

    function startGame() {
      audio.unlock();
      game.start();
      lastHud = { score: -1, best: -1, level: -1, lives: -1, spectrum: -1, combo: -1 };
      showScreen(null);
      setPauseEnabled(true);
      syncHud(true);
      announce('Game started. Move the glow paddle to catch lights.');
      lastTime = 0;
    }

    function pauseGame() {
      if (game.state !== 'playing') return;
      game.pause();
      showScreen('pause');
      setPauseEnabled(false);
      announce('Game paused.');
    }

    function resumeGame() {
      if (game.state !== 'paused') return;
      game.resume();
      showScreen(null);
      setPauseEnabled(true);
      announce('Game resumed.');
      lastTime = 0;
    }

    function goHome() {
      game.reset();
      showScreen('start');
      setPauseEnabled(false);
      syncHud(true);
      announce('Back to title.');
    }

    function finishGame() {
      var snap = game.snapshot();
      var isBest = snap.score > best;
      if (isBest) { best = snap.score; safeSet(BEST_KEY, String(best)); }
      el.finalScore.textContent = snap.score;
      el.finalBest.textContent = best;
      el.finalCombo.textContent = snap.bestCombo;
      el.finalLevel.textContent = snap.level;
      if (isBest && snap.score > 0) {
        el.overEyebrow.textContent = 'New personal best';
        el.overTitle.textContent = 'Brilliant.';
        el.overNote.textContent = 'You out-shone every run before this one. The room is brighter for it.';
        el.overNote.classList.add('new-best');
      } else if (snap.score >= 400) {
        el.overEyebrow.textContent = 'Run complete';
        el.overTitle.textContent = 'Gloriously bright.';
        el.overNote.textContent = 'Level ' + snap.level + ' and a best streak of ' + snap.bestCombo + '. One more run?';
        el.overNote.classList.remove('new-best');
      } else {
        el.overEyebrow.textContent = 'Run complete';
        el.overTitle.textContent = snap.score === 0 ? 'The light waits for you.' : 'So close to brilliant.';
        el.overNote.textContent = snap.score === 0 ? 'Catch the gold lights and let the dark eclipses pass by. You have got this.' : 'Best streak ' + snap.bestCombo + '. Try sweeping gently and keeping your combo alive.';
        el.overNote.classList.remove('new-best');
      }
      showScreen('over');
      setPauseEnabled(false);
      syncHud(true);
      announce('Game over. Score ' + snap.score + '.');
    }

    function handleEvents(events) {
      for (var i = 0; i < events.length; i++) {
        var e = events[i];
        if (e.type === 'catch') audio.catchLight(e.combo);
        else if (e.type === 'star') audio.star();
        else if (e.type === 'heart') audio.heart();
        else if (e.type === 'hit') audio.hit();
        else if (e.type === 'burst') { audio.burst(); announce('Spectrum burst! Bonus ' + e.bonus + ' points.'); }
        else if (e.type === 'levelUp') { audio.levelUp(); announce('Level ' + e.level + '.'); }
        else if (e.type === 'miss') audio.miss();
        else if (e.type === 'gameOver') { audio.gameOver(); finishGame(); return; }
      }
    }

    function fitCanvas() {
      var rect = stageWrap.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) renderer.resize(rect.width, rect.height);
    }

    function frame(now) {
      rafId = root.requestAnimationFrame(frame);
      if (!lastTime) lastTime = now;
      var dt = (now - lastTime) / 1000;
      lastTime = now;
      if (dt > 0.1) dt = 0.1;

      if (game.state === 'playing') {
        var events = game.update(dt);
        handleEvents(events);
        syncHud(false);
      }
      renderer.draw(game, game.state === 'paused' ? 0 : dt);
    }

    // ---- Input ----
    function pointerX(ev) { return renderer.toGameX(ev.clientX); }

    stageWrap.addEventListener('pointerdown', function (ev) {
      if (game.state !== 'playing') return;
      audio.unlock();
      game.setPointer(pointerX(ev));
      try { stageWrap.setPointerCapture(ev.pointerId); } catch (e) {}
    });
    stageWrap.addEventListener('pointermove', function (ev) {
      if (game.state !== 'playing') return;
      game.setPointer(pointerX(ev));
    });
    stageWrap.addEventListener('pointerup', function () { game.pointerActive = false; });
    stageWrap.addEventListener('pointercancel', function () { game.pointerActive = false; });

    root.addEventListener('keydown', function (ev) {
      var k = ev.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
        if (game.state === 'playing') { game.setKey('left', true); ev.preventDefault(); }
      } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
        if (game.state === 'playing') { game.setKey('right', true); ev.preventDefault(); }
      } else if (k === ' ' || k === 'Spacebar') {
        ev.preventDefault();
        if (game.state === 'playing') pauseGame();
        else if (game.state === 'paused') resumeGame();
        else if (game.state === 'idle' || game.state === 'over') startGame();
      } else if (k === 'Escape' || k === 'p' || k === 'P') {
        if (game.state === 'playing') pauseGame();
        else if (game.state === 'paused') resumeGame();
      }
    });
    root.addEventListener('keyup', function (ev) {
      var k = ev.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') game.setKey('left', false);
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') game.setKey('right', false);
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && game.state === 'playing') pauseGame();
    });
    root.addEventListener('blur', function () { if (game.state === 'playing') pauseGame(); });

    // ---- Buttons ----
    $('playBtn').addEventListener('click', startGame);
    $('againBtn').addEventListener('click', startGame);
    $('homeBtn').addEventListener('click', goHome);
    $('resumeBtn').addEventListener('click', resumeGame);
    $('restartFromPauseBtn').addEventListener('click', startGame);
    $('quitBtn').addEventListener('click', goHome);
    el.pauseBtn.addEventListener('click', function () {
      if (game.state === 'playing') pauseGame();
      else if (game.state === 'paused') resumeGame();
    });

    el.soundBtn.addEventListener('click', function () {
      muted = !muted;
      audio.setMuted(muted);
      safeSet(MUTE_KEY, muted ? '1' : '0');
      el.soundBtn.setAttribute('aria-pressed', String(muted));
      el.soundBtn.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
      el.soundBtn.title = muted ? 'Sound off' : 'Sound on';
      if (!muted) audio.unlock();
    });
    el.soundBtn.setAttribute('aria-pressed', String(muted));
    el.soundBtn.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    el.soundBtn.title = muted ? 'Sound off' : 'Sound on';

    // ---- Boot ----
    fitCanvas();
    if (root.ResizeObserver) new root.ResizeObserver(fitCanvas).observe(stageWrap);
    root.addEventListener('resize', fitCanvas);
    showScreen('start');
    setPauseEnabled(false);
    syncHud(true);
    rafId = root.requestAnimationFrame(frame);

    // exposed for QA/debug only
    root.__lumen = { game: game, renderer: renderer, start: startGame, pause: pauseGame, resume: resumeGame };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof self !== 'undefined' ? self : this);
