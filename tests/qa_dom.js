/* Lumen static QA: every DOM id the app touches must exist in index.html,
   and every asset the page loads must exist on disk. Run: node tests/qa_dom.js */
'use strict';

var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');

var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');

var failures = [];
function check(cond, msg) { if (!cond) failures.push(msg); }

// 1. Every $('id') lookup in app.js resolves to an element in index.html.
var ids = {};
var idRe = /\$\('([^']+)'\)/g, m;
while ((m = idRe.exec(app))) ids[m[1]] = true;
Object.keys(ids).forEach(function (id) {
  var present = new RegExp('id="' + id + '"').test(html);
  check(present, 'app.js looks up #' + id + ' but index.html has no element with that id');
});
check(Object.keys(ids).length > 10, 'expected app.js to reference the main UI ids (found ' + Object.keys(ids).length + ')');

// 2. Every <script src> and <link href> (non-data) exists.
var assetRe = /(?:src|href)="([^"]+)"/g;
while ((m = assetRe.exec(html))) {
  var ref = m[1];
  if (ref.indexOf('data:') === 0 || ref.indexOf('http') === 0 || ref.indexOf('#') === 0) continue;
  check(fs.existsSync(path.join(root, ref)), 'index.html references missing file: ' + ref);
}

// 3. Every script in index.html is actually loaded (game, audio, render, app).
['js/game.js', 'js/audio.js', 'js/render.js', 'js/app.js'].forEach(function (f) {
  check(html.indexOf(f) !== -1, 'index.html should load ' + f);
});

// 4. No dead buttons: every button id in the HTML is wired in app.js.
var btnRe = /<button[^>]*id="([^"]+)"/g;
while ((m = btnRe.exec(html))) {
  var bid = m[1];
  var wired = app.indexOf("$('" + bid + "')") !== -1 || app.indexOf('el.' + bid.replace(/Btn$/, '')) !== -1;
  check(wired, 'button #' + bid + ' is never wired up in app.js');
}

// 5. All inline svg gradients referenced by url(#id) are defined.
var gradRefs = html.match(/url\(#([a-zA-Z0-9_-]+)\)/g) || [];
gradRefs.forEach(function (ref) {
  var gid = ref.slice(5, -1);
  check(new RegExp('id="' + gid + '"').test(html), 'svg gradient #' + gid + ' is referenced but not defined');
});

// 6. Syntax check the browser scripts (they are not modules; parse only).
['js/game.js', 'js/audio.js', 'js/render.js', 'js/app.js'].forEach(function (f) {
  try { new Function(fs.readFileSync(path.join(root, f), 'utf8')); }
  catch (err) { failures.push('syntax error in ' + f + ': ' + err.message); }
});

if (failures.length) {
  console.log('QA failures:');
  failures.forEach(function (f) { console.log('  - ' + f); });
  process.exit(1);
}
console.log('DOM QA passed: ' + Object.keys(ids).length + ' ids checked, all buttons wired, all assets present.');
