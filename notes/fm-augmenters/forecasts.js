/* ============================================================
   Series plots of the note, drawn as SVG from examples.json: a
   real window, the changed copy of its past, the label that each
   foundation model gives to that copy, and the windows that the
   standard augmentations transform. A .fc element is a full plot
   with its controls, a .mini a thumbnail, #gallery the grid of
   every channel that drives the #explorer plot. Settings are read
   from data-fc (JSON).
   ============================================================ */
(function () {
    'use strict';

    var NS = 'http://www.w3.org/2000/svg';
    var C = {
        chronos: '#862e9c', timesfm: '#6aa5ec', sundial: '#e6a700', moirai: '#7c4a03', slate: '#616f86', green: '#2b8a3e',
        ink: '#1f2222', past: '#9a9fa2', muted: '#6a6f72', rule: '#ececea', zero: '#c4c8c6', surface: '#ffffff'
    };
    var NAMES = { 'chronos-2': 'Chronos-2', 'timesfm-2.5': 'TimesFM 2.5', sundial: 'Sundial', 'moirai-1.1': 'Moirai 1.1',
                  fraug: 'FrAug', domshuffle: 'Dominant Shuffle', timewarp: 'time warping', jitter: 'jittering', ros: 'ROS',
                  naive: 'last day repeated' };
    var COLOR = { 'chronos-2': C.chronos, 'timesfm-2.5': C.timesfm, sundial: C.sundial, 'moirai-1.1': C.moirai,
                  copies: C.green };
    var FMS = ['chronos-2', 'timesfm-2.5', 'sundial', 'moirai-1.1'];
    var GROUPS = [
        ['Demand', ['neso-65-ND', 'neso-490-ND', 'neso-65-TSD', 'neso-490-TSD', 'neso-65-EW', 'neso-490-EW']],
        ['Wind and solar', ['neso-65-WIND', 'neso-490-WIND', 'neso-65-SOLAR', 'neso-490-SOLAR']],
        ['Storage and interconnectors', ['neso-65-PUMP', 'neso-490-PUMP', 'neso-65-IFA', 'neso-490-IFA',
                                         'neso-65-BRITNED', 'neso-490-BRITNED']]
    ];
    var DATA = null, FIGS = [], uid = 0;

    function keepDate(s) {                          // "3 July" never breaks between the day and the month
        return s.replace(/(\d) (January|February|March|April|May|June|July|August|September|October|November|December)/g, '$1\u00a0$2');
    }
    function taskName(id) { return DATA[id] && DATA[id].task ? keepDate(DATA[id].task) : id; }
    function nameOf(k) { return NAMES[k] || k; }
    function colorOf(k) { return COLOR[k] || C.slate; }          // slate: no foundation model
    function legendName(k) { return k === 'naive' ? 'label that repeats the copy\'s last day' : nameOf(k) + ' label'; }
    function minus(s) { return s.charAt(0) === '-' ? '\u2212' + s.slice(1) : s; }
    function fmt(v) {                                             // series values, two decimals
        if (v === null || v === undefined || !isFinite(v)) return 'n/a';
        return minus((Math.abs(v) < 0.005 ? 0 : v).toFixed(2));
    }
    function thousands(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f'); }
    function stepLabel(x) {
        return x === 0 ? 'now' : x > 0 ? 'step +' + thousands(x) : 'step \u2212' + thousands(-x);
    }
    function list(a) {                                            // "A", "A and B", "A, B and C"
        return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
    }

    function el(tag, attrs, parent) {
        var e = document.createElementNS(NS, tag);
        for (var k in attrs) if (attrs.hasOwnProperty(k) && attrs[k] !== null) e.setAttribute(k, attrs[k]);
        if (parent) parent.appendChild(e);
        return e;
    }
    function txt(parent, x, y, s, attrs) {
        var t = el('text', attrs || {}, parent);
        t.setAttribute('x', x);
        t.setAttribute('y', y);
        t.textContent = s;
        return t;
    }
    function html(tag, cls, parent, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text !== undefined) e.textContent = text;
        if (parent) parent.appendChild(e);
        return e;
    }
    var measure = document.createElement('canvas').getContext('2d');
    function textWidth(s) { measure.font = '12px Inter, sans-serif'; return measure.measureText(s).width; }

    var tip = html('div', 'viewer__tip', document.body);
    tip.style.position = 'fixed';
    tip.hidden = true;
    var clearMarks = null;                          // hides the crosshair of the plot that showed the tooltip
    function showTip(ev, content, clear) {
        if (clearMarks && clearMarks !== clear) clearMarks();
        clearMarks = clear || null;
        tip.innerHTML = content;
        tip.hidden = false;
        var x = ev.clientX + 14, y;
        if (x + tip.offsetWidth > window.innerWidth - 8) x = Math.max(8, ev.clientX - 14 - tip.offsetWidth);
        if (ev.pointerType === 'touch') {           // above the finger, which would hide it
            y = ev.clientY - 28 - tip.offsetHeight;
            if (y < 8) y = Math.min(ev.clientY + 28, window.innerHeight - tip.offsetHeight - 8);
        } else y = Math.min(ev.clientY + 14, window.innerHeight - tip.offsetHeight - 8);
        tip.style.left = x + 'px';
        tip.style.top = y + 'px';
    }
    function hideTip() {
        tip.hidden = true;
        if (clearMarks) { var c = clearMarks; clearMarks = null; c(); }
    }
    // a touch tooltip stays after the finger lifts, until the page scrolls or another tap lands elsewhere
    window.addEventListener('scroll', function () { if (!tip.hidden) hideTip(); }, { passive: true });
    document.addEventListener('pointerdown', function (ev) {
        if (!tip.hidden && !(ev.target.closest && ev.target.closest('.fc__plot svg'))) hideTip();
    });

    function extent(arrs, withZero) {
        var lo = Infinity, hi = -Infinity;
        arrs.forEach(function (a) {
            if (!a) return;
            for (var i = 0; i < a.length; i++) {
                var v = a[i];
                if (v !== null && isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; }
            }
        });
        if (!isFinite(lo)) { lo = 0; hi = 1; }
        if (withZero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
        if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
        var pad = 0.08 * (hi - lo);
        return [lo - pad, hi + pad];
    }
    function ticks(lo, hi, n) {
        var raw = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), m = raw / p;
        var step = (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p, vals = [];
        for (var v = Math.ceil(lo / step) * step; v <= hi + 1e-9 * step; v += step) vals.push(Math.abs(v) < step / 1e6 ? 0 : v);
        var dec = step >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log(step) / Math.LN10 - 1e-9));
        return { vals: vals, step: step, fmt: function (v) {
            return minus(Math.abs(v) >= 10000 ? (v / 1000).toFixed(0) + 'k' : v.toFixed(dec));
        } };
    }
    /* x in steps from now: the context ends at 0, the horizon starts one step later */
    function xs(n, step, past) {
        var out = new Array(n);
        for (var i = 0; i < n; i++) out[i] = past ? -(n - 1 - i) * step : (i + 1) * step;
        return out;
    }
    function linePath(x, y, sx, sy) {
        var d = '', pen = false;
        for (var i = 0; i < y.length; i++) {
            var v = y[i];
            if (v === null || !isFinite(v)) { pen = false; continue; }
            d += (pen ? 'L' : 'M') + sx(x[i]).toFixed(1) + ',' + sy(v).toFixed(1);
            pen = true;
        }
        return d;
    }

    /* Rules mark where a model starts to read: a rule [-L, label] sits half a step before step -L + 1, the first
       of the L steps that end now. Labels go in a strip of rows above the plot (ROW px apart), right of their line,
       or left of it when they would cross the right edge, and on two lines when one line fits neither side.
       Labels never overlap, and each line starts on the row of its label, so the rows are chosen so that no
       other line crosses a label. The search first wants the fewest rows on which no label reads as another
       rule's (see touch and pile), taking any side or break, and the SVG grows with the rows so that the plot
       keeps its height. box: the free width, null in a thumbnail. */
    var ROW = 15;
    function wrap(s) {                              // two lines, split at the middle space, never before a number
        var best = -1;
        for (var i = 1; i < s.length - 1; i++) {
            if (s.charAt(i) === ' ' && !/\d/.test(s.charAt(i + 1))
                && (best < 0 || Math.abs(i - s.length / 2) < Math.abs(best - s.length / 2))) best = i;
        }
        return best < 0 ? null : [s.slice(0, best), s.slice(best + 1)];
    }
    function labelOptions(x, text, box) {           // where a label fits, best first: one line right, left, then two
        var out = [], tries = [[text]], two = wrap(text), w = 0;
        if (two) tries.push(two);
        // the other places where the label can break, never before a number, kept after the middle one
        for (var k = 1; k < text.length - 1; k++) {
            if (text.charAt(k) === ' ' && !/\d/.test(text.charAt(k + 1)) && (!two || text.slice(0, k) !== two[0])) {
                tries.push([text.slice(0, k), text.slice(k + 1)]);
            }
        }
        tries.forEach(function (lines) {
            var ws = lines.map(textWidth);
            w = Math.max.apply(null, ws);
            // free: the loose end of each line of the label, the end away from its own rule
            if (x + 5 + w <= box.hi) out.push({ lines: lines, left: false, a: x + 5, b: x + 5 + w,
                                                free: ws.map(function (v) { return x + 5 + v; }) });
            if (x - 5 - w >= box.lo) out.push({ lines: lines, left: true, a: x - 5 - w, b: x - 5,
                                                free: ws.map(function (v) { return x - 5 - v; }) });
        });
        if (!out.length) {                          // too narrow for either side: kept inside the frame
            var a = Math.max(box.lo, Math.min(x + 5, box.hi - w));
            out.push({ lines: tries[tries.length - 1], left: false, a: a, b: a + w, free: [] });
        }
        return out;
    }
    function layoutRules(rules, sx, X0, X1, box) {
        var items = [];
        rules.forEach(function (r) {
            var v = r[0] + 0.5;
            if (v <= X0 || v >= X1) return;
            var x = Math.round(sx(v)) + 0.5;
            items.push({ x: x, lines: [], row: 0, left: false, opts: box && r[1] ? labelOptions(x, r[1], box) : [] });
        });
        var lab = items.filter(function (it) { return it.opts.length; }).sort(function (p, q) { return p.x - q.x; });
        var n = lab.length;
        var clash = function (p, q, lines) {        // p is placed, q is being placed
            var pEnd = p.row + p.lines.length - 1, qEnd = q.row + q.lines.length - 1;
            if (p.row <= qEnd && q.row <= pEnd && p.a < q.b + 8 && q.a < p.b + 8) return true;
            if (!lines) return false;
            if (p.row <= qEnd && p.x > q.a - 4 && p.x < q.b + 4) return true;    // p's line runs through q's rows
            return q.row <= pEnd && q.x > p.a - 4 && q.x < p.b + 4;
        };
        var stacked = function (p, q) {             // labels on adjacent rows that line up read as one label
            var near = p.row + p.lines.length === q.row || q.row + q.lines.length === p.row;
            return near && (Math.abs(p.a - q.a) < 4 || Math.abs(p.b - q.b) < 4);
        };
        var pile = function (p, q) {                // two short labels of two rules, one above the other, read as one
            var near = p.row + p.lines.length === q.row || q.row + q.lines.length === p.row;
            var wp = p.b - p.a, wq = q.b - q.a, over = Math.min(p.b, q.b) - Math.max(p.a, q.a);
            return near && wp <= 100 && wq <= 100 && over >= 0.3 * Math.min(wp, wq);
        };
        // a loose end of q's label within 6 px of p's line, on a row that the line reaches (it starts on p's row) or
        // just above its top: the label would read as that rule's label
        var touch = function (p, q) {
            return q.free.some(function (f, k) { return p.row <= q.row + k + 1 && Math.abs(p.x - f) < 6; });
        };
        // the layout with the fewest departures from the first option, on R rows, or null
        var search = function (R, lines, any, strict) {
            var best = null, bestCost = Infinity, pick = [];
            var go = function (i, cost) {
                if (cost >= bestCost) return;
                if (i === n) { bestCost = cost; best = pick.slice(); return; }
                var opts = any ? lab[i].opts : lab[i].opts.slice(0, 1);
                for (var o = 0; o < opts.length; o++) {
                    for (var r = 0; r + opts[o].lines.length <= R; r++) {
                        var q = { x: lab[i].x, lines: opts[o].lines, left: opts[o].left, a: opts[o].a, b: opts[o].b, row: r,
                                  free: opts[o].free };
                        var ok = true, pen = 100 * o + r;
                        for (var j = 0; j < i && ok; j++) {
                            if (clash(pick[j], q, lines) || (strict && (pile(pick[j], q) || stacked(pick[j], q)
                                || touch(pick[j], q) || touch(q, pick[j])))) ok = false;
                            else if (stacked(pick[j], q)) pen += 50;
                        }
                        if (ok) { pick[i] = q; go(i + 1, cost + pen); }
                    }
                }
            };
            go(0, 0);
            return best;
        };
        // first the strict tier, on the fewest rows: no loose end within 6 px of another rule's line, no pile of two
        // short labels, any side or break (the cost keeps the rule of the design where it can). Then the rule of the
        // design, then any side, then (lines too close) labels apart at least
        var tiers = [[true, true, true], [true, false, false], [true, true, false], [false, false, false]];
        var most = 3 * n, rows = 0, got = null, t, R;          // a narrow phone may need a staircase of rows
        for (t = 0; t < tiers.length && !got; t++) {
            for (R = 1; R <= most && !got; R++) { got = search(R, tiers[t][0], tiers[t][1], tiers[t][2]); rows = R; }
        }
        if (!got) {                                 // never expected: one label under the other
            got = []; rows = 0;
            lab.forEach(function (it) { var o = it.opts[0]; got.push({ lines: o.lines, left: o.left, a: o.a, b: o.b, row: rows }); rows += o.lines.length; });
        }
        got.forEach(function (q, i) {
            lab[i].lines = q.lines; lab[i].left = q.left; lab[i].a = q.a; lab[i].b = q.b; lab[i].row = q.row;
        });
        return { items: items, rows: n ? rows : 0 };
    }

    function ariaOf(id, o, labels, trans, nRules, zoom) {
        var a = taskName(id) + ': ';
        if (o.mode === 'copies') {
            a += 'the real window';
            if (labels.length) a += ', the changed copy of its past, and the label' + (labels.length > 1 ? 's' : '') + ' of '
                + list(labels.map(function (k) { return k === 'naive' ? 'the rule that repeats the copy\'s last day' : nameOf(k); }));
            if (trans.length) a += (labels.length ? ', and' : ' and') + ' the window transformed by ' + list(trans.map(nameOf));
        } else {
            a += 'the past and the real future';
            if (nRules && o.ruleKey) a += ', with ' + (nRules > 1 ? 'dashed lines ' : 'a dashed line ') + o.ruleKey;
        }
        if (zoom) a += ', zoomed in from ' + stepLabel(Math.round(zoom[0])) + ' to ' + stepLabel(Math.round(zoom[1]));
        return a + '.';
    }

    /* One plot. o: {mini, mode, ctx, height, fit, zero, view, rules, ruleKey, onZoom}. In the "copies" mode, a
       label key draws its label over the horizon and a transform key its window over the past and the horizon.
       Returns what it drew, for the legend. */
    function plot(holder, id, keys, o) {
        var cell = DATA[id], s = cell.series[0], step = cell.step || 1, aug = s.aug || {};
        var nShow = Math.min(o.ctx || s.context.length, s.context.length), off = s.context.length - nShow;
        var ctx = s.context.slice(off), nf = s.future.length;
        var X0 = -(nShow - 1) * step, X1 = nf * step, full = [X0, X1];
        if (o.view) { X0 = Math.max(X0, o.view[0]); X1 = Math.min(X1, o.view[1]); }
        var zoomed = X0 > full[0] || X1 < full[1];
        var W = Math.max(150, Math.round(holder.clientWidth || 600));
        var H = o.height || (W < 500 ? 230 : 280);
        var P = o.mini ? { l: 3, r: 3, t: 4, b: 4 } : { l: 46, r: 14, t: 10, b: 24 };
        var pw = W - P.l - P.r;
        var sx = function (x) { return P.l + pw * (x - X0) / (X1 - X0); };
        var copies = o.mode === 'copies';
        var shown = copies ? keys.filter(function (k) { return aug[k]; }) : [];
        var labels = shown.filter(function (k) { return aug[k].kind === 'label'; });
        var trans = shown.filter(function (k) { return aug[k].kind !== 'label'; });
        var copy = labels.length && s.copy ? s.copy : null;      // shared by every label, drawn once
        var rules = layoutRules(o.rules || [], sx, X0, X1, o.mini ? null : { lo: P.l + 2, hi: W - 2 });
        if (rules.rows) { P.t = 8 + ROW * rules.rows; H += ROW * (rules.rows - 1); }   // a strip above the plot, which keeps its height
        var ph = H - P.t - P.b;
        var cxs = xs(nShow, step, true), fxs = xs(nf, step, false);
        var back = function (a) { return xs(a.length, step, true); };   // a stretch of the past that ends now
        var cut = function (x, a) {                 // values inside the visible range only, for the y axis
            return a.map(function (v, i) { return x[i] >= X0 - step && x[i] <= X1 + step ? v : null; });
        };
        var arrs = [cut(cxs, ctx), cut(fxs, s.future)];
        if ((o.fit ? o.fit === 'all' : copies) || zoomed) {      // copies: every line that is shown
            if (copy) arrs.push(cut(back(copy), copy));
            shown.forEach(function (k) {
                if (aug[k].x) arrs.push(cut(back(aug[k].x), aug[k].x));
                arrs.push(cut(fxs, aug[k].y));
            });
        }
        var yr = extent(arrs, o.zero);
        var sy = function (v) { return P.t + ph * (1 - (v - yr[0]) / (yr[1] - yr[0])); };
        var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img',
                              'aria-label': ariaOf(id, o, labels, trans, rules.items.length, zoomed ? [X0, X1] : null) });
        var cid = 'fc-clip-' + (++uid);
        el('rect', { x: P.l, y: P.t, width: pw, height: ph }, el('clipPath', { id: cid }, el('defs', {}, svg)));

        if (!o.mini) {
            var t = ticks(yr[0], yr[1], ph < 200 ? 3 : 4);
            t.vals.forEach(function (v) {
                var y = Math.round(sy(v)) + 0.5;
                el('line', { x1: P.l, x2: W - P.r, y1: y, y2: y, stroke: v === 0 && o.zero ? C.zero : C.rule }, svg);
                txt(svg, P.l - 6, y + 4, t.fmt(v), { 'text-anchor': 'end', 'class': 'muted' });
            });
            if (zoomed) {                           // steps from now, on a nice grid
                var xt = ticks(X0, X1, W < 500 ? 3 : 5);
                xt.vals.forEach(function (v) {
                    if (v === 0) return;
                    var tx = Math.round(sx(v)) + 0.5;
                    el('line', { x1: tx, x2: tx, y1: P.t, y2: H - P.b, stroke: C.rule }, svg);
                    txt(svg, tx, H - 7, (v > 0 ? '+' : '\u2212') + thousands(Math.abs(v)), { 'text-anchor': 'middle', 'class': 'muted' });
                });
            }
        } else if (o.zero && yr[0] < 0 && yr[1] > 0) {
            el('line', { x1: P.l, x2: W - P.r, y1: sy(0), y2: sy(0), stroke: C.zero }, svg);
        }
        var nowX = Math.round(sx(step / 2)) + 0.5;
        el('line', { x1: nowX, x2: nowX, y1: P.t, y2: H - P.b, stroke: C.past, 'stroke-dasharray': o.mini ? 'none' : '2 3' }, svg);
        if (!o.mini) {
            var nowIn = nowX > P.l && nowX < W - P.r, end = '+' + thousands(X1);
            if (nowIn) txt(svg, nowX, H - 7, 'now', { 'text-anchor': 'middle', 'class': 'muted' });
            // the end of the horizon, unless a long history leaves it too little room beside "now"
            if (!zoomed && (!nowIn || W - P.r - textWidth(end) > nowX + textWidth('now') / 2 + 6)) {
                txt(svg, W - P.r, H - 7, end, { 'text-anchor': 'end', 'class': 'muted' });
            }
        }
        rules.items.forEach(function (r) {          // dashed: where a model starts to read
            el('line', { x1: r.x, x2: r.x, y1: r.lines.length ? 4 + ROW * r.row : P.t, y2: H - P.b, stroke: C.muted,
                         'stroke-dasharray': o.mini ? '2 2' : '4 3' }, svg);
            r.lines.forEach(function (s, i) {
                txt(svg, r.left ? r.b : r.a, 15 + ROW * (r.row + i), s, { 'class': 'muted', 'text-anchor': r.left ? 'end' : 'start',
                    'paint-order': 'stroke', stroke: C.surface, 'stroke-width': 3 });
            });
        });

        var g = el('g', { 'clip-path': 'url(#' + cid + ')' }, svg);
        var line = function (x, y, color, width, extra) {
            var a = { d: linePath(x, y, sx, sy), fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linejoin': 'round' };
            for (var k in extra) if (extra.hasOwnProperty(k)) a[k] = extra[k];
            return el('path', a, g);
        };
        line(cxs, ctx, C.past, 1.5);
        if (copy) line(back(copy), copy, C.ink, 1, { 'stroke-dasharray': '3 3', 'stroke-opacity': 0.7 });
        trans.forEach(function (k) {
            if (aug[k].x) line(back(aug[k].x), aug[k].x, colorOf(k), 1.5);
        });
        line(fxs, s.future, C.ink, 1.5);
        shown.slice().reverse().forEach(function (k) {   // the first key ends on top
            line(fxs, aug[k].y, colorOf(k), 2, { 'stroke-linecap': 'round' });
        });

        if (!o.mini) {
            var cross = el('line', { y1: P.t, y2: H - P.b, stroke: C.muted, visibility: 'hidden' }, svg);
            var dots = shown.map(function (k) {
                return el('circle', { r: 3.5, fill: colorOf(k), stroke: C.surface, 'stroke-width': 1.5, visibility: 'hidden' }, svg);
            });
            var hit = el('rect', { x: P.l, y: 0, width: pw, height: H, fill: 'transparent' }, svg);
            var clear = function () {
                cross.setAttribute('visibility', 'hidden');
                dots.forEach(function (d) { d.setAttribute('visibility', 'hidden'); });
            };
            var dot = function (n, x, v) {
                var y = sy(v);
                if (v === null || v === undefined || !isFinite(y) || y < P.t || y > H - P.b) return;
                dots[n].setAttribute('cx', sx(x)); dots[n].setAttribute('cy', y);
                dots[n].setAttribute('visibility', 'visible');
            };
            var swatch = function (k) { return '<span class="swatch" style="background:' + colorOf(k) + '"></span> '; };
            var move = function (ev) {
                var r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) * W / r.width;
                var xv = X0 + (x - P.l) / pw * (X1 - X0), at, rows;
                dots.forEach(function (d) { d.setAttribute('visibility', 'hidden'); });
                if (xv <= step / 2) {
                    var i = Math.max(0, Math.min(nShow - 1, Math.round(nShow - 1 + xv / step))), ago = nShow - 1 - i;
                    at = cxs[i];
                    rows = ['<b>' + stepLabel(at) + '</b>', 'past: ' + fmt(ctx[i])];
                    if (copy && ago < copy.length) rows.push('changed copy: ' + fmt(copy[copy.length - 1 - ago]));
                    shown.forEach(function (k, n) {
                        var a = aug[k].x;
                        if (!a || ago >= a.length) return;
                        rows.push(swatch(k) + nameOf(k) + ', transformed: ' + fmt(a[a.length - 1 - ago]));
                        dot(n, at, a[a.length - 1 - ago]);
                    });
                } else {
                    var j = Math.max(0, Math.min(nf - 1, Math.round(xv / step) - 1));
                    at = fxs[j];
                    rows = ['<b>' + stepLabel(at) + '</b>', 'real future: ' + fmt(s.future[j])];
                    shown.forEach(function (k, n) {
                        rows.push(swatch(k) + nameOf(k) + (aug[k].kind === 'label' ? ', label: ' : ', transformed: ')
                                  + fmt(aug[k].y[j]));
                        dot(n, at, aug[k].y[j]);
                    });
                }
                var px = sx(at);
                cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
                showTip(ev, rows.join('<br>'), clear);
            };
            // drag with a mouse to zoom on a stretch of time, double-click to go back
            var brush = el('rect', { y: P.t, height: ph, fill: C.ink, 'fill-opacity': 0.06, stroke: C.muted,
                                     'stroke-dasharray': '3 3', visibility: 'hidden', 'pointer-events': 'none' }, svg);
            var toX = function (ev) {
                var r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) * W / r.width;
                return Math.max(P.l, Math.min(W - P.r, x));
            };
            var drag = null;
            hit.addEventListener('pointerdown', function (ev) {
                if (ev.pointerType === 'mouse' && o.onZoom) { drag = toX(ev); hit.setPointerCapture(ev.pointerId); ev.preventDefault(); }
                move(ev);
            });
            hit.addEventListener('pointermove', function (ev) {
                move(ev);
                if (drag === null) return;
                var x = toX(ev);
                brush.setAttribute('x', Math.min(drag, x)); brush.setAttribute('width', Math.abs(x - drag));
                brush.setAttribute('visibility', 'visible');
            });
            hit.addEventListener('pointerup', function (ev) {
                if (drag === null) return;
                var a = drag, b = toX(ev); drag = null;
                brush.setAttribute('visibility', 'hidden');
                if (Math.abs(b - a) < 8) return;
                var v0 = X0 + (Math.min(a, b) - P.l) / pw * (X1 - X0), v1 = X0 + (Math.max(a, b) - P.l) / pw * (X1 - X0);
                var least = Math.max(8 * step, (full[1] - full[0]) / 12);   // not too far: at most 12 times
                if (v1 - v0 < least) { var c = (v0 + v1) / 2; v0 = c - least / 2; v1 = c + least / 2; }
                if (v0 < full[0]) { v1 += full[0] - v0; v0 = full[0]; }
                if (v1 > full[1]) { v0 -= v1 - full[1]; v1 = full[1]; }
                hideTip();
                o.onZoom([Math.max(full[0], v0), v1]);
            });
            if (o.onZoom) hit.addEventListener('dblclick', function () { o.onZoom(null); });
            if (o.onZoom) hit.style.cursor = 'crosshair';
            hit.addEventListener('pointerleave', function (ev) { if (ev.pointerType !== 'touch') hideTip(); });
        }
        holder.innerHTML = '';
        holder.appendChild(svg);
        return { labels: labels, trans: trans, rules: rules.items.length };
    }

    function key(parent, kind, color, label) {
        var s = html('span', '', parent), k = html('span', '', s);
        if (kind === 'dash') k.className = 'key-dash';
        else if (kind === 'vdash') k.className = 'key-vdash';
        else { k.className = 'key-line'; k.style.borderColor = color; }
        s.appendChild(document.createTextNode(label));
    }

    function chip(parent, label, on, disabled, color, onClick) {
        var b = html('button', 'chip' + (on ? ' chip--on' : ''), parent);
        b.type = 'button';
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.disabled = !!disabled;
        if (disabled) b.title = 'not available for this window';
        if (color) { var sw = html('span', 'swatch', b); sw.style.background = color; }
        b.appendChild(document.createTextNode(label));
        b.addEventListener('click', onClick);
        return b;
    }

    /* A full plot: tabs or the channel heading, chips for the methods, a legend and a summary */
    function figure(box) {
        var cfg = JSON.parse(box.getAttribute('data-fc'));
        var cells = cfg.cells.filter(function (c) { return DATA[c[0]]; });
        if (!cells.length) return;
        var choices = (cfg.choices || []).map(function (c) { return typeof c === 'string' ? [c] : c; });
        var st = { cell: Math.min(cfg.start || 0, cells.length - 1), on: (cfg.on || []).slice(), view: null };
        var rules = cfg.rules || (cfg.rule ? [cfg.rule] : []);
        var ruleKey = cfg.ruleKey || (rules.length === 1 ? rules[0][1] : null);
        var bar = html('div', 'fc__bar', box), plotBox = html('div', 'fc__plot', box);
        var foot = html('div', 'fc__foot', box), legendBox = html('div', 'viewer__legend', foot);
        var tools = html('div', 'fc__group fc__group--series', foot);
        var sum = html('div', 'fc__sum', box);
        var fig = { box: box, w: 0 };

        function current() { return cells[st.cell][0]; }
        function viewOf() {                         // the reader's zoom on this tab, else the view the tab opens with
            if (st.view && st.view.cell === st.cell) return st.view.r;
            return cells[st.cell][2] || null;
        }
        function render() {
            var id = current(), aug = DATA[id].series[0].aug || {};
            bar.innerHTML = '';
            var top = html('div', 'fc__row', bar);
            if (cfg.picker === 'gallery') html('p', 'fc__task', top, taskName(id));
            else if (cells.length > 1) {
                var gc = html('div', 'fc__group', top);
                cells.forEach(function (c, i) {             // a tab always opens on its own view
                    chip(gc, c[1], i === st.cell, false, null, function () { st.cell = i; st.view = null; render(); });
                });
            }
            if (choices.length) {
                var row = html('div', 'fc__row', bar), gm = null, last;
                choices.forEach(function (c) {
                    var k = c[0], on = st.on.indexOf(k) >= 0;
                    if (!gm || (c[1] || null) !== last) gm = html('div', 'fc__group', row);   // one group per exclusive set
                    last = c[1] || null;
                    chip(gm, c[2] || nameOf(k), on, !aug[k], colorOf(k), function () {
                        if (on) st.on = st.on.filter(function (x) { return x !== k; });
                        else {
                            if (c[1]) st.on = st.on.filter(function (x) {
                                return !choices.some(function (d) { return d[0] === x && d[1] === c[1]; });
                            });
                            st.on.push(k);
                        }
                        render();
                    });
                });
            }
            var keys = choices.length ? choices.map(function (c) { return c[0]; }).filter(function (k) {
                return st.on.indexOf(k) >= 0;
            }) : st.on;
            var drawn = plot(plotBox, id, keys, {
                mode: cfg.mode, fit: cfg.fit, zero: cfg.zero, rules: rules, ruleKey: ruleKey, height: cfg.height,
                view: viewOf(),
                // a double-click goes back to the view that the tab opens with
                onZoom: function (r) { st.view = r ? { cell: st.cell, r: r } : null; render(); }
            });
            tools.innerHTML = '';
            // only after a zoom of the reader, and back to the tab's own view, not to the whole series
            if (st.view && st.view.cell === st.cell && st.view.r) {
                chip(tools, 'reset zoom', false, false, null, function () { st.view = null; render(); });
            }
            legendBox.innerHTML = '';
            drawn.labels.forEach(function (k) { key(legendBox, 'line', colorOf(k), legendName(k)); });
            drawn.trans.forEach(function (k) { key(legendBox, 'line', colorOf(k), nameOf(k) + ', transformed window'); });
            if (drawn.labels.length) key(legendBox, 'dash', null, 'changed copy of the past');
            key(legendBox, 'line', C.past, 'past');
            key(legendBox, 'line', C.ink, 'real future');
            if (drawn.rules && ruleKey) key(legendBox, 'vdash', null, ruleKey);
            summary(id, keys);
            fig.w = plotBox.clientWidth;
        }
        function summary(id, keys) {                // "ratio": one row per shown model, from the whole channel
            var cell = DATA[id], r = cell.ratio;
            var rows = cfg.summary === 'ratio' && r ? keys.filter(function (k) { return r[k] !== undefined && r[k] !== null; }) : [];
            if (!rows.length) { sum.innerHTML = ''; return; }
            var body = rows.map(function (k) {
                return '<tr><td style="font-variant-numeric:normal"><span class="swatch" style="background:' + colorOf(k) + '"></span>'
                    + nameOf(k) + '</td>'
                    + '<td>' + r[k].toFixed(2) + '</td></tr>';
            }).join('');
            sum.innerHTML = '<table class="fc__table"><tr><th></th><th>label error divided by that of repeating the copy\'s last day</th></tr>'
                + body + '</table><span class="fc__note">Median over the ' + thousands(cell.N) + ' copies of each model on this channel, not this window alone.</span>';
        }
        fig.render = render;
        fig.current = current;
        fig.setCell = function (id) {
            for (var i = 0; i < cells.length; i++) if (cells[i][0] === id) { st.cell = i; render(); }
        };
        box._fc = fig;
        FIGS.push(fig);
        render();
    }

    function mini(box) {
        var cfg = JSON.parse(box.getAttribute('data-fc'));
        if (!DATA[cfg.cell]) return;
        var holder = box.querySelector('.mini__plot');
        var fig = { box: holder, w: 0 };
        fig.render = function () {
            plot(holder, cfg.cell, cfg.keys || [], {
                mini: true, mode: cfg.mode, ctx: cfg.ctx || 96, height: cfg.height || 110, zero: cfg.zero,
                rules: cfg.rules || (cfg.rule ? [cfg.rule] : [])
            });
            fig.w = holder.clientWidth;
        };
        FIGS.push(fig);
        fig.render();
    }

    function gallery(box) {
        var explorer = document.getElementById('explorer');
        var opened = explorer && explorer._fc ? explorer._fc.current() : null;   // the card of the cell shown first
        GROUPS.forEach(function (gr) {
            var ids = gr[1].filter(function (id) { return DATA[id]; });
            if (!ids.length) return;
            html('p', 'gallery__group', box, gr[0]);
            ids.forEach(function (id) {
                var b = html('button', 'card card--mini' + (id === opened ? ' card--on' : ''), box);
                b.type = 'button';
                b.setAttribute('data-fc', JSON.stringify({ cell: id, keys: FMS, mode: 'copies', ctx: 96, height: 80 }));
                html('span', 'card__title', b, DATA[id].title ? keepDate(DATA[id].title) : taskName(id));
                html('span', 'mini__plot', b);
                b.addEventListener('click', function () {
                    if (!explorer || !explorer._fc) return;
                    explorer._fc.setCell(id);
                    Array.prototype.forEach.call(box.querySelectorAll('.card--on'), function (c) { c.classList.remove('card--on'); });
                    b.classList.add('card--on');
                    explorer.scrollIntoView({ behavior: 'smooth', block: 'center' });
                });
                mini(b);
            });
        });
    }

    var lastW = window.innerWidth, timer = null;
    window.addEventListener('resize', function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
            if (window.innerWidth === lastW) return;
            lastW = window.innerWidth;
            FIGS.forEach(function (f) { f.render(); });
        }, 150);
    });

    fetch('examples.json').then(function (r) { return r.json(); }).then(function (d) {
        DATA = d;
        Array.prototype.forEach.call(document.querySelectorAll('.mini[data-fc]'), mini);
        var exp = document.getElementById('explorer');
        if (exp) {
            var cells = [];
            GROUPS.forEach(function (gr) { gr[1].forEach(function (id) { if (DATA[id]) cells.push([id, taskName(id)]); }); });
            var cfg = JSON.parse(exp.getAttribute('data-fc'));
            cfg.cells = cells;
            exp.setAttribute('data-fc', JSON.stringify(cfg));
        }
        Array.prototype.forEach.call(document.querySelectorAll('.fc[data-fc]'), figure);
        var gal = document.getElementById('gallery');
        if (gal) gallery(gal);
        // rule labels are measured in Inter: draw again once the font has arrived
        if (document.fonts && document.fonts.status === 'loading') {
            document.fonts.ready.then(function () { FIGS.forEach(function (f) { f.render(); }); });
        }
    }).catch(function (e) {
        if (window.console) console.error(e);
        Array.prototype.forEach.call(document.querySelectorAll('.fc[data-fc]'), function (b) {
            b.textContent = 'The forecasts could not be loaded.';
        });
    });
})();
