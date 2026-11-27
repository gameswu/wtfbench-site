'use strict';

var DATA = { site: null, tasks: null, mock: null, rubric: null };
var taskFilter = 'all';
var taskQuery = '';
var mockMode = false;
var realBatch = false;

function $(id) { return document.getElementById(id); }
function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function attr(value) { return esc(value); }
function fmt(n) { return n == null || n === '' ? '—' : new Intl.NumberFormat('en-US').format(n); }
function pct(value, digits) { return value == null || isNaN(value) ? '—' : (Number(value) * 100).toFixed(digits == null ? 1 : digits) + '%'; }
function scoreText(value) { return value == null ? '—' : Number(value).toFixed(1); }
function shortHash(hash) { return hash ? String(hash).slice(0, 12) : '—'; }
function familyClass(family) { return 'family-' + String(family || '').toLowerCase(); }
function familyBadge(family, label) {
  return '<span class="badge badge-family ' + familyClass(family) + '"><span class="family-label"></span>' + esc(label || family) + '</span>';
}
function badge(text, cls) { return '<span class="badge ' + (cls || '') + '">' + esc(text) + '</span>'; }
function mockBadge() { return '<span class="badge badge-mock">MOCK DATA</span>'; }
function mockIdentity() { return '<span class="badge badge-mock">MOCK IDENTITY</span>'; }
function realBadge(text) { return '<span class="badge badge-real">' + esc(text || 'REAL EVIDENCE') + '</span>'; }
function getJSON(path) {
  return fetch(path, { cache: 'no-store' }).then(function (response) {
    if (!response.ok) throw new Error('Could not load ' + path);
    return response.json();
  });
}
function modelById(id) {
  if (!DATA.mock) return null;
  return DATA.mock.leaderboard.find(function (m) { return m.id === id; }) || null;
}
function evaluationById(id) {
  if (!DATA.mock) return null;
  return DATA.mock.evaluations.find(function (e) { return e.id === id; }) || null;
}
function evaluationForTask(taskId, modelId) {
  if (!DATA.mock) return null;
  if (modelId) return DATA.mock.evaluations.find(function (e) { return e.taskId === taskId && e.candidate.id === modelId; }) || null;
  return DATA.mock.evaluations.find(function (e) { return e.taskId === taskId; }) || null;
}

var LOGO_FILES = {
  deepseek: 'assets/img/models/deepseek.svg',
  anthropic: 'assets/img/models/anthropic.svg',
  openai: 'assets/img/models/openai.svg',
  gemini: 'assets/img/models/gemini.svg'
};
function logoMarkup(key, size, cls) {
  var s = size || 34;
  var classes = 'model-logo logo-' + key + ' ' + (cls || '');
  if (LOGO_FILES[key]) {
    return '<span class="' + classes + '" style="width:' + s + 'px;height:' + s + 'px"><img src="' + attr(LOGO_FILES[key]) + '" alt="' + esc(key) + ' logo"></span>';
  }
  return '<span class="' + classes + '" style="width:' + s + 'px;height:' + s + 'px"><svg viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#5E6C79"/><text x="32" y="40" text-anchor="middle" font-family="Georgia, serif" font-size="26" fill="#fff">?</text></svg></span>';
}

function bands() {
  if (DATA.rubric && DATA.rubric.score_bands) return DATA.rubric.score_bands;
  if (DATA.mock && DATA.mock.bands) return DATA.mock.bands;
  return [
    {key:'inadequate',label:'Inadequate',min:0,max:39,color:'#A6422D'},
    {key:'partial',label:'Partial',min:40,max:59,color:'#D18155'},
    {key:'competent',label:'Competent',min:60,max:74,color:'#B08A45'},
    {key:'strong',label:'Strong',min:75,max:89,color:'#5B9A83'},
    {key:'exemplary',label:'Exemplary',min:90,max:100,color:'#2D7468'}
  ];
}
function bandFor(score) {
  if (score == null) return {key:'format-failure', label:'Format failure', color:'#8d2c1c'};
  var list = bands();
  for (var i = 0; i < list.length; i += 1) if (score <= list[i].max) return list[i];
  return list[list.length - 1];
}
function bandBadge(score) {
  var b = bandFor(score);
  return '<span class="badge band-badge" style="color:' + b.color + ';border-color:' + b.color + '55;background:' + b.color + '12">' + esc(b.label) + '</span>';
}
function scoreTrack(score) {
  var v = score == null ? 0 : Math.max(0, Math.min(100, score));
  var tint = score == null ? '#8d2c1c' : bandFor(score).color;
  return '<div class="score-track"><div class="score-fill" style="width:' + v + '%;background:' + tint + '"></div></div>';
}
function bandStack(counts, valid) {
  var total = valid || 1;
  return '<div class="band-stack">' + bands().map(function (b) {
    var count = counts && counts[b.key] ? counts[b.key] : 0;
    return '<span class="band-segment" style="width:' + (count / total * 100) + '%;background:' + b.color + '" title="' + esc(b.label) + ': ' + count + '"></span>';
  }).join('') + '</div>';
}
function bandStackLabel(model) {
  return bands().filter(function (b) { return (model.bands[b.key] || 0) > 0; }).map(function (b) {
    return model.bands[b.key] + ' ' + b.label.toLowerCase();
  }).join(' · ');
}
function dimensionByKey(key) {
  if (!DATA.mock) return null;
  return DATA.rubric ? DATA.rubric.dimensions.find(function (d) { return d.key === key; }) || null : null;
}

function boot() {
  getJSON('data/site.json').then(function (site) {
    DATA.site = site;
    var resultsPath = site.results_path || 'data/results.json';
    return Promise.all([getJSON('data/tasks.json'), getJSON(resultsPath).catch(function () { return null; }), getJSON('data/rubric.json').catch(function () { return null; })]);
  }).then(function (values) {
    DATA.tasks = values[0]; DATA.mock = values[1]; DATA.rubric = values[2] || (values[1] && values[1].rubric) || null;
    mockMode = !!(DATA.site && DATA.site.mock && DATA.mock && DATA.mock.mock);
    realBatch = !!(DATA.mock && DATA.mock.mock === false);
    setupChrome(); setupMenu(); render();
  }).catch(function (error) {
    $('view').innerHTML = '<div class="empty-state"><h2>Could not load the benchmark data</h2><p>' + esc(error.message) + '. Run the site through a local HTTP server rather than opening index.html directly.</p></div>';
  });
}
function setupChrome() { }
function setupMenu() {
  var button = $('menu-button'), sidebar = $('sidebar'), scrim = $('mobile-scrim');
  if (!button || !sidebar || !scrim) return;
  function close() { sidebar.classList.remove('open'); scrim.hidden = true; button.setAttribute('aria-expanded', 'false'); }
  button.addEventListener('click', function () {
    var open = !sidebar.classList.contains('open');
    sidebar.classList.toggle('open', open); scrim.hidden = !open; button.setAttribute('aria-expanded', String(open));
  });
  scrim.addEventListener('click', close);
  document.querySelectorAll('.nav a').forEach(function (link) { link.addEventListener('click', close); });
}
function routeParts() {
  var clean = (window.location.hash || '#/overview').replace(/^#\/?/, '');
  if (!clean) return ['overview'];
  return clean.split('/').map(function (part) { try { return decodeURIComponent(part); } catch (e) { return part; } });
}
function setActiveNav(key) {
  document.querySelectorAll('[data-nav]').forEach(function (link) { link.classList.toggle('active', link.getAttribute('data-nav') === key); });
}
function crumb(text) { $('crumbs').textContent = text; }
function setView(html) {
  var view = $('view'); view.innerHTML = html; view.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: 'auto' });
}
function pageHead(eyebrow, title, lede, actions) {
  return '<div class="page-head"><div><div class="eyebrow">' + esc(eyebrow) + '</div><h1 class="page-title">' + title + '</h1></div><div class="page-actions">' + (actions || '') + '</div></div>';
}
function emptyState(title, text) { return '<div class="empty-state"><h2>' + esc(title) + '</h2><p>' + esc(text) + '</p></div>'; }
function mockNotice(extra) {
  if (!mockMode) return '';
  return '<div class="callout callout-warn"><div class="eyebrow">Preview data</div><p>' + (extra || DATA.mock.notice) + '</p></div>';
}
function mdInline(text) {
  var escaped = esc(text);
  return escaped.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+|#[^)]+)\)/g, '<a href="$2">$1</a>');
}
function mdToHtml(markdown, skipFirstHeading) {
  var lines = String(markdown || '').replace(/\r/g, '').split('\n');
  var out = [], paragraph = [], listType = null, skipped = !skipFirstHeading;
  function closeList() { if (listType) { out.push('</' + listType + '>'); listType = null; } }
  function flushParagraph() { if (paragraph.length) { out.push('<p>' + mdInline(paragraph.join(' ')) + '</p>'); paragraph = []; } }
  function openList(type) { if (listType !== type) { closeList(); listType = type; out.push('<' + type + '>'); } }
  for (var i = 0; i < lines.length; i += 1) {
    var line = lines[i].trim();
    if (line === '') { flushParagraph(); closeList(); continue; }
    var heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) { flushParagraph(); closeList(); if (!skipped) { skipped = true; continue; } var level = heading[1].length; out.push('<h' + level + '>' + mdInline(heading[2]) + '</h' + level + '>'); continue; }
    if (/^---+$/.test(line)) { flushParagraph(); closeList(); out.push('<hr>'); continue; }
    var bullet = /^[-*]\s+(.*)$/.exec(line);
    if (bullet) { flushParagraph(); openList('ul'); out.push('<li>' + mdInline(bullet[1]) + '</li>'); continue; }
    var ordered = /^\d+\.\s+(.*)$/.exec(line);
    if (ordered) { flushParagraph(); openList('ol'); out.push('<li>' + mdInline(ordered[1]) + '</li>'); continue; }
    paragraph.push(line);
  }
  flushParagraph(); closeList();
  return out.join('');
}

function scoreScaleFull() {
  return '<div class="score-scale-wrap"><div class="score-scale-bar">' + bands().map(function (b) {
    return '<span class="score-scale-segment" style="flex:' + (b.max - b.min + 1) + ';background:' + b.color + '" title="' + esc(b.label) + ': ' + b.min + '–' + b.max + '"></span>';
  }).join('') + '</div><div class="score-scale-ticks"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div><div class="score-scale-legend">' + bands().map(function (b) {
    return '<span class="scale-legend-item"><i style="background:' + b.color + '"></i><strong>' + b.min + '–' + b.max + '</strong> ' + esc(b.label) + '</span>';
  }).join('') + '</div></div>';
}
function scoreDial(score, bandLabel) {
  var v = score == null ? 0 : Math.max(0, Math.min(100, score));
  var b = bandFor(score);
  return '<div class="score-dial" style="background:conic-gradient(' + b.color + ' 0 ' + v + '%, #e5e0d4 ' + v + '% 100%)"><div class="score-dial-inner"><strong>' + scoreText(score) + '</strong><small>/ 100</small><span>' + esc(bandLabel || b.label) + '</span></div></div>';
}

function pageOverview() {
  var m = DATA.mock;
  var top = m ? m.leaderboard[0] : null;
  var heroPanel = '<div class="hero-panel">' +
    '<div class="hero-panel-head"><span class="hero-panel-title">Snapshot</span></div>' +
    '<div class="signal-list">' +
      '<div class="signal-row"><span class="signal-label">Score scale</span><span class="signal-value">0–100</span></div>' +
      '<div class="signal-row"><span class="signal-label">Rubric stages</span><span class="signal-value">2<small> weighted</small></span></div>' +
      '<div class="signal-row"><span class="signal-label">Catalog</span><span class="signal-value">50<small> tasks</small></span></div>' +
      '<div class="signal-row"><span class="signal-label">Valid evaluations</span><span class="signal-value">' + fmt(m ? m.stats.validEvaluations : 0) + '<small> / ' + fmt(m ? m.stats.evaluations : 0) + '</small></span></div>' +
    '</div>' +
    '</div>';
  var metrics = '<div class="metric-grid">' +
    '<div class="metric"><div class="metric-label">Top mean score</div><div class="metric-value">' + (top ? scoreText(top.mean) : '—') + '<small style="font-size:14px"> /100</small></div><div class="metric-sub">' + (top ? esc(top.name) : 'No scored batch') + '</div></div>' +
    '<div class="metric"><div class="metric-label">Rubric</div><div class="metric-value">2<span style="font-size:16px"> stages</span></div><div class="metric-sub">7 dimensions · weighted</div></div>' +
    '<div class="metric"><div class="metric-label">Models</div><div class="metric-value">4</div><div class="metric-sub">same 50-task set</div></div>' +
    '<div class="metric"><div class="metric-label">Task catalog</div><div class="metric-value">50</div><div class="metric-sub">four families</div></div>' +
  '</div>';
  var topTable = '';
  if (m && m.leaderboard.length) {
    topTable = '<div class="leaderboard"><table class="data-table"><thead><tr><th class="rank">#</th><th>Candidate</th><th class="win-col">Mean absolute score</th><th class="num">95% CI</th><th>Band profile</th></tr></thead><tbody>' + m.leaderboard.slice(0, 3).map(function (model, index) {
      return '<tr class="' + (index === 0 ? 'rank-one' : '') + '"><td class="rank">' + (index + 1).toString().padStart(2, '0') + '</td><td><div class="model-cell">' + logoMarkup(model.logo, 32) + '<div><div class="candidate-name">' + esc(model.name) + '</div><div class="candidate-sub">' + esc(model.provider) + '</div></div></div></td><td class="win-col"><div class="score-line"><strong>' + scoreText(model.mean) + '</strong><small>/100</small></div>' + scoreTrack(model.mean) + '</td><td class="num">' + scoreText(model.ciLow) + '–' + scoreText(model.ciHigh) + '</td><td>' + bandStack(model.bands, model.valid) + '<span class="band-mini-label">' + esc(bandStackLabel(model)) + '</span></td></tr>';
    }).join('') + '</tbody></table></div></div>';
  } else {
    topTable = emptyState('No scored batch yet', 'A full run will populate this view.');
  }
  var pilotCard;
  if (realBatch) {
    pilotCard = '<div class="panel"><div class="panel-head"><div class="panel-title">Batch coverage</div></div><div class="panel-body">' +
      '<div class="evidence-stat"><span>Valid reviews</span><strong>' + fmt(m.stats.validEvaluations) + ' / ' + fmt(m.stats.evaluations) + '</strong></div>' +

      '<a class="btn btn-primary" href="#/batch">Open full batch results →</a></div></div>';
  } else {
    pilotCard = '';
  }
  var evalItem = (m && m.evaluations.length) ? m.evaluations.slice().sort(function (a, b) { return b.score - a.score; })[0] : null;
  var evidencePreview = evalItem ? '<div class="evidence-preview"><div><div class="eyebrow">Report evidence</div><h3>' + esc(evalItem.candidate.name) + ' <span class="muted">absolute score</span></h3><p>' + esc(taskTitle(evalItem.taskId)) + '</p><div class="evidence-preview-stats"><span>Score <strong>' + scoreText(evalItem.score) + '</strong></span><span>Band <strong>' + esc(evalItem.bandLabel) + '</strong></span></div></div><div class="evidence-preview-score">' + scoreDial(evalItem.score, evalItem.bandLabel) + '</div><div><a class="btn btn-secondary" href="#/evidence/' + encodeURIComponent(evalItem.id) + '">Open report evidence →</a></div></div>' : '';
  return '<section class="page">' +
    '<div class="hero"><div class="hero-copy"><div class="eyebrow">WTFBench</div><h1 class="hero-title">Worlds that <em>refuse</em> to behave.</h1><div class="button-row"><a class="btn btn-primary" href="#/batch">Open batch results <span aria-hidden="true">→</span></a><a class="btn btn-secondary" href="#/methodology">Read rubric</a></div></div>' + heroPanel + '</div>' + metrics +
    '<div class="section"><div class="section-head"><h2 class="section-title">Batch leaderboard</h2><span class="section-index">' + (realBatch ? (m.leaderboard.length + ' models · absolute score') : 'Mock candidates · absolute score') + '</span></div><div class="split-grid"><div>' + topTable + '</div>' + pilotCard + '</div></div>' +
    
    '<div class="section"><div class="section-head"><h2 class="section-title">Score scale</h2><span class="section-index">Five absolute bands</span></div>' + scoreScaleFull() + '</div>' +
    evidencePreview +
    '</section>';
}
function taskTitle(taskId) {
  var t = DATA.tasks.tasks.find(function (x) { return x.id === taskId; });
  return t ? t.title : taskId;
}

function pageBatch() {
  var m = DATA.mock;
  if (!m) return '<section class="page">' + pageHead('Results', 'Batch results', 'Absolute scores from a weighted report rubric.') + emptyState('No scored batch yet', 'A full run with a frozen rubric is needed before a batch table exists.') + '</section>';
  var batch = m.batch, rubric = DATA.rubric || m.rubric, top = m.leaderboard[0];
  var banner = '<div class="batch-banner"><div class="batch-banner-main"><div class="eyebrow">Batch results</div><h2>' + esc(batch.label) + '</h2><div class="batch-meta"><span>Tasks <strong>' + fmt(batch.taskCount) + '</strong></span><span>Candidates <strong>' + fmt(batch.candidateCount) + '</strong></span></div></div></div></div>';
  var realCallout = '';
  var stats = '<div class="metric-grid">' +
    '<div class="metric"><div class="metric-label">Top mean score</div><div class="metric-value">' + scoreText(top.mean) + '<small style="font-size:14px"> /100</small></div><div class="metric-sub">' + esc(top.name) + ' · 95% CI ' + scoreText(top.ciLow) + '–' + scoreText(top.ciHigh) + '</div></div>' +
    '<div class="metric"><div class="metric-label">Valid evaluations</div><div class="metric-value">' + fmt(m.stats.validEvaluations) + '<small style="font-size:14px"> / ' + fmt(m.stats.evaluations) + '</small></div></div>' +
    '<div class="metric"><div class="metric-label">Rubric dimensions</div><div class="metric-value">7</div><div class="metric-sub"></div></div>' +
  '</div>';
  var rows = m.leaderboard.map(function (model, index) {
    return '<tr class="' + (index === 0 ? 'rank-one' : '') + '"><td class="rank">' + (index + 1).toString().padStart(2, '0') + '</td><td><div class="model-cell">' + logoMarkup(model.logo, 34) + '<div><div class="candidate-name">' + esc(model.name) + '</div><div class="candidate-sub">' + esc(model.provider) + '</div></div></div></td><td class="win-col"><div class="score-line"><strong>' + scoreText(model.mean) + '</strong><small>/100</small></div>' + scoreTrack(model.mean) + '<div class="score-line-sub">median ' + scoreText(model.median) + '</div></td><td class="num">' + scoreText(model.ciLow) + '–' + scoreText(model.ciHigh) + '</td><td><span class="badge ' + (model.valid === model.total ? 'badge-valid' : 'badge-mock') + '">' + model.valid + ' / ' + model.total + ' valid</span></td><td class="band-cell">' + bandStack(model.bands, model.valid) + '<span class="band-mini-label">' + esc(bandStackLabel(model)) + '</span></td></tr>';
  }).join('');
  var table = '<div class="leaderboard"><table class="data-table score-table"><thead><tr><th class="rank">#</th><th>Model identity</th><th class="win-col">Mean absolute score</th><th class="num">95% CI</th><th>Validity</th><th>Band profile</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  var cards = '';
  var rubricPanel = '';
  var dimMatrix = '<div class="section"><div class="section-head"><h2 class="section-title">Dimension profile</h2><span class="section-index">' + (realBatch ? 'Mean score, 0–100' : 'Mean score, mock') + '</span></div><div class="dimension-matrix-wrap"><table class="dimension-matrix"><thead><tr><th>Model</th>' + rubric.dimensions.map(function (d) { return '<th title="' + esc(d.name) + '">' + esc(d.name) + '</th>'; }).join('') + '</tr></thead><tbody>' + m.leaderboard.map(function (model) {
    return '<tr><th><span class="mini-dot" style="background:' + attr(model.tint) + '"></span>' + esc(model.short) + '</th>' + rubric.dimensions.map(function (d) { return '<td class="' + (model.dimensions[d.key] >= 75 ? 'dim-strong' : '') + '">' + scoreText(model.dimensions[d.key]) + '</td>'; }).join('') + '</tr>';
  }).join('') + '</tbody></table></div></div>';
  var distribution = '<div class="section"><div class="section-head"><h2 class="section-title">Score distribution</h2><span class="section-index">Five absolute bands</span></div><div class="distribution-panel">' + m.leaderboard.map(function (model) {
    return '<div class="distribution-row"><div class="distribution-label">' + logoMarkup(model.logo, 24) + '<span>' + esc(model.name) + '</span></div><div class="distribution-stack">' + bands().map(function (b) {
      return '<span class="distribution-segment" style="width:' + ((model.bands[b.key] || 0) / model.valid * 100) + '%;background:' + b.color + '" title="' + esc(b.label) + ': ' + (model.bands[b.key] || 0) + '"></span>';
    }).join('') + '</div><div class="distribution-counts">' + bands().map(function (b) { return '<span>' + (model.bands[b.key] || 0) + '</span>'; }).join('') + '</div></div>';
  }).join('') + '<div class="distribution-legend">' + bands().map(function (b) { return '<span><i style="background:' + b.color + '"></i>' + esc(b.label) + '</span>'; }).join('') + '</div></div></div>';
  var family = '<div class="section"><div class="section-head"><h2 class="section-title">By family</h2><span class="section-index">Mean absolute score</span></div><div class="family-grid">' + Object.keys(m.familyStats).map(function (key) {
    var fam = m.familyStats[key];
    return '<div class="family-card"><div class="family-card-head"><span class="badge badge-family ' + familyClass(key) + '"><span class="family-label"></span>' + esc(fam.label) + '</span><span class="badge">' + esc(key) + '</span></div><div class="family-bars">' + fam.models.slice().sort(function (a, b) { return (b.mean || 0) - (a.mean || 0); }).map(function (entry) {
      var model = modelById(entry.id);
      return '<div class="family-bar-row"><span class="family-model"><span class="mini-dot" style="background:' + attr(model ? model.tint : '#333') + '"></span>' + esc(model ? model.short : entry.id) + '</span><div class="family-bar-track"><div class="family-bar-fill" style="width:' + (entry.mean || 0) + '%;background:' + attr(model ? model.tint : '#333') + '"></div></div><span class="family-bar-value">' + scoreText(entry.mean) + '</span></div>';
    }).join('') + '</div></div>';
  }).join('') + '</div></div>';
  var heat = '<div class="section"><div class="section-head"><h2 class="section-title">Task score heatmap</h2><span class="section-index">50 tasks × ' + m.leaderboard.length + ' models' + ' · absolute</span></div>' + heatmapHTML() + '</div>';
  return '<section class="page">' + pageHead('Results', 'Batch results', 'Absolute scores for four models on the same 50-task report rubric.', '<a class="btn btn-secondary" href="' + (realBatch ? 'data/results.json' : 'data/mock/results.json') + '" download>Download result data</a><a class="btn btn-ghost" href="#/rubric">Full rubric →</a>') + banner + realCallout + stats + '<div class="section"><div class="section-head"><h2 class="section-title">Candidate ranking</h2><span class="section-index">' + (realBatch ? 'Mean absolute score' : 'Mock · mean absolute score') + '</span></div>' + table + '</div>' + rubricPanel + dimMatrix + distribution + family + heat + '</section>';
}
function heatmapHTML() {
  var m = DATA.mock;
  if (!m || !m.heatmap) return '';
  var ids = m.heatmap.taskIds;
  var header = '<tr><th class="heat-model-head">Model</th>' + ids.map(function (id) { return '<th class="heat-task-head" title="' + esc(id) + '">' + esc(id.replace('WTFS-', '')) + '</th>'; }).join('') + '</tr>';
  var body = m.leaderboard.map(function (model) {
    var scores = m.heatmap.models[model.id] || [];
    return '<tr><th class="heat-model"><span class="mini-dot" style="background:' + attr(model.tint) + '"></span>' + esc(model.short) + '</th>' + ids.map(function (id, idx) {
      var score = scores[idx];
      var b = bandFor(score);
      var alpha = score == null ? 0.06 : (0.12 + Math.max(0, score - 35) / 65 * 0.55);
      var background = score == null ? 'rgba(141,44,28,0.15)' : 'rgba(45,116,104,' + alpha.toFixed(2) + ')';
      var textColor = score == null ? '#6d2116' : (score >= 82 ? '#ffffff' : '#1c1e1a');
      var ev = evaluationForTask(id, model.id);
      var inner = score == null ? '—' : (ev ? '<a href="#/evidence/' + encodeURIComponent(ev.id) + '" style="color:inherit;text-decoration:underline">' + scoreText(score) + '</a>' : scoreText(score));
      return '<td class="heat-cell' + (score == null ? ' heat-fail-cell' : '') + '" style="background:' + background + ';color:' + textColor + '" title="' + esc(id) + ' · ' + esc(model.name) + ' · ' + (score == null ? 'no report' : scoreText(score) + ' · ' + b.label) + '">' + inner + '</td>';
    }).join('') + '</tr>';
  }).join('');
  return '<div class="heatmap-wrap"><table class="heatmap">' + header + body + '</table></div><div class="heatmap-legend"><span class="heat-low">low absolute score</span><span class="heat-high">high absolute score</span><span class="heat-fail">no report</span><span class="heat-note">Hover for details; click a cell to open its evidence.</span></div>';
}

function pageTasks() {
  var chips = ['all'].concat(Object.keys(DATA.tasks.families)).map(function (key) {
    var label = key === 'all' ? 'All tasks' : key + ' · ' + (DATA.tasks.families[key].split(' · ')[1] || '');
    return '<button class="filter-chip ' + (key === 'all' ? 'active' : '') + '" data-family="' + esc(key) + '">' + esc(label) + '</button>';
  }).join('');
  return '<section class="page">' + pageHead('Catalog', 'Task catalog', 'Fifty complete modeling tasks. Every task asks for a report, not an answer; every source boundary is part of the problem.', '<a class="btn btn-secondary" href="assets/pdf/WTFBench_50_MCM_Problems.pdf" target="_blank" rel="noopener">Problem bank PDF ↗</a>') +
    '<div class="task-toolbar"><div class="search-wrap"><input id="task-search" class="search" type="search" placeholder="Search task ID, title, or source…" autocomplete="off"></div><div class="filter-chips">' + chips + '</div><div class="toolbar-count" id="task-count">' + DATA.tasks.tasks.length + ' tasks</div></div><div class="task-grid" id="task-grid"></div></section>';
}
function taskCard(task, summary) {
  var source = task.source.length > 130 ? task.source.slice(0, 127) + '…' : task.source;
  var best = summary && summary.bestModel ? modelById(summary.bestModel) : null;
  var scoreTag = best && summary.scores[best.id].valid ? '<span class="badge ' + (mockMode ? 'badge-mock' : 'badge-real') + '">' + scoreText(summary.scores[best.id].score) + '</span>' : '<span class="badge">No score</span>';
  var ev = evaluationForTask(task.id);
  return '<a class="task-card" href="#/task/' + encodeURIComponent(task.id) + '"><div class="task-card-head"><span class="task-id">' + esc(task.id) + '</span>' + familyBadge(task.family, task.family) + '</div><h3 class="task-title">' + esc(task.title) + '</h3><p class="task-source">' + esc(source) + '</p><div class="task-card-foot"><span>' + (best ? esc(best.name) : 'No valid report') + '</span><span class="task-card-score">' + scoreTag + (ev ? ' <span class="badge badge-real">evidence</span>' : '') + '</span>' + '</div></a>';
}
function updateTaskGrid() {
  var grid = $('task-grid'); if (!grid) return;
  var query = taskQuery.trim().toLowerCase();
  var tasks = DATA.tasks.tasks.filter(function (task) {
    if (taskFilter !== 'all' && task.family !== taskFilter) return false;
    return !query || (task.id + ' ' + task.title + ' ' + task.source).toLowerCase().indexOf(query) >= 0;
  });
  var summaries = {}; if (DATA.mock) DATA.mock.tasks.forEach(function (row) { summaries[row.taskId] = row; });
  grid.innerHTML = tasks.length ? tasks.map(function (task) { return taskCard(task, summaries[task.id]); }).join('') : '<div class="empty-state"><h2>No matching tasks</h2><p>Try a different search or family filter.</p></div>';
  var count = $('task-count'); if (count) count.textContent = tasks.length + ' of ' + DATA.tasks.tasks.length + ' tasks';
}
function initTaskPage() {
  var input = $('task-search'); if (!input) return;
  input.value = taskQuery;
  input.addEventListener('input', function () { taskQuery = input.value; updateTaskGrid(); });
  document.querySelectorAll('[data-family]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      taskFilter = chip.getAttribute('data-family');
      document.querySelectorAll('[data-family]').forEach(function (other) { other.classList.toggle('active', other === chip); });
      updateTaskGrid();
    });
  });
  updateTaskGrid();
}

function pageTask(id) {
  var task = DATA.tasks.tasks.find(function (t) { return t.id === id; });
  if (!task) return '<section class="page">' + pageHead('Task', 'Task not found', 'The requested task ID is not in this catalog.') + emptyState('Unknown task', id) + '</section>';
  var summary = DATA.mock ? DATA.mock.tasks.find(function (row) { return row.taskId === id; }) : null;
  var aside = '<div class="evidence-card"><div class="eyebrow">Model results</div>';
  if (summary) {
    aside += '<div class="model-score-list">' + DATA.mock.leaderboard.map(function (model) {
      var rec = summary.scores[model.id];
      var e = evaluationForTask(id, model.id);
      var link = e ? '<a class="badge" href="#/evidence/' + encodeURIComponent(e.id) + '">evidence</a>' : '';
      return '<div class="model-score-list-row">' + logoMarkup(model.logo, 22) + '<span>' + esc(model.name) + '</span><strong>' + (rec && rec.valid ? scoreText(rec.score) : '—') + '</strong>' + link + '</div>';
    }).join('') + '</div>';
  } else {
    aside += '<p class="note-line">No completed report is attached to this task yet.</p>';
  }
  aside += '</div>';
  return '<section class="page">' +
    '<div class="eyebrow">Task / ' + esc(task.id) + '</div><div class="page-head"><div><div class="task-tag-row">' + familyBadge(task.family, task.family_label) + '<span class="badge">' + (task.words || 0) + ' words</span></div><h1 class="page-title">' + esc(task.title) + '</h1><p class="page-lede">' + esc(task.source) + '</p></div><div class="page-actions"><a class="btn btn-ghost" href="#/tasks">← All tasks</a></div></div>' +
    '<div class="task-layout"><div class="task-main"><div class="prose">' + mdToHtml(task.taskMarkdown, true) + '</div><details class="dossier"><summary>Source dossier</summary><div class="prose">' + mdToHtml(task.dossierMarkdown, false) + '</div></details></div><aside class="task-aside">' + aside + '</aside></div></section>';
}

function pageEvidence(id) {
  var m = DATA.mock;
  var ev = null;
  if (id) ev = evaluationById(id);
  else ev = (m && m.evaluations.length) ? m.evaluations.slice().sort(function (a, b) { return b.score - a.score; })[0] : null;
  if (!ev) return '<section class="page">' + pageHead('Evidence', 'Report evidence', 'A single candidate report with its absolute rubric score.') + emptyState('No report evidence yet', 'No report evidence is available.') + '</section>';
  var isReal = !!ev.real;
  var rubric = DATA.rubric;
  var task = DATA.tasks.tasks.find(function (t) { return t.id === ev.taskId; });
  var candidate = ev.candidate;
  var stageCards = ev.stageScores.map(function (stage) {
    return '<div class="stage-card compact"><div class="stage-head"><div><div class="eyebrow">' + (stage.id === 'evidence_model' ? 'Stage 01' : 'Stage 02') + '</div><h3>' + esc(stage.name) + '</h3></div><span class="stage-score">' + scoreText(stage.score) + '</span></div><div class="stage-weight-line">weight ' + pct(stage.weight, 0) + '</div></div>';
  }).join('');
  var dims = ev.dimensions.map(function (dim) {
    var stageName = dim.stage === 'evidence_model' ? 'Evidence & model' : 'Validation & insight';
    return '<div class="dimension-item"><div class="dimension-row single"><span class="dimension-name">' + esc(dim.name) + '<em>raw ' + fmt(dim.rawScore) + ' / 4 · w ' + fmt(dim.weight * 100) + '% · ' + esc(stageName) + '</em></span><div class="dimension-bars"><div class="dimension-track"><div class="dimension-fill candidate" style="width:' + dim.score + '%"></div></div></div><span class="dimension-score">' + fmt(dim.rawScore) + '/4</span></div><p class="dimension-evidence">' + esc(dim.evidence || 'No evidence note supplied.') + '</p></div>';
  }).join('');
  var rawPayload = {
    id: ev.id, taskId: ev.taskId, candidate: candidate.id, score: ev.score,
    rawScore: ev.rawScore, band: ev.band,
    stageScores: ev.stageScores, dimensions: ev.dimensions, rationale: ev.rationale,
  };
  var raw = esc(JSON.stringify(rawPayload, null, 2));
  var report = ev.report;
  var tag = isReal
    ? realBadge('REAL RUN') + badge(ev.bandLabel) + ''
    : mockBadge() + badge(ev.bandLabel) + badge('mock report');
  var reportBadge = isReal ? realBadge('REAL REPORT') : mockIdentity();
  var bottom = isReal
    ? '<div class="callout callout-info"><h3>Report evidence</h3><p>Seven absolute dimensions.</p><p><a class="btn btn-ghost" href="' + attr(report.pdf || 'data/results.json') + '" target="_blank" rel="noopener">Open report PDF ↗</a>' + (report.tex ? ' <a class="btn btn-ghost" href="' + attr(report.tex) + '" download>Download TeX</a>' : '') + ' <a class="btn btn-ghost" href="data/results.json" download>Download all scores</a></p></div>'
    : mockNotice('The report PDF, candidate identity, dimensions, and score are mock data for layout review. The page demonstrates a single-report evidence contract; it does not compare candidates.');
  return '<section class="page">' +
    '<div class="pair-header evidence-header"><div><div class="eyebrow">Report evidence / ' + esc(ev.taskId) + '</div><h1 class="pair-title">' + esc(candidate.name) + ' <span class="muted">absolute report score</span></h1><p class="page-lede">' + esc(task ? task.title : ev.taskId) + '</p><div class="task-tag-row">' + tag + (task ? '<a class="badge" href="#/task/' + encodeURIComponent(task.id) + '">' + esc(task.id) + ' task page →</a>' : '') + '</div></div><div class="score-dial-wrap">' + scoreDial(ev.score, ev.bandLabel) + '<div class="dial-baseline">score</div></div></div>' +
    '<div class="comparison-meta"><div class="comparison-stat"><span>Score</span><strong>' + scoreText(ev.score) + ' / 100</strong></div><div class="comparison-stat"><span>Band</span><strong>' + esc(ev.bandLabel) + '</strong></div></div>' +
    '<div class="section"><div class="section-head"><h2 class="section-title">The report</h2><span class="section-index">' + (isReal ? 'Real candidate PDF' : 'Mock candidate PDF') + '</span></div><div class="report-grid single"><div class="report-card candidate-report"><div class="report-card-head"><div><div class="report-title">Candidate report</div><div class="report-sub">' + esc(candidate.name) + ' · ' + esc(candidate.provider) + '</div></div>' + reportBadge + '</div><iframe class="pdf-frame" src="' + attr(report.pdf) + '" title="Candidate report PDF"></iframe><div class="report-card-foot"><span>' + fmt(report.pages) + ' pages</span><span>' + fmt(report.references) + ' refs</span><a href="' + attr(report.pdf) + '" target="_blank" rel="noopener">Open PDF ↗</a>' + (report.tex ? '<a href="' + attr(report.tex) + '" download>Download TeX</a>' : '') + '</div></div></div></div>' +
    '<div class="section"><div class="section-head"><h2 class="section-title">Stage and dimension scores</h2><span class="section-index">Weighted rubric</span></div><div class="stage-grid">' + stageCards + '</div><div class="judge-panel"><div class="judge-head"><div><div class="judge-title">Dimension breakdown</div></div>' + (isReal ? realBadge('REAL REVIEW') : '<div class="badge badge-mock">MOCK REVIEW</div>') + '</div><div class="judge-body"><div><div class="dimension-legend"><span><i class="legend-dot" style="background:#2d7468"></i>Candidate dimension score</span></div><div class="dimension-list">' + dims + '</div></div><div class="judge-side"><div class="order-grid"><div class="order-row"><span>Final score</span><strong>' + scoreText(ev.score) + '</strong></div><div class="order-row"><span>Band</span><strong>' + esc(ev.bandLabel) + '</strong></div></div><p class="rationale">' + esc(ev.rationale) + '</p></div></div></div><details class="raw-details"><summary>Raw review JSON</summary><pre>' + raw + '</pre></details></div>' +
    '<div class="section"><div class="section-head"><h2 class="section-title">Candidate metadata</h2><span class="section-index">' + (isReal ? 'Real run' : 'Mock identity') + '</span></div><div class="panel candidate-panel"><div class="panel-head"><div><div class="panel-title">Candidate identity</div></div>' + reportBadge + '</div><div class="panel-body"><div class="candidate-highlight">' + logoMarkup(candidate.logo, 50) + '<div><div class="candidate-name">' + esc(candidate.name) + '</div><div class="candidate-sub">' + esc(candidate.provider) + '</div></div></div><div class="evidence-stat"><span>Task</span><strong>' + esc(ev.taskId) + '</strong></div></div></div></div>' +
    '<div class="section">' + bottom + '</div></section>';
}

function pageRubric() {
  var r = DATA.rubric;
  if (!r) return '<section class="page">' + pageHead('Reference', 'Rubric', 'The scoring rubric is not loaded.') + emptyState('No rubric data', 'data/rubric.json is required.') + '</section>';
  var flow = r.workflow.map(function (step, index) {
    var weight = step.weight == null ? '' : '<div class="flow-weight">' + pct(step.weight, 0) + '</div>';
    return '<div class="rubric-flow-step"><div class="flow-number">' + (index + 1).toString().padStart(2, '0') + '</div><div class="flow-label">' + esc(step.label) + '</div><div class="flow-kind">' + esc(step.kind) + '</div>' + weight + '</div>';
  }).join('<span class="rubric-flow-arrow" aria-hidden="true">→</span>');
  var stages = r.stages.map(function (stage) {
    var dims = r.dimensions.filter(function (d) { return d.stage === stage.id; });
    var dimRows = dims.map(function (d) {
      var anchors = d.anchors.map(function (text, index) {
        return '<tr><td class="anchor-score">' + index + '</td><td>' + esc(text) + '</td></tr>';
      }).join('');
      return '<details class="rubric-dimension"><summary><span class="rubric-dim-name">' + esc(d.name) + '<em>' + pct(d.weight, 0) + ' of rubric</em></span><span class="rubric-dim-question">' + esc(d.question) + '</span></summary><div class="rubric-dim-body"><p><strong>Evidence required.</strong> ' + esc(d.evidence_required) + '</p><table class="anchor-table"><thead><tr><th>Score</th><th>Descriptor</th></tr></thead><tbody>' + anchors + '</tbody></table></div></details>';
    }).join('');
    return '<div class="stage-card"><div class="stage-head"><div><div class="eyebrow">' + (stage.id === 'evidence_model' ? 'Stage 01' : 'Stage 02') + '</div><h3>' + esc(stage.name) + '</h3><p class="stage-purpose">' + esc(stage.purpose) + '</p></div><span class="stage-weight">' + pct(stage.weight, 0) + '</span></div>' + dimRows + '</div>';
  }).join('');
  var protocol = r.reviewer_protocol.rules.map(function (rule) { return '<li>' + esc(rule) + '</li>'; }).join('');
  var bandRows = r.score_bands.map(function (b) {
    return '<tr><td><span class="badge" style="color:' + b.color + ';border-color:' + b.color + '55;background:' + b.color + '12">' + esc(b.label) + '</span></td><td class="mono">' + b.min + '–' + b.max + '</td><td>' + esc(b.description) + '</td></tr>';
  }).join('');
  return '<section class="page">' +
    pageHead('Reference', 'Rubric', 'Absolute multi-dimensional scoring. No pairwise comparison.', '<a class="btn btn-secondary" href="data/rubric.json" download>Download JSON</a><a class="btn btn-ghost" href="data/rubric.md" download>Download Markdown</a>') +
    '<div class="rubric-intro">' + esc(r.summary) + '</div>' +
    '<div class="section"><div class="section-head"><h2 class="section-title">Review workflow</h2><span class="section-index">Four steps</span></div><div class="rubric-flow">' + flow + '</div></div>' +
    '' +
    '' +
    '<div class="section"><div class="section-head"><h2 class="section-title">Dimensions &amp; anchors</h2><span class="section-index">Two stages · seven dimensions</span></div><div class="stage-grid rubric-stage-grid">' + stages + '</div></div>' +
    '<div class="section"><div class="section-head"><h2 class="section-title">Aggregation</h2><span class="section-index">Absolute, not comparative</span></div><div class="rubric-formula"><div class="formula-line"><span>Stage score</span><code>' + esc(r.aggregation.formula) + '</code></div><div class="formula-line"><span>Overall raw</span><code>' + esc(r.aggregation.overall) + '</code></div><div class="formula-line"><span>Display</span><code>' + esc(r.aggregation.display) + '</code></div></div></div>' +
    '<div class="section"><div class="section-head"><h2 class="section-title">Reviewer protocol</h2><span class="section-index">Blind to candidate identity</span></div><div class="rubric-protocol"><ul class="clean-list numbered">' + protocol + '</ul></div></div>' +
    '' +
    '' +
    '<div class="section"><div class="section-head"><h2 class="section-title">Score bands</h2><span class="section-index">Absolute 0–100</span></div><table class="data-table band-table"><thead><tr><th>Band</th><th>Range</th><th>Meaning</th></tr></thead><tbody>' + bandRows + '</tbody></table></div>' +
    '</section>';
}

function pageMethodology() {
  var rubric = DATA.rubric || (DATA.mock && DATA.mock.rubric);
  var format = 'report.pdf + report.tex\nEnglish only\n<= 20 pages including abstract + references\n>= 8 numbered references\nTectonic build from the shared template\nNo invented canon, statutes, data, or authorities\n';
  return '<section class="page">' + pageHead('Reference', 'Methodology', 'Seven dimensions, fixed weights, absolute 0–100 scores.', '<a class="btn btn-secondary" href="#/batch">See batch results →</a><a class="btn btn-ghost" href="#/rubric">Full rubric →</a>') +
    '<div class="method-grid"><div>' +
      '<div class="principle"><div class="principle-num">01 / REVIEW WORKFLOW</div><h3>Review is a multi-stage workflow</h3><p>The review is a multi-stage workflow. Each stage can have its own prompt, model, and weight, and returns a score in JSON.</p></div>' +
      '<div class="principle"><div class="principle-num">02 / WTFBENCH RUBRIC</div><h3>Two stages, seven dimensions</h3><p>WTFBench uses a task-specific rubric. Stage 1 (65%) covers source fidelity, framing and assumptions, formalization, and quantitative results. Stage 2 (35%) covers validation and sensitivity, causal or policy insight, and clarity of evidence. The weights are fixed and published.</p></div>' +
      '<div class="principle"><div class="principle-num">03 / ABSOLUTE SCORE</div><h3>Anchored 0–100</h3><p>The reviewer returns seven dimension scores on the public 0–4 anchors. The pipeline maps each anchor to 0/4/8/24/100 and computes a weighted sum; weights sum to 1.0.</p></div>' +
      '<div class="principle"><div class="principle-num">04 / REVIEW CONTRACT</div><h3>No repair, no hidden requirements</h3><p>The reviewer must read the report as submitted, respect the source boundary, and score the task rubric. It may not rewrite the report, add requirements that are not in the task, or infer evidence that the report does not provide. Artifact completeness is recorded as a coverage note, not used as a score cap.</p></div>' +
      '<div class="principle"><div class="principle-num">05 / AGGREGATION</div><h3>Weighted multi-dimensional score</h3><p>Each dimension is scored 0–4 against public anchors and mapped to an absolute anchor score. The final score is the weighted sum of the seven dimensions; weights sum to 1.0. C1-C5 are diagnostic flags only and never cap or subtract from the score. The site reports mean, median, 95% confidence interval, valid/total coverage, and invalid-review counts.</p></div>' +
      '<div class="principle"><div class="principle-num">06 / PUBLIC CLAIM</div><h3>Every score links to the report</h3><p>The report PDF, stage scores, dimension scores, and review JSON are linked from the result. The site is static and never computes a score in the browser.</p></div>' +
    '</div><aside><div class="panel"><div class="panel-head"><div class="panel-title">Rubric stages</div></div><div class="panel-body">' + rubric.stages.map(function (stage) {
      var ds = rubric.dimensions.filter(function (d) { return d.stage === stage.id; });
      return '<div class="rubric-mini"><div class="rubric-mini-head"><strong>' + esc(stage.name) + '</strong><span>' + pct(stage.weight, 0) + '</span></div>' + ds.map(function (d) { return '<div class="stage-dimension"><span>' + esc(d.name) + '</span><strong>' + pct(d.weight, 0) + '</strong></div>'; }).join('') + '</div>';
    }).join('') + '</div></div>' +
    '<div class="panel" style="margin-top:13px"><div class="panel-head"><div class="panel-title">Report contract</div></div><div class="panel-body"><div class="format-box">' + esc(format) + '</div></div></div>' +
    '</aside></div>' +
    '</section>';
}

function pageLimitations() {
  var cards = [
    ['Rubric-bound score', 'A 0–100 score is specific to this rubric and task package, not objective truth.'],
    ['Reviewer bias', 'The reviewer is a language model. It may reward fluency or confident prose; the raw evidence remains inspectable.'],
    ['Reviewer independence', 'One candidate shares a model family with the reviewer; this is disclosed.'],
    ['One reviewer per task', 'Each report has one Agent review; there is no inter-reviewer spread in this batch.'],
    ['Development batch', 'Four model runs on 50 tasks are a development batch, not a public leaderboard.'],
    ['Source interpretation', 'Dossiers are cited paraphrases, not verbatim anthologies; page-level source checks remain manual.'],
    ['Not human-audited', 'No human has audited all scores or references. The Agent reviewer is not a substitute for peer review.']
  ];
  return '<section class="page">' + pageHead('Reference', 'Limitations', 'What this batch can and cannot support.') +
    '<div class="section"><div class="section-head"><h2 class="section-title">Known constraints</h2><span class="section-index">' + cards.length + ' items</span></div><div class="limits-grid">' + cards.map(function (card) { return '<div class="limit-card"><h3>' + esc(card[0]) + '</h3><p>' + esc(card[1]) + '</p></div>'; }).join('') + '</div></div></section>';
}

function pageData() {
  var files = [
    ['Benchmark metadata', 'Version, models, scoring mode, limits.', 'data/site.json'],
    ['Task catalog', '50 task statements, source dossiers, hashes, and family labels.', 'data/tasks.json'],
    ['Problem bank PDF', 'The 50 approved problem statements.', 'assets/pdf/WTFBench_50_MCM_Problems.pdf'],
    ['Rubric JSON', 'Stages, anchors, weights, protocol, flags.', 'data/rubric.json'],
    ['Rubric Markdown', 'Human-readable rubric document.', 'data/rubric.md'],
    ['Full batch results', 'Scores, dimensions, bands, flags, and review metadata.', 'data/results.json'],
  ];
  return '<section class="page">' + pageHead('Reference', 'Data & downloads', 'Static JSON behind the interface.') +
    '<div class="data-list">' + files.map(function (row) { return '<div class="data-row"><div class="data-name">' + esc(row[0]) + '</div><div class="data-desc">' + esc(row[1]) + '</div><a class="data-link" href="' + attr(row[2]) + '" download>download ↓</a></div>'; }).join('') + '</div></section>';
}

function render() {
  if (!DATA.site || !DATA.tasks) return;
  var parts = routeParts(), page = parts[0] || 'overview';
  var html = '', nav = 'overview', crumbText = 'Overview';
  if (page === 'overview') { html = pageOverview(); nav = 'overview'; crumbText = 'Overview'; }
  else if (page === 'batch' || page === 'leaderboard') { html = pageBatch(); nav = 'batch'; crumbText = 'Batch results'; }
  else if (page === 'tasks') { html = pageTasks(); nav = 'tasks'; crumbText = 'Task catalog'; }
  else if (page === 'task') { html = pageTask(parts[1]); nav = 'tasks'; crumbText = 'Task / ' + (parts[1] || ''); }
  else if (page === 'evidence' || page === 'pairs' || page === 'pair') { html = pageEvidence(parts[1]); nav = 'evidence'; crumbText = 'Report evidence'; }
  else if (page === 'rubric') { html = pageRubric(); nav = 'rubric'; crumbText = 'Rubric'; }
  else if (page === 'methodology') { html = pageMethodology(); nav = 'methodology'; crumbText = 'Methodology'; }
  else if (page === 'limitations') { html = pageLimitations(); nav = 'limitations'; crumbText = 'Limitations'; }
  else if (page === 'data') { html = pageData(); nav = 'data'; crumbText = 'Data & downloads'; }
  else { html = '<section class="page">' + pageHead('404', 'View not found', 'The requested page is not part of this benchmark surface.') + emptyState('Nothing here', 'Check the navigation or return to the overview.') + '</section>'; crumbText = 'Not found'; }
  setView(html); setActiveNav(nav); crumb(crumbText); document.title = 'WTFBench · ' + crumbText;
  if (page === 'tasks') initTaskPage();
}
window.addEventListener('hashchange', render);
document.addEventListener('DOMContentLoaded', boot);
