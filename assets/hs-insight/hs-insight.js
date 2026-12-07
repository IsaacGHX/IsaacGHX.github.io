/* Interactive figures for the Hearthstone insight post.
   Loaded once; HSInsight.init(root) is idempotent (safe under PJAX re-runs). */
(function () {
  if (window.HSInsight) return;
  var NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs, parent, text) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    // the stylesheet sets a default svg text size; an explicit font-size must win over it
    if (attrs['font-size'] != null) n.style.fontSize = attrs['font-size'] + 'px';
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  function h(tag, cls, parent, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    if (parent) parent.appendChild(n);
    return n;
  }
  function makeTip(fig) {
    var tip = h('div', 'hs-tip', fig);
    return {
      show: function (evt, html) {
        tip.innerHTML = html;
        var r = fig.getBoundingClientRect();
        var x = evt.clientX - r.left + 14, y = evt.clientY - r.top + 14;
        tip.classList.add('on');
        var w = tip.offsetWidth, hh = tip.offsetHeight;
        if (x + w > r.width - 6) x = evt.clientX - r.left - w - 14;
        if (y + hh > r.height - 6) y = evt.clientY - r.top - hh - 14;
        tip.style.left = Math.max(4, x) + 'px';
        tip.style.top = Math.max(4, y) + 'px';
      },
      hide: function () { tip.classList.remove('on'); }
    };
  }
  function bindTip(node, tip, html) {
    node.addEventListener('pointerenter', function (e) { tip.show(e, html); });
    node.addEventListener('pointermove', function (e) { tip.show(e, html); });
    node.addEventListener('pointerleave', tip.hide);
    node.addEventListener('click', function (e) { tip.show(e, html); });
  }
  function shape(kind, x, y, parent) {
    if (kind === 'rl') return el('circle', { cx: x, cy: y, r: 7, 'class': 'ai' }, parent);
    if (kind === 'llm') return el('path', { d: 'M' + x + ',' + (y - 9) + ' L' + (x + 9) + ',' + y + ' L' + x + ',' + (y + 9) + ' L' + (x - 9) + ',' + y + ' Z', 'class': 'ai' }, parent);
    return el('rect', { x: x - 6.5, y: y - 6.5, width: 13, height: 13, rx: 2, 'class': 'ai' }, parent);
  }
  function arrowDefs(svg, id) {
    var defs = el('defs', {}, svg);
    var m = el('marker', { id: id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', 'class': 'arrowhead' }, m);
  }

  function isEn(node) {
    return !!(node && node.closest && node.closest('[data-hs-lang="en"]')) || /^\/en\//.test(location.pathname);
  }
  function tr(node) { var en = isEn(node); return function (zh, e) { return en ? e : zh; }; }

  /* greedy word wrap for SVG labels; CJK counts ~2x an ASCII char */
  function textW(str) { var w = 0; for (var i = 0; i < str.length; i++) w += str.charCodeAt(i) > 255 ? 14 : 8.4; return w; }
  function wrapLabel(str, maxW) {
    if (textW(str) <= maxW) return [str];
    var words = str.split(' '), lines = [], cur = '';
    words.forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (cur && textW(t) > maxW) { lines.push(cur); cur = w; } else cur = t;
    });
    if (cur) lines.push(cur);
    return lines;
  }

  var figs = {};
  var uid = 0;

  /* ------------------------------------------------------------------ */
  /* Fig 1: human ladder level vs automated methods (schematic)          */
  /* ------------------------------------------------------------------ */
  figs.timeline = function (root) {
    var T = tr(root);
    var W = 960, H = 470, x0 = 90, x1 = 930, yTop = 30, yBot = 360;
    var X = function (t) { return x0 + (t - 2014) * (x1 - x0) / 12.6; };
    var Y = function (v) { return yBot - v * (yBot - yTop) / 100; };

    var human = [[2014, 28], [2015, 33], [2016, 38], [2017, 42], [2018, 46], [2019, 49], [2020, 52], [2021, 53], [2022, 54], [2023, 55], [2024, 56], [2025, 57], [2026, 57.5]];
    var anchors = [
      { t: 2014.7, d: T('2014.09 官方段位分布', 'Sep 2014 official rank distribution'), s: T('传说约 0.5%；16–25 级约 75%', 'Legend ≈ 0.5%; ranks 16–25 ≈ 75%'), ref: '#ref-rank' },
      { t: 2019.85, d: T('2019.11 官方段位分布', 'Nov 2019 official rank distribution'), s: T('传说约 0.3%；16–25 级降到约 63%', 'Legend ≈ 0.3%; ranks 16–25 down to ≈ 63%'), ref: '#ref-rank' }
    ];
    var ai = [
      { k: 'rule', t: 2014.6, v: 24, n: T('规则脚本外挂', 'Rule-based bots'), s: T('Silverfish / HearthRanger 等：手写估值 + 浅层搜索，在正式服低分段刷金币（违反条款）；2014.11 起被大规模封禁。', 'Silverfish / HearthRanger etc.: hand-written evaluation + shallow search, farming gold at low ranks on live servers (against the ToS); mass bans from Nov 2014.'), env: T('正式服（违规）', 'live servers (ToS violation)'), ref: '#ref-ban2014' },
      { k: 'rule', t: 2016.4, v: 30, n: T('开源模拟器', 'Open-source simulators'), s: T('Hearthbreaker、Fireplace、MetaStone：研究社区第一批可复现的沙盒。', 'Hearthbreaker, Fireplace, MetaStone: the research community\'s first reproducible sandboxes.'), env: T('离线', 'offline') },
      { k: 'rule', t: 2017.5, v: 38, n: T('MCTS 研究', 'MCTS research'), s: T('Santos et al.；Zhang & Buro：学习高层 rollout 策略、对机会节点分桶。', 'Santos et al.; Zhang & Buro: learned high-level rollout policies, bucketed chance nodes.'), env: T('模拟器', 'simulator') },
      { k: 'rule', t: 2019.6, v: 45, n: T('CoG 2019 冠军', 'CoG 2019 winner'), s: T('信息集 MCTS + 稀疏采样；比赛每回合 30 秒，对手手牌与牌库用假卡替换。', 'Information-set MCTS + sparse sampling; 30 s per turn, opponent hand and deck replaced by dummy cards.'), env: 'SabberStone', ref: '#ref-locm' },
      { k: 'rl', t: 2022.6, v: 62, n: 'ByteRL @ LOCM', s: T('端到端深度 RL + 乐观平滑虚拟博弈，赢下最后一届 CoG 策略卡牌 AI 比赛（84.41%）。', 'End-to-end deep RL + optimistic smooth fictitious play; won the last CoG Strategy Card Game AI competition (84.41%).'), env: 'Legends of Code and Magic', ref: '#ref-byterl' },
      { k: 'rl', t: 2023.2, v: 80, n: T('ByteRL 炉石（预印本）', 'ByteRL Hearthstone (preprint)'), s: T('端到端 RL（含组卡），BO5 战胜一位“最高排名曾进入国服前十”的主播。单次对局，缺乏严格评测。', 'End-to-end RL (incl. deck building) won BO5 matches against a streamer whose best-ever rank was top 10 in China. A single match, no rigorous evaluation.'), env: 'Hearthstone', ref: '#ref-byterl' },
      { k: 'llm', t: 2025.4, v: 36, n: T('Orak：杀戮尖塔', 'Orak: Slay the Spire'), s: T('最强 Gemini-2.5-pro 51.9 分 ≈ 新手人类 52.9；8B 以下开源模型 0 分。', 'Best model Gemini-2.5-pro scores 51.9 ≈ novice humans at 52.9; open models under 8B score 0.'), env: T('通用游戏基准', 'general game benchmark'), ref: '#ref-orak' },
      { k: 'llm', t: 2026.3, v: 46, n: 'GPT-5-mini', s: T('直接用 LLM 打牌，胜率 81.48%；最强搜索 agent 88.89%（每个 agent 54 局）。', 'LLM playing directly: 81.48% win rate; strongest search agents 88.89% (54 games per agent).'), env: 'SabberStone', ref: '#ref-fdg' }
    ];
    var events = [
      { t: 2014.2, n: T('正式发布', 'Launch'), row: 0 }, { t: 2014.85, n: T('首轮封禁外挂', 'First bot bans'), row: 1 },
      { t: 2016.3, n: T('标准 / 狂野', 'Standard / Wild'), row: 0 }, { t: 2019.6, n: T('「姐夫」上线', 'Zephrys released'), row: 1 },
      { t: 2021.3, n: T('核心系列', 'Core set'), row: 0 }, { t: 2023.06, n: T('国服停服', 'China shutdown'), row: 0 },
      { t: 2024.3, n: T('封禁 24 万+', '240k+ banned'), row: 1 }, { t: 2024.73, n: T('国服回归', 'China returns'), row: 0 }
    ];

    root.innerHTML = '';
    var title = h('div', 'hs-fig-title', root, T('图 2　炉石十二年：人类天梯水平 vs. 自动方法<small>示意 · 悬停 / 点击查看细节</small>', 'Figure 2　Twelve years of Hearthstone: human ladder level vs. automated methods<small>schematic · hover / tap for details</small>'));
    var ctrl = h('div', 'hs-fig-ctrl', root);
    var legend = h('div', 'hs-fig-legend', root,
      '<span><i style="width:22px;height:2px;background:var(--hs-human)"></i>' + T('人类天梯平均（示意）', 'Average human ladder (schematic)') + '</span>' +
      '<span><i style="width:18px;height:10px;background:var(--hs-human);opacity:.25"></i>' + T('人类顶尖（职业）', 'Top humans (pros)') + '</span>' +
      '<span><i style="width:10px;height:10px;background:var(--hs-ai)"></i>' + T('规则 / 搜索', 'Rules / search') + '</span>' +
      '<span><i style="width:11px;height:11px;border-radius:50%;background:var(--hs-ai)"></i>' + T('深度强化学习', 'Deep RL') + '</span>' +
      '<span><i style="width:10px;height:10px;background:var(--hs-ai);transform:rotate(45deg)"></i>' + T('LLM 智能体', 'LLM agents') + '</span>');
    var scroll = h('div', 'hs-fig-scroll', root);
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': T('人类天梯水平与自动方法的示意时间线', 'Schematic timeline of human ladder level vs. automated methods') }, scroll);
    var tip = makeTip(root);

    [[15, T('新手', 'Novice')], [40, T('普通天梯', 'Ladder')], [70, T('传说', 'Legend')], [90, T('职业顶尖', 'Top pro')]].forEach(function (g) {
      el('line', { x1: x0, x2: x1, y1: Y(g[0]), y2: Y(g[0]), 'class': 'grid' }, svg);
      el('text', { x: x0 - 8, y: Y(g[0]) + 4, 'text-anchor': 'end', 'class': 'muted' }, svg, g[1]);
    });
    el('rect', { x: x0, y: Y(94), width: x1 - x0, height: Y(86) - Y(94), 'class': 'pro-band' }, svg);
    el('text', { x: x1, y: Y(94) - 6, 'text-anchor': 'end', 'class': 'muted' }, svg, T('人类顶尖（职业选手）', 'Top humans (professional players)'));

    var gH = el('g', { 'data-k': 'human' }, svg);
    var up = human.map(function (p) { return X(p[0]) + ',' + Y(p[1] + 6); });
    var dn = human.slice().reverse().map(function (p) { return X(p[0]) + ',' + Y(p[1] - 6); });
    el('polygon', { points: up.concat(dn).join(' '), 'class': 'human-band' }, gH);
    el('polyline', { points: human.map(function (p) { return X(p[0]) + ',' + Y(p[1]); }).join(' '), 'class': 'human', 'stroke-linejoin': 'round' }, gH);
    anchors.forEach(function (a) {
      var v = 0; for (var i = 0; i < human.length - 1; i++) if (a.t >= human[i][0] && a.t <= human[i + 1][0]) v = human[i][1] + (human[i + 1][1] - human[i][1]) * (a.t - human[i][0]);
      var g = el('g', {}, gH);
      el('circle', { cx: X(a.t), cy: Y(v), r: 5, fill: 'var(--hs-human)', stroke: 'var(--hs-ai-ink)', 'stroke-width': 1.5 }, g);
      el('circle', { cx: X(a.t), cy: Y(v), r: 14, 'class': 'hit' }, g);
      bindTip(g, tip, '<b>' + a.d + '</b><br>' + a.s + '<br><span class="k">' + T('人类曲线据此定性绘制；段位制度后来也改过。', 'The human curve is drawn qualitatively from these; the rank system itself later changed.') + '</span>');
    });

    ai.forEach(function (m) {
      var g = el('g', { 'data-k': m.k }, svg);
      shape(m.k, X(m.t), Y(m.v), g);
      var edge = X(m.t) > x1 - 90 ? 'end' : (X(m.t) < x0 + 60 ? 'start' : 'middle');
      el('text', { x: X(m.t) + (edge === 'end' ? 10 : edge === 'start' ? -10 : 0), y: Y(m.v) + 26, 'text-anchor': edge }, g, m.n);
      el('circle', { cx: X(m.t), cy: Y(m.v), r: 16, 'class': 'hit' }, g);
      bindTip(g, tip, '<b>' + m.n + '</b>　<span class="k">' + Math.floor(m.t) + ' · ' + m.env + '</span><br>' + m.s);
      if (m.ref) g.addEventListener('dblclick', function () { location.hash = m.ref; });
    });

    el('line', { x1: x0, x2: x1, y1: yBot, y2: yBot, 'class': 'axis' }, svg);
    for (var t = 2014; t <= 2026; t += 2) el('text', { x: X(t), y: yBot + 18, 'text-anchor': 'middle', 'class': 'muted' }, svg, t);
    var gE = el('g', { 'data-k': 'event' }, svg);
    el('text', { x: 10, y: yBot + 52, 'class': 'muted' }, gE, T('游戏事件', 'Game events'));
    events.forEach(function (e) {
      var yy = yBot + 50 + e.row * 22;
      el('line', { x1: X(e.t), x2: X(e.t), y1: yBot, y2: yy - 12, 'class': 'ev' }, gE);
      el('text', { x: X(e.t), y: yy, 'text-anchor': 'middle' }, gE, e.n);
    });

    var kinds = [['all', T('全部', 'All')], ['rule', T('规则 / 搜索', 'Rules / search')], ['rl', T('强化学习', 'RL')], ['llm', 'LLM'], ['event', T('游戏事件', 'Game events')]];
    kinds.forEach(function (k, i) {
      var b = h('button', '', ctrl, k[1]);
      b.type = 'button';
      b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      b.addEventListener('click', function () {
        [].forEach.call(ctrl.children, function (c) { c.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        [].forEach.call(svg.querySelectorAll('g[data-k]'), function (g) {
          var on = k[0] === 'all' || g.getAttribute('data-k') === k[0] || g.getAttribute('data-k') === 'human';
          g.classList.toggle('dim', !on);
        });
      });
    });
    h('div', 'hs-fig-note', root, T('示意图：人类曲线仅依据 2014.09 / 2019.11 两次官方段位分布定性绘制，不是实测分数。自动方法分别在不同环境测得（外挂对低分段真人、模拟器内对 AI、对单个主播 BO5），只能看趋势，不可横向比较。', 'Schematic: the human curve is drawn qualitatively from only two official rank snapshots (Sep 2014 / Nov 2019) and is not a measured score. Automated methods were measured in different settings (bots vs. low-rank humans, AI vs. AI in simulators, one BO5 vs. a single streamer), so only the trend is meaningful; points are not directly comparable.'));
  };

  /* ------------------------------------------------------------------ */
  /* Fig 2: card pool hill-climbing (Wild cumulative vs Standard pool)   */
  /* data: [{d:'YYYY-MM-DD', n:'set name', c: collectible count, std: standard pool after this date}] */
  /* ------------------------------------------------------------------ */
  figs.pool = function (root) {
    var T = tr(root), EN = isEn(root);
    var data = (window.HSInsightData && window.HSInsightData.pool) || [];
    var rot = (window.HSInsightData && window.HSInsightData.rotations) || [];
    if (!data.length) return;
    var W = 960, H = 420, x0 = 70, x1 = 930, yTop = 30, yBot = 340;
    var t0 = 2014, t1 = 2027.2;
    var yr = function (d) { var p = d.split('-'); return +p[0] + (+p[1] - 1) / 12 + (+p[2] - 1) / 365; };
    var X = function (t) { return x0 + (t - t0) * (x1 - x0) / (t1 - t0); };
    var cum = 0, pts = [];
    data.forEach(function (s) { cum += s.c; pts.push({ t: yr(s.d), wild: cum, std: s.std, s: s }); });
    var maxV = Math.ceil(cum / 1000) * 1000;
    var Y = function (v) { return yBot - v * (yBot - yTop) / maxV; };

    root.innerHTML = '';
    h('div', 'hs-fig-title', root, T('图 1　卡池的「爬山」：可收集卡牌总数 vs. 标准卡池<small>悬停查看每个扩展包</small>', 'Figure 1　Hill-climbing card pool: total collectible cards vs. the Standard pool<small>hover for each set</small>'));
    h('div', 'hs-fig-legend', root,
      '<span><i style="width:22px;height:2px;background:var(--hs-human)"></i>' + T('累计可收集卡牌（≈ 狂野卡池）', 'Cumulative collectible cards (≈ Wild pool)') + '</span>' +
      '<span><i style="width:22px;height:2px;background:var(--hs-std)"></i>' + T('标准卡池（每年轮换时「下山」）', 'Standard pool (drops at each yearly rotation)') + '</span>');
    var scroll = h('div', 'hs-fig-scroll', root);
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': T('炉石卡池规模随时间变化', 'Hearthstone card pool size over time') }, scroll);
    var tip = makeTip(root);

    for (var v = 0; v <= maxV; v += 1000) {
      el('line', { x1: x0, x2: x1, y1: Y(v), y2: Y(v), 'class': 'grid' }, svg);
      el('text', { x: x0 - 8, y: Y(v) + 4, 'text-anchor': 'end', 'class': 'muted' }, svg, v);
    }
    rot.forEach(function (r) {
      el('line', { x1: X(yr(r.d)), x2: X(yr(r.d)), y1: yTop, y2: yBot, 'class': 'ev' }, svg);
      el('text', { x: X(yr(r.d)) + 3, y: yBot - 6, 'class': 'muted', 'font-size': 11 }, svg, EN && r.en ? r.en : r.n);
    });
    var step = function (key) {
      var d = '', prev = null;
      pts.forEach(function (p) {
        if (p[key] == null) return;
        if (prev == null) d += 'M' + X(p.t) + ',' + Y(p[key]);
        else d += ' H' + X(p.t) + ' V' + Y(p[key]);
        prev = p;
      });
      d += ' H' + X(Math.min(t1, 2026.95));
      return d;
    };
    var wildD = step('wild');
    el('path', { d: wildD + ' V' + yBot + ' H' + X(pts[0].t) + ' Z', 'class': 'wild-area' }, svg);
    el('path', { d: wildD, 'class': 'wild' }, svg);
    if (pts.some(function (p) { return p.std != null; })) el('path', { d: step('std'), 'class': 'std' }, svg);

    el('line', { x1: x0, x2: x1, y1: yBot, y2: yBot, 'class': 'axis' }, svg);
    for (var t = 2014; t <= 2026; t += 2) el('text', { x: X(t), y: yBot + 18, 'text-anchor': 'middle', 'class': 'muted' }, svg, t);
    el('text', { x: x0, y: yBot + 44, 'class': 'muted' }, svg, T('每个台阶 = 一个扩展包 / 冒险 / 迷你系列；橙线在标准轮换时回落。', 'Each step = one expansion / adventure / mini-set; the orange line drops at every Standard rotation.'));

    var cursor = el('line', { x1: 0, x2: 0, y1: yTop, y2: yBot, 'class': 'cursor' }, svg);
    var hit = el('rect', { x: x0, y: yTop, width: x1 - x0, height: yBot - yTop, 'class': 'hit' }, svg);
    var pick = function (evt) {
      var r = svg.getBoundingClientRect();
      var t = t0 + ((evt.clientX - r.left) * W / r.width - x0) * (t1 - t0) / (x1 - x0);
      var best = pts[0];
      pts.forEach(function (p) { if (p.t <= t) best = p; });
      return best;
    };
    var show = function (evt) {
      var p = pick(evt);
      cursor.setAttribute('x1', X(p.t)); cursor.setAttribute('x2', X(p.t)); cursor.style.opacity = 1;
      var ty = p.s.type || '';
      if (EN) ty = /^扩展包/.test(ty) ? 'Expansion' : /^冒险/.test(ty) ? 'Adventure' : /^迷你/.test(ty) ? 'Mini-set' : /^职业/.test(ty) ? 'Class set' : /^核心/.test(ty) ? 'Core (Basic 133 + Classic 245)' : /^狂野/.test(ty) ? 'Wild only (plus 113 reprints)' : ty;
      tip.show(evt, '<b>' + p.s.n + '</b>' + (!EN && p.s.zh ? '　' + p.s.zh : '') + '<br><span class="k">' + p.s.d + ' · ' + ty + '</span><br>' + T('本系列可收集卡牌：', 'Collectible cards in this set: ') + '<b>' + p.s.c + '</b><br>' + T('累计：', 'Cumulative: ') + p.wild + (p.std != null ? '<br>' + T('标准卡池：', 'Standard pool: ') + p.std : ''));
    };
    hit.addEventListener('pointermove', show);
    hit.addEventListener('pointerenter', show);
    hit.addEventListener('click', show);
    hit.addEventListener('pointerleave', function () { tip.hide(); cursor.style.opacity = 0; });
    var note = EN ? window.HSInsightData.poolNoteEn : window.HSInsightData.poolNote;
    if (note) h('div', 'hs-fig-note', root, note);
  };


  /* ------------------------------------------------------------------ */
  /* Fig 3: archetype rock-paper-scissors (classic) vs current meta case */
  /* ------------------------------------------------------------------ */
  function graphPanel(parent, tip, cfg, markerId) {
    markerId = markerId + '-' + (++uid) + '-';
    var box = h('div', 'hs-fig-panel', parent);
    h('div', 'hs-fig-sub', box, cfg.title);
    var svg = el('svg', { viewBox: '0 0 ' + cfg.w + ' ' + cfg.h, role: 'img', 'aria-label': cfg.title }, box);
    var defs = el('defs', {}, svg);
    [['n', 'arrowhead'], ['s', 'arrowhead-strong']].forEach(function (m) {
      var mk = el('marker', { id: markerId + m[0], viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
      el('path', { d: 'M0,0 L10,5 L0,10 z', 'class': m[1] }, mk);
    });
    var nodes = {};
    cfg.nodes.forEach(function (n) { var w = 0; for (var i = 0; i < n.label.length; i++) w += n.label.charCodeAt(i) > 255 ? 17 : 9.5; n.hw = 12 + w / 2; n.hh = 19; nodes[n.id] = n; });
    var cut = function (a, b) {
      var dx = b.x - a.x, dy = b.y - a.y;
      var t = Math.min(a.hw / Math.abs(dx || 1e-6), a.hh / Math.abs(dy || 1e-6));
      return { x: a.x + dx * t, y: a.y + dy * t };
    };
    var gE = el('g', {}, svg), gN = el('g', {}, svg);
    var edgeEls = [];
    cfg.edges.forEach(function (e) {
      var a = nodes[e.from], b = nodes[e.to];
      var p0 = cut(a, b), p1 = cut(b, a);
      var mx = (p0.x + p1.x) / 2, my = (p0.y + p1.y) / 2;
      var nx = -(p1.y - p0.y), ny = p1.x - p0.x, L = Math.sqrt(nx * nx + ny * ny) || 1;
      var bend = e.bend || 0, cx = mx + nx / L * bend, cy = my + ny / L * bend;
      var d = 'M' + p0.x + ',' + p0.y + ' Q' + cx + ',' + cy + ' ' + p1.x + ',' + p1.y;
      var g = el('g', { 'class': 'edge' + (e.strong ? ' strong' : '') }, gE);
      el('path', { d: d, 'class': 'flow', 'marker-end': 'url(#' + markerId + (e.strong ? 's' : 'n') + ')' }, g);
      if (e.label) {
        // put the label beside the arrow, on its upper side, wrapped to short lines
        var ux = (p1.y - p0.y), uy = -(p1.x - p0.x), UL = Math.sqrt(ux * ux + uy * uy) || 1;
        if (uy > 0) { ux = -ux; uy = -uy; }
        var lx = (mx + cx) / 2 + ux / UL * 30, ly = (my + cy) / 2 + uy / UL * 30;
        var lines = wrapLabel(e.label, 80);
        lines.forEach(function (ln, k) {
          el('text', { x: lx, y: ly + (k - (lines.length - 1) / 2) * 15 + 4, 'text-anchor': 'middle', 'class': 'elabel' }, g, ln);
        });
      }
      var hit = el('path', { d: d, 'class': 'edge-hit' }, g);
      bindTip(hit, tip, '<b>' + a.label + ' → ' + b.label + '</b><br>' + e.tip);
      edgeEls.push({ g: g, from: e.from, to: e.to });
    });
    cfg.nodes.forEach(function (n) {
      var g = el('g', { 'class': 'node' }, gN);
      el('rect', { x: n.x - n.hw, y: n.y - n.hh, width: n.hw * 2, height: n.hh * 2, rx: 2 }, g);
      el('text', { x: n.x, y: n.y + 5, 'text-anchor': 'middle', 'font-weight': 700 }, g, n.label);
      bindTip(g, tip, '<b>' + n.label + '</b><br>' + n.tip);
      g.addEventListener('pointerenter', function () {
        edgeEls.forEach(function (e) { e.g.classList.toggle('dim', e.from !== n.id && e.to !== n.id); });
        g.classList.add('on');
      });
      g.addEventListener('pointerleave', function () {
        edgeEls.forEach(function (e) { e.g.classList.remove('dim'); });
        g.classList.remove('on');
      });
    });
    if (cfg.note) h('div', 'hs-fig-note', box, cfg.note);
  }

  figs.meta = function (root) {
    var T = tr(root);
    root.innerHTML = '';
    h('div', 'hs-fig-title', root, T('图 3　克制关系：经典卡组体系 vs. 当前环境实例<small>A → B 表示 A 克制 B · 悬停节点 / 箭头</small>', 'Figure 3　Matchups: classic archetypes vs. the current meta<small>A → B means A beats B · hover nodes / arrows</small>'));
    var pair = h('div', 'hs-fig-pair', root);
    var tip = makeTip(root);
    graphPanel(pair, tip, {
      title: T('左：经典体系（经验规律）', 'Left: classic archetypes (rule of thumb)'), w: 460, h: 330,
      nodes: [
        { id: 'aggro', label: T('快攻 Aggro', 'Aggro'), x: 230, y: 50, tip: T('低费随从铺场、直伤打脸，力求在对手稳住之前结束比赛。典型：海盗战、动物园术、快攻猎。', 'Cheap minions and direct damage to the face, aiming to end the game before the opponent stabilizes. E.g. Pirate Warrior, Zoo Warlock, Face Hunter.') },
        { id: 'combo', label: T('组合技 Combo', 'Combo'), x: 230, y: 175, tip: T('凑齐特定组件后一回合内斩杀（OTK）或锁定胜局，前期以过牌、生存为主。典型：奇迹贼。', 'Assembles specific pieces to kill in one turn (OTK) or lock the game; draws and survives early. E.g. Miracle Rogue.') },
        { id: 'mid', label: T('中速 / 节奏', 'Midrange / Tempo'), x: 90, y: 285, tip: T('每个回合都打出高效的「节奏」动作，用更好的身材和交换压过对手。快攻和控制之间的那一档。', 'Makes an efficient tempo play every turn and wins through bigger bodies and better trades. Sits between aggro and control.') },
        { id: 'ctrl', label: T('控制 Control', 'Control'), x: 370, y: 285, tip: T('大量解场与回复，拖入后期，用卡牌质量和资源取胜。典型：防战、宇宙卡组。', 'Heavy removal and healing, drags the game late and wins on card quality and resources. E.g. Control Warrior, "Galaxy" decks.') }
      ],
      edges: [
        { from: 'aggro', to: 'ctrl', bend: -40, tip: T('控制前期解场跟不上，血线来不及稳住。', 'Control cannot keep up with early removal and fails to stabilize its health.') },
        { from: 'ctrl', to: 'mid', bend: -30, tip: T('中速的每个威胁都能被逐一解掉，后期资源和质量是控制的优势。', 'Each midrange threat gets answered one by one; late-game resources and quality favour control.') },
        { from: 'mid', to: 'aggro', bend: -40, tip: T('中速身材更大、交换更好，快攻的随从换不过来，后续乏力。', 'Midrange has bigger bodies and better trades; aggro minions cannot trade up and run out of steam.') },
        { from: 'combo', to: 'ctrl', bend: 0, tip: T('控制对对手的手牌和血量施压不足，给了组合技从容凑齐组件的时间。', 'Control puts too little pressure on the combo player\'s hand and health, giving it time to assemble its pieces.') },
        { from: 'aggro', to: 'combo', bend: 0, tip: T('组合技前期没有场面，往往凑不齐组件就已经被打死。', 'Combo has no early board and often dies before assembling its pieces.') }
      ],
      note: T('经典的「快攻 > 控制 > 中速 > 快攻」三角，加上「组合技 > 控制、快攻 > 组合技」。这是经验规律，具体对局永远取决于卡组细节。', 'The classic triangle "aggro > control > midrange > aggro", plus "combo > control, aggro > combo". A rule of thumb; real matchups always depend on the decklists.')
    }, 'hsm-a');
    graphPanel(pair, tip, {
      title: T('右：2026 年 11 月底的实例（vS #363）', 'Right: late November 2026 (vS #363)'), w: 460, h: 330,
      nodes: [
        { id: 'qp', label: T('任务牧', 'Quest Priest'), x: 230, y: 42, tip: T('Zee 萨满最强的克制者，也压制厨师德。', 'The strongest counter to Zee Shaman; also beats Chef Druid.') },
        { id: 'mug', label: T('Mug 萨满', 'Mug Shaman'), x: 78, y: 135, tip: T('顶尖传说分段使用率和胜率都最高；但其优势对局大多也只有 55% 或更低。', 'Highest play rate and win rate at top Legend, yet most of its favoured matchups are still 55% or lower.') },
        { id: 'zee', label: T('Zee 萨满', 'Zee Shaman'), x: 382, y: 135, tip: T('传说以下更受欢迎、表现也更好：卡组强度取决于使用它的人群。', 'More popular and better performing below Legend: deck strength depends on who plays it.') },
        { id: 'chef', label: T('厨师德', 'Chef Druid'), x: 230, y: 195, tip: T('克制法师、术士、恶魔猎手，但打不过 Mug 萨满和任务牧。', 'Beats Mage, Warlock and Demon Hunter, but struggles against Mug Shaman and Quest Priest.') },
        { id: 'rogue', label: T('盗贼', 'Rogue'), x: 410, y: 245, tip: T('被萨满克制，萨满的存在限制了盗贼的流行度。', 'Countered by Shaman, which keeps Rogue\'s popularity in check.') },
        { id: 'mage', label: T('法师', 'Mage'), x: 85, y: 295, tip: T('被厨师德克制。', 'Countered by Chef Druid.') },
        { id: 'lock', label: T('术士', 'Warlock'), x: 200, y: 295, tip: T('被厨师德克制。', 'Countered by Chef Druid.') },
        { id: 'dh', label: T('恶魔猎手', 'Demon Hunter'), x: 320, y: 295, tip: T('被厨师德克制。', 'Countered by Chef Druid.') }
      ],
      edges: [
        { from: 'qp', to: 'zee', strong: true, label: T('最强克制', 'hardest counter'), bend: 0, tip: T('数据周报指出任务牧是 Zee 萨满最强的克制。', 'The report names Quest Priest as the strongest counter to Zee Shaman.') },
        { from: 'qp', to: 'chef', bend: 0, tip: T('厨师德难打任务牧。', 'Chef Druid struggles against Quest Priest.') },
        { from: 'mug', to: 'chef', bend: 0, tip: T('厨师德难打 Mug 萨满。', 'Chef Druid struggles against Mug Shaman.') },
        { from: 'zee', to: 'rogue', bend: 0, tip: T('萨满（Mug / Zee 两套）都克制盗贼，限制了盗贼的流行度。', 'Shaman (both Mug and Zee) beats Rogue, keeping Rogue\'s popularity in check.') },
        { from: 'chef', to: 'mage', bend: 0, tip: T('厨师德克制法师。', 'Chef Druid beats Mage.') },
        { from: 'chef', to: 'lock', bend: 0, tip: T('厨师德克制术士。', 'Chef Druid beats Warlock.') },
        { from: 'chef', to: 'dh', bend: 0, tip: T('厨师德克制恶魔猎手。', 'Chef Druid beats Demon Hunter.') }
      ],
      note: T('数据：Vicious Syndicate Data Reaper #363（2026-11-26，约 186 万局，数据来自 Firestone 追踪器）。', 'Data: Vicious Syndicate Data Reaper #363 (2026-11-26, ≈1.86M games, collected via the Firestone tracker).')
    }, 'hsm-b');
  };
  /* ------------------------------------------------------------------ */
  /* Fig 3: RSI loop — proactive learning before play, adaptive after    */
  /* ------------------------------------------------------------------ */
  figs.rsi = function (root) {
    var W = 960, H = 300;
    var T = tr(root);
    var nodes = [
      { n: T('吸收新知识', 'Absorb new knowledge'), s: T('读取补丁说明、新卡文本、平衡调整；把新卡映射到已有概念上（「这是一张 3 费场面解」）。', 'Read patch notes, new card text and balance changes; map new cards onto existing concepts ("this is a 3-mana board clear").') },
      { n: T('改进策略', 'Improve policy'), s: T('更新概念层与策略先验；用旧对局回放做正则，避免遗忘旧模式（狂野）。', 'Update the concept layer and policy prior; regularize with old replays to avoid forgetting older formats (Wild).') },
      { n: T('修改模拟器', 'Update simulator'), s: T('为新机制写 / 修实现代码并做差分测试；没见过或写错的词条可能直接让模拟器崩溃，这一步必须带回归测试。', 'Write or fix implementations of new mechanics and diff-test them; an unseen or mis-implemented keyword can crash the simulator, so this step needs regression tests.') },
      { n: T('修改训练策略', 'Update training'), s: T('调整自博弈对手池、课程、奖励权重（胜率、时长、能耗），决定这次要花多少算力。', 'Adjust the self-play opponent pool, curriculum and reward weights (win rate, game length, energy), and decide how much compute to spend.') },
      { n: T('构建套牌', 'Build a deck for the meta'), s: T('根据当前环境的卡组分布与克制关系（图 3），组一套适合当前环境的套牌：上线前「理论组卡」，上线后用环境数据修正。同一套卡在不同分段强弱不同，还要考虑智能体自己的水平。', 'Assemble a deck suited to the current meta from its deck distribution and matchups (Figure 3): theorycraft before launch, then correct it with meta data. The same deck is stronger or weaker at different ranks, so the agent\'s own skill matters too.') },
      { n: T('实战测试', 'Real-world test'), s: T('在真实环境中评测：胜率、每回合思考时间、每焦耳胜场。', 'Evaluate in the real environment: win rate, thinking time per turn, wins per joule.') },
      { n: T('反馈修改', 'Feedback & fix'), s: T('对照真实结算修补模拟器（触发顺序、新词条的边界情况、动画与时限），缩小 sim-to-real gap；同时随环境变化调整套牌，用实战暴露的失败（漏斩杀、误判克制关系）在线小步微调，并把失败案例写回下一轮的知识与测试集。', 'Patch the simulator against real outcomes (trigger order, edge cases of new keywords, animations and timers) to shrink the sim-to-real gap; meanwhile adjust the deck as the meta shifts and fine-tune in small online steps on failures exposed in play (missed lethal, misjudged matchups) and write them back into the next round\'s knowledge and test set.') }
    ];
    var bw = 116, bh = 68, gap = (W - 40 - nodes.length * bw) / (nodes.length - 1), y = 118;
    var nx = function (i) { return 20 + i * (bw + gap); };

    root.innerHTML = '';
    h('div', 'hs-fig-title', root, T('图 5　递归自我改进（RSI）循环：实战前主动学习，实战后自适应微调<small>悬停查看每一步</small>', 'Figure 5　The recursive self-improvement (RSI) loop: proactive learning before play, adaptive finetuning after<small>hover each step</small>'));
    var scroll = h('div', 'hs-fig-scroll', root);
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': T('智能体递归自我改进循环', 'Agent recursive self-improvement loop') }, scroll);
    var arrId = 'hs-arr-' + (++uid);
    arrowDefs(svg, arrId);
    var tip = makeTip(root);

    var split = nx(5) - gap / 2;
    el('rect', { x: 8, y: 40, width: split - 8, height: 170, 'class': 'phase-pro' }, svg);
    el('rect', { x: split, y: 40, width: W - 8 - split, height: 170, 'class': 'phase-ada' }, svg);
    el('text', { x: 20, y: 58 }, svg, T('Proactive learning · 实战前主动学习', 'Proactive learning · before release'));
    el('text', { x: 20, y: 76, 'class': 'muted', 'font-size': 11 }, svg, T('新扩展包公布 → 正式上线之间的窗口期', 'Window between expansion reveal and release'));
    var adaW = W - 8 - split - 20;
    var adaTitle = wrapLabel(T('Adaptive finetuning · 实战后自适应', 'Adaptive finetuning · after release'), adaW);
    adaTitle.forEach(function (ln, k) { el('text', { x: split + 12, y: 58 + k * 16 }, svg, ln); });
    var subY = 58 + adaTitle.length * 16 + 2;
    T('修模拟器 + 按对局反馈持续微调', 'Fix the simulator +\nkeep finetuning on game feedback').split('\n').forEach(function (ln, k) {
      el('text', { x: split + 12, y: subY + k * 13, 'class': 'muted', 'font-size': 11 }, svg, ln);
    });
    el('line', { x1: split, x2: split, y1: 34, y2: 216, 'class': 'axis', 'stroke-dasharray': '4 3' }, svg);

    nodes.forEach(function (nd, i) {
      var g = el('g', { 'class': 'node' }, svg);
      el('rect', { x: nx(i), y: y, width: bw, height: bh, rx: 2 }, g);
      var lines = wrapLabel(nd.n, bw - 14);
      lines.forEach(function (ln, k) {
        el('text', { x: nx(i) + bw / 2, y: y + (lines.length > 1 ? 22 + k * 17 : 27), 'text-anchor': 'middle', 'font-weight': 700 }, g, ln);
      });
      el('text', { x: nx(i) + bw / 2, y: y + (lines.length > 1 ? 58 : 47), 'text-anchor': 'middle', 'class': 'muted', 'font-size': 11 }, g, 'Step ' + (i + 1));
      bindTip(g, tip, '<b>' + nd.n + '</b><br>' + nd.s);
      if (i < nodes.length - 1) el('line', { x1: nx(i) + bw + 2, x2: nx(i + 1) - 4, y1: y + bh / 2, y2: y + bh / 2, 'class': 'flow', 'marker-end': 'url(#' + arrId + ')' }, svg);
    });
    var lx = nx(nodes.length - 1) + bw / 2, fx = nx(0) + bw / 2, by = 250;
    el('path', { d: 'M' + lx + ',' + (y + bh + 2) + ' V' + by + ' H' + fx + ' V' + (y + bh + 6), 'class': 'flow', 'marker-end': 'url(#' + arrId + ')' }, svg);
    el('text', { x: W / 2, y: by + 20, 'text-anchor': 'middle', 'class': 'muted' }, svg, T('失败案例与新知识写回下一轮 → 下一个扩展包', 'Failures and new knowledge feed the next round → next expansion'));
  };

  window.HSInsight = {
    figs: figs,
    setLang: function (lang, opts) {
      var blocks = document.querySelectorAll('.hs-lang-block');
      if (!blocks.length) return;
      var has = [].some.call(blocks, function (b) { return b.getAttribute('data-lang-block') === lang; });
      if (!has) return;
      [].forEach.call(blocks, function (b) {
        var on = b.getAttribute('data-lang-block') === lang;
        b.classList.toggle('hs-lang-off', !on);
        if (on) { b.removeAttribute('aria-hidden'); b.removeAttribute('inert'); }
        else { b.setAttribute('aria-hidden', 'true'); b.setAttribute('inert', ''); }
      });
      [].forEach.call(document.querySelectorAll('.hs-lang [data-set-lang]'), function (btn) {
        btn.setAttribute('aria-pressed', btn.getAttribute('data-set-lang') === lang ? 'true' : 'false');
      });
      // table of contents: show only the active language and renumber it
      var counters = [];
      [].forEach.call(document.querySelectorAll('.toc-item'), function (li) {
        var a = li.querySelector(':scope > a.toc-link');
        if (!a) return;
        var id = decodeURIComponent((a.getAttribute('href') || '').replace(/^#/, ''));
        var target = id && document.getElementById(id);
        var blk = target && target.closest('.hs-lang-block');
        var show = !blk || blk.getAttribute('data-lang-block') === lang;
        li.style.display = show ? '' : 'none';
        if (!show) return;
        var m = /toc-level-(\d)/.exec(li.className), lv = m ? +m[1] : 1;
        counters.length = lv;
        counters[lv - 1] = (counters[lv - 1] || 0) + 1;
        for (var i = 0; i < lv - 1; i++) if (!counters[i]) counters[i] = 1;
        var num = a.querySelector('.toc-number');
        if (num) num.textContent = counters.join('.') + '.';
      });
      try { sessionStorage.setItem('hs-lang', lang); } catch (e) {}
      if (opts && opts.scroll) {
        var top = document.querySelector('.hs-lang');
        if (top) top.scrollIntoView({ block: 'start' });
      }
    },
    init: function (scope) {
      scope = scope || document;
      var self = this;
      var bar = scope.querySelector('.hs-lang');
      if (bar && !bar.dataset.bound) {
        bar.dataset.bound = '1';
        [].forEach.call(bar.querySelectorAll('[data-set-lang]'), function (btn) {
          btn.addEventListener('click', function () {
            (self._hashTimers || []).forEach(clearTimeout);
            self.setLang(btn.getAttribute('data-set-lang'), { scroll: true });
          });
        });
        var initial = null;
        try {
          var hid = decodeURIComponent(location.hash.replace(/^#/, ''));
          var tgt = hid && document.getElementById(hid);
          var blk = tgt && tgt.closest('.hs-lang-block');
          if (blk) initial = blk.getAttribute('data-lang-block');
        } catch (e) {}
        if (!initial) { try { initial = sessionStorage.getItem('hs-lang'); } catch (e) {} }
        var first = scope.querySelector('.hs-lang-block');
        self.setLang(initial || (first && first.getAttribute('data-lang-block')) || 'en');
        if (initial && location.hash) {
          var t2 = document.getElementById(decodeURIComponent(location.hash.slice(1)));
          if (t2) self._hashTimers = [80, 600, 1500].map(function (ms) { return setTimeout(function () { t2.scrollIntoView({ block: 'start' }); }, ms); });
        }
      }
      var cards = (window.HSInsightData && window.HSInsightData.cards) || {};
      [].forEach.call(scope.querySelectorAll('.hs-card[data-hs-card]'), function (c) {
        if (c.querySelector('.hs-pop')) return;
        var id = c.getAttribute('data-hs-card'), d = cards[id] || {}, EN = isEn(c);
        var pop = h('span', 'hs-pop', c);
        var img = document.createElement('img');
        img.loading = 'lazy';
        img.alt = c.textContent;
        img.src = 'https://hearthstone.wiki.gg/images/thumb/' + id + '_Premium1.png/300px-' + id + '_Premium1.png';
        pop.appendChild(img);
        var meta = EN ? d.metaEn : d.meta, text = EN ? d.textEn : d.text;
        var info = h('span', '', pop, '<span class="gold">' + (EN ? 'Golden' : '金色版本') + '</span><br>' + (meta || '') + (text ? '<br>' + text : ''));
        img.addEventListener('error', function () {
          if (img.dataset.fb) return;
          img.dataset.fb = '1';
          img.src = 'https://art.hearthstonejson.com/v1/render/latest/' + (EN ? 'enUS' : 'zhCN') + '/256x/' + id + '.png';
          var g = info.querySelector('.gold');
          if (g) { var br = g.nextSibling; g.remove(); if (br && br.nodeName === 'BR') br.remove(); }
        });
      });
      [].forEach.call(scope.querySelectorAll('.hs-epigraph'), function (ep) {
        if (ep.dataset.bound === '1') return;
        ep.dataset.bound = '1';
        var btn = ep.querySelector('[data-hs-expand]'), mid = ep.querySelector('.hs-ep-mid'), fold = ep.querySelector('.hs-ep-fold');
        if (!btn || !mid) return;
        var open = function () {
          btn.hidden = true; mid.hidden = false; if (fold) fold.hidden = false;
          if (typeof window.typeOut === 'function') window.typeOut(mid);
        };
        var close = function () { mid.hidden = true; btn.hidden = false; if (fold) fold.hidden = true; };
        var key = function (fn) { return function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } }; };
        btn.addEventListener('click', open); btn.addEventListener('keydown', key(open));
        if (fold) { fold.addEventListener('click', close); fold.addEventListener('keydown', key(close)); }
      });
      [].forEach.call(scope.querySelectorAll('[data-hs-fig]'), function (n) {
        if (n.dataset.bound === '1') return;
        var f = figs[n.getAttribute('data-hs-fig')];
        if (!f) return;
        n.dataset.bound = '1';
        try { f(n); } catch (e) { n.dataset.bound = ''; if (window.console) console.error(e); }
      });
    }
  };
})();
