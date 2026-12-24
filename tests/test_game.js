/* Lumen core-logic tests. Run: node tests/test_game.js  (or: npm test) */
'use strict';

var assert = require('assert');
var path = require('path');
var LumenGame = require(path.join(__dirname, '..', 'js', 'game.js'));

var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (err) { failed++; console.log('FAIL  ' + name + '\n      ' + err.message); }
}

function seq(values) {
  var i = 0;
  return function () { var v = values[i % values.length]; i++; return v; };
}

function newGame(rng) {
  return new LumenGame({ rng: rng || function () { return 0.5; } });
}

// Helper: drop an orb straight onto the paddle and resolve the catch.
function forceCatch(game, kind) {
  var orb = { id: 999, kind: kind, x: game.paddle.x, y: game.cfg.paddleY - 20, r: 13, vy: 100, age: 0, wobble: 0, wobbleAmp: 0 };
  game.orbs.push(orb);
  // Step a few frames so the orb settles onto the paddle surface.
  for (var i = 0; i < 30 && game.orbs.indexOf(orb) !== -1; i++) game.update(1 / 60);
  assert.strictEqual(game.orbs.indexOf(orb), -1, 'orb should have been resolved by the paddle');
  return game.orbs.length;
}

console.log('\nLumen \u2014 core logic tests\n');

// ---------- Lifecycle ----------
test('starts idle with full lives and zero score', function () {
  var g = newGame();
  assert.strictEqual(g.state, 'idle');
  assert.strictEqual(g.score, 0);
  assert.strictEqual(g.lives, 3);
  assert.strictEqual(g.level, 1);
});

test('start() resets state and enters playing', function () {
  var g = newGame();
  g.score = 250; g.lives = 1; g.combo = 7;
  g.start();
  assert.strictEqual(g.state, 'playing');
  assert.strictEqual(g.score, 0);
  assert.strictEqual(g.lives, 3);
  assert.strictEqual(g.combo, 0);
  assert.strictEqual(g.orbs.length, 0);
});

test('pause() and resume() only act in the right states', function () {
  var g = newGame();
  g.pause();
  assert.strictEqual(g.state, 'idle', 'cannot pause before start');
  g.start();
  g.pause();
  assert.strictEqual(g.state, 'paused');
  g.update(1);
  assert.strictEqual(g.orbs.length, 0, 'no spawning while paused');
  g.resume();
  assert.strictEqual(g.state, 'playing');
});

test('update() does nothing unless playing', function () {
  var g = newGame();
  g.spawnTimer = 0;
  assert.deepStrictEqual(g.update(0.5), []);
  assert.strictEqual(g.orbs.length, 0);
});

// ---------- Spawning ----------
test('spawnOrb respects bounds and rarity rolls', function () {
  var g = newGame(seq([0.01, 0.5, 0.5]));
  var orb = g.spawnOrb();
  assert.strictEqual(orb.kind, 'eclipse', 'roll below eclipse chance makes an eclipse');
  assert.ok(orb.x >= orb.r + 4 && orb.x <= g.cfg.width - orb.r - 4, 'orb stays inside the field');

  var g2 = newGame(seq([0.99, 0.5, 0.5]));
  var light = g2.spawnOrb();
  assert.strictEqual(light.kind, 'light');

  var g3 = newGame(seq([0.2, 0.5, 0.5]));
  var star = g3.spawnOrb();
  assert.strictEqual(star.kind, 'star');
});

test('spawn timer creates orbs while playing', function () {
  var g = newGame();
  g.start();
  g.spawnTimer = 0.01;
  g.update(0.05);
  assert.ok(g.orbs.length >= 1, 'at least one orb spawned');
});

// ---------- Catching ----------
test('catching a light orb scores 10 and grows combo', function () {
  var g = newGame();
  g.start();
  forceCatch(g, 'light');
  assert.strictEqual(g.score, 10);
  assert.strictEqual(g.combo, 1);
  assert.strictEqual(g.spectrum, 1);
});

test('combo multiplier grows every 4 catches and caps at x5', function () {
  var g = newGame();
  g.start();
  // The catch that reaches combo 4 is already paid at x2: 10 + 10 + 10 + 20.
  for (var i = 0; i < 4; i++) forceCatch(g, 'light');
  assert.strictEqual(g.combo, 4);
  assert.strictEqual(g.multiplier(), 2);
  assert.strictEqual(g.score, 50, 'fourth catch bumps to x2');
  forceCatch(g, 'light');
  assert.strictEqual(g.score, 70, 'fifth catch also pays x2');
  g.combo = 40;
  assert.strictEqual(g.multiplier(), 5, 'multiplier caps at x5');
});

test('catching a star pays 40 x multiplier and adds 2 spectrum', function () {
  var g = newGame();
  g.start();
  forceCatch(g, 'star');
  assert.strictEqual(g.score, 40);
  assert.strictEqual(g.spectrum, 2);
});

test('catching a heart restores a lost life but never exceeds max', function () {
  var g = newGame();
  g.start();
  g.lives = 1;
  forceCatch(g, 'heart');
  assert.strictEqual(g.lives, 2);
  g.lives = 3;
  forceCatch(g, 'heart');
  assert.strictEqual(g.lives, 3);
});

// ---------- Misses & hazards ----------
test('missing a light orb breaks the combo', function () {
  var g = newGame();
  g.start();
  g.combo = 6;
  g.orbs.push({ id: 1, kind: 'light', x: 20, y: g.cfg.height + 30, r: 13, vy: 100, age: 0, wobble: 0, wobbleAmp: 0 });
  var events = g.update(0.016);
  assert.strictEqual(g.combo, 0);
  assert.ok(events.some(function (e) { return e.type === 'miss'; }));
});

test('hitting an eclipse costs a life and resets combo', function () {
  var g = newGame();
  g.start();
  g.combo = 5;
  forceCatch(g, 'eclipse');
  assert.strictEqual(g.lives, 2);
  assert.strictEqual(g.combo, 0);
});

test('losing the last life ends the game', function () {
  var g = newGame();
  g.start();
  g.lives = 1;
  forceCatch(g, 'eclipse');
  assert.strictEqual(g.state, 'over');
  assert.strictEqual(g.lives, 0);
});

// ---------- Spectrum burst ----------
test('filling the spectrum triggers a burst, clears eclipses and resets the meter', function () {
  var g = newGame();
  g.start();
  g.spectrum = g.cfg.spectrumGoal - 1;
  g.orbs.push({ id: 77, kind: 'eclipse', x: 100, y: 200, r: 15, vy: 100, age: 0, wobble: 0, wobbleAmp: 0 });
  forceCatch(g, 'light');
  assert.strictEqual(g.spectrum, 0, 'meter reset after burst');
  assert.ok(g.score >= 110, 'burst added a bonus on top of the catch');
  assert.ok(!g.orbs.some(function (o) { return o.kind === 'eclipse'; }), 'eclipses cleared by the burst');
  assert.strictEqual(g.flash, 1, 'white flash triggered');
});

// ---------- Progression ----------
test('score thresholds raise the level', function () {
  var g = newGame();
  g.start();
  g.score = g.cfg.levelStep - 1;
  forceCatch(g, 'light');
  assert.strictEqual(g.level, 2);
});

test('difficulty ramps up with level', function () {
  var g = newGame();
  var d1 = g.difficulty();
  g.level = 5;
  var d5 = g.difficulty();
  assert.ok(d5.fallSpeed > d1.fallSpeed);
  assert.ok(d5.spawnEvery < d1.spawnEvery);
  assert.ok(d5.eclipseChance > d1.eclipseChance);
});

// ---------- Paddle movement ----------
test('paddle follows the pointer target and stays inside the field', function () {
  var g = newGame();
  g.start();
  g.setPointer(-500);
  for (var i = 0; i < 60; i++) g.update(1 / 60);
  var half = g.cfg.paddleW / 2;
  assert.ok(g.paddle.x >= half - 0.001, 'left clamp');
  g.setPointer(9999);
  for (var j = 0; j < 60; j++) g.update(1 / 60);
  assert.ok(g.paddle.x <= g.cfg.width - half + 0.001, 'right clamp');
});

test('arrow keys move the paddle', function () {
  var g = newGame();
  g.start();
  var startX = g.paddle.x;
  g.setKey('right', true);
  for (var i = 0; i < 20; i++) g.update(1 / 60);
  g.setKey('right', false);
  assert.ok(g.paddle.x > startX + 40, 'moved right');
});

console.log('\n' + passed + ' passed, ' + failed + ' failed\n');
if (failed) process.exit(1);
