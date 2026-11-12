/* ============================================================
   Score figures of the Timestral note, drawn as SVG from
   figures.json. Horizontal bars carry their value at the end,
   every figure has a legend when it has two series or more, a
   hover tooltip and a table view.
   ============================================================ */
(function () {
    'use strict';

    var NS = 'http://www.w3.org/2000/svg';
    var C = {
        timestral: '#e8590c', option: '#c2255c', chronos: '#862e9c', timesfm: '#6aa5ec', timesfm3: '#2a78d6', toto: '#1baf7a',
        toto1: '#0b7f4a', timeh2o: '#1098ad', tabby: '#5c940d', tirex: '#2b2f77', tirex2: '#364fc7', t0: '#d21eff',
        ptst: '#3f6b00', timers1: '#c92a2a', moirai2: '#99582a', chronos2s: '#b57fd0', tirex11: '#7b8ff0', classical: '#8a8f92', ink: '#1f2222', muted: '#6a6f72', rule: '#ececea', surface: '#ffffff'
    };
    var NAMES = {
        'timestral-209m': 'Timestral 209M', 'timestral-123m': 'Timestral 123M', 'timestral-28m': 'Timestral 28M',
        'timestral-5m': 'Timestral 5M', 'chronos-2': 'Chronos-2', 'timesfm-2.5': 'TimesFM 2.5', 'timesfm-3': 'TimesFM 3.0',
        'toto2-2.5b': 'Toto 2.0 2.5B', 'toto2-1b': 'Toto 2.0 1B', 'toto2-313m': 'Toto 2.0 313M',
        'toto2-22m': 'Toto 2.0 22M', 'toto2-4m': 'Toto 2.0 4M', 'toto1': 'Toto 1.0, generative',
        'timeh2o': 'TimeH2O', 'tabby': 'Tabby', 'tirex': 'TiRex 1.0', 'tirex-2': 'TiRex-2', 't0-gamma': 't0-gamma',
        'patchtst-fm-r2': 'PatchTST-FM r2', 'timer-s1': 'Timer-S1', 'moirai-2': 'Moirai 2.0', 'chronos-2-synth': 'Chronos-2-Synth',
        'tirex-1.1': 'TiRex 1.1', 'autoarima': 'AutoARIMA', 'autoets': 'AutoETS', 'oracle': 'Best possible'
    };
    function colorOf(model) {
        if (model.indexOf('timestral') === 0) return C.timestral;
        if (model === 'chronos-2') return C.chronos;
        if (model === 'timesfm-2.5') return C.timesfm;
        if (model === 'timesfm-3') return C.timesfm3;
        if (model.indexOf('toto2') === 0) return C.toto;
        if (model === 'toto1') return C.toto1;
        if (model === 'timeh2o') return C.timeh2o;
        if (model === 'tabby') return C.tabby;
        if (model === 'tirex') return C.tirex;
        if (model === 'tirex-2') return C.tirex2;
        if (model === 't0-gamma') return C.t0;
        if (model === 'patchtst-fm-r2') return C.ptst;
        if (model === 'timer-s1') return C.timers1;
        if (model === 'moirai-2') return C.moirai2;
        if (model === 'chronos-2-synth') return C.chronos2s;
        if (model === 'tirex-1.1') return C.tirex11;
        return C.classical;
    }
    function fmt(v) {
        if (v === null || v === undefined || !isFinite(v)) return 'n/a';
        return v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2);
    }

    function el(tag, attrs, parent) {
        var e = document.createElementNS(NS, tag);
        for (var k in attrs) if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]);
        if (parent) parent.appendChild(e);
        return e;
    }
    function text(parent, x, y, s, attrs) {
        var t = el('text', attrs || {}, parent);
        t.setAttribute('x', x);
        t.setAttribute('y', y);
        t.textContent = s;
        return t;
    }

    var tip = document.createElement('div');
    tip.className = 'viewer__tip';
    tip.style.position = 'fixed';
    tip.hidden = true;
    document.body.appendChild(tip);
    function showTip(ev, html) {
        tip.innerHTML = html;
        tip.hidden = false;
        var x = Math.min(ev.clientX + 12, window.innerWidth - tip.offsetWidth - 8);
        tip.style.left = x + 'px';
        tip.style.top = (ev.clientY + 12) + 'px';
    }
    function hideTip() { tip.hidden = true; }

    function legend(box, items) {
        var div = document.createElement('div');
        div.className = 'viewer__legend';
        items.forEach(function (it) {
            var s = document.createElement('span');
            var k = document.createElement('span');
            if (it.kind === 'tick') { k.className = 'key-dash'; k.style.borderTopStyle = 'solid'; k.style.width = '2px'; k.style.height = '0.8rem'; k.style.borderTop = '0'; k.style.background = C.ink; }
            else if (it.kind === 'dash') { k.className = 'key-dash'; }
            else if (it.kind === 'line') { k.className = 'key-line'; k.style.borderColor = it.color; }
            else { k.className = 'swatch'; k.style.background = it.color; }
            s.appendChild(k);
            s.appendChild(document.createTextNode(it.label));
            div.appendChild(s);
        });
        box.appendChild(div);
    }

    function table(box, head, rows) {
        var d = document.createElement('details');
        var sm = document.createElement('summary');
        sm.textContent = 'Table';
        d.appendChild(sm);
        var t = document.createElement('table');
        var tr = document.createElement('tr');
        head.forEach(function (h) { var th = document.createElement('th'); th.textContent = h; tr.appendChild(th); });
        t.appendChild(tr);
        rows.forEach(function (r) {
            var row = document.createElement('tr');
            r.forEach(function (v) { var td = document.createElement('td'); td.textContent = v; row.appendChild(td); });
            t.appendChild(row);
        });
        d.appendChild(t);
        box.appendChild(d);
    }

    var measure = document.createElement('canvas').getContext('2d');
    function textWidth(s) { measure.font = '12px Inter, sans-serif'; return measure.measureText(s).width; }

    /* Horizontal bars. rows: [{label, value, color, note, gap, header, tick}], opts: {ref, max, aria}.
       When the labels do not fit beside the bars (phones), they go above them. */
    function bars(box, rows, opts) {
        var W = Math.max(280, box.clientWidth), BAR = 16, LAB = Math.min(190, Math.round(W * 0.4));
        if (rows.some(function (r) { return r.header; })) LAB = Math.min(170, Math.round(W * 0.34));
        var widest = Math.max.apply(null, rows.map(function (r) { return r.label ? textWidth(r.label) : 0; }));
        var stacked = widest > LAB - 4, ROW = stacked ? 36 : 26, HEAD = 26;
        var tops = [], y = 4;
        rows.forEach(function (r) {
            if (r.gap) y += 10;
            tops.push(y);
            y += r.header ? HEAD : ROW;
        });
        var H = y + 22;
        var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': opts.aria || '' });
        var max = opts.max || Math.max.apply(null, rows.map(function (r) { return r.value || 0; })) * 1.12;
        var X0 = stacked ? 1 : LAB + 8, X1 = W - 44;
        var sx = function (v) { return X0 + (X1 - X0) * Math.min(v, max) / max; };
        // axis ticks
        var step = niceStep(max);
        for (var v = 0; v <= max + 1e-9; v += step) {
            var x = Math.round(sx(v)) + 0.5;
            el('line', { x1: x, x2: x, y1: 0, y2: H - 20, stroke: C.rule }, svg);
            text(svg, x, H - 6, tick(v, step), { 'text-anchor': v === 0 && stacked ? 'start' : 'middle', 'class': 'muted' });
        }
        if (opts.ref !== undefined) {               // under the bars and their labels
            var rx = Math.round(sx(opts.ref)) + 0.5;
            el('line', { x1: rx, x2: rx, y1: 0, y2: H - 20, stroke: C.ink, 'stroke-dasharray': '4 3' }, svg);
        }
        var halo = { 'paint-order': 'stroke', stroke: C.surface, 'stroke-width': 3 };
        rows.forEach(function (r, i) {
            var top = tops[i];
            if (r.header) {
                text(svg, 0, top + 17, r.header, { 'font-weight': 600, 'paint-order': 'stroke', stroke: C.surface, 'stroke-width': 3 });
                return;
            }
            var cy = stacked ? top + 17 + BAR / 2 : top + ROW / 2;
            if (stacked) text(svg, 0, top + 12, r.label, halo);
            else text(svg, LAB, cy + 4, r.label, { 'text-anchor': 'end' });
            if (r.value !== null && isFinite(r.value)) {
                var x2 = sx(r.value), w = Math.max(2, x2 - X0), rad = Math.min(4, w);
                var d = 'M' + X0 + ',' + (cy - BAR / 2) + ' h' + (w - rad) + ' a' + rad + ',' + rad + ' 0 0 1 ' + rad + ',' + rad
                    + ' v' + (BAR - 2 * rad) + ' a' + rad + ',' + rad + ' 0 0 1 ' + (-rad) + ',' + rad + ' h' + (-(w - rad)) + ' z';
                el('path', { d: d, fill: r.color }, svg);
                text(svg, x2 + 5, cy + 4, (r.value > max ? '> ' : '') + fmt(r.value), halo);
                var hit = el('rect', { x: X0, y: top, width: X1 - X0 + 40, height: ROW, fill: 'transparent' }, svg);
                hit.addEventListener('mousemove', function (ev) { showTip(ev, '<b>' + r.label + '</b><br>' + fmt(r.value) + (r.note ? '<br>' + r.note : '')); });
                hit.addEventListener('mouseleave', hideTip);
            } else {
                text(svg, X0 + 4, cy + 4, 'n/a', { 'class': 'muted' });
            }
            if (r.tick !== undefined && r.tick !== null) {
                var tx = Math.round(sx(r.tick)) + 0.5;
                el('line', { x1: tx, x2: tx, y1: cy - BAR / 2 - 3, y2: cy + BAR / 2 + 3, stroke: C.ink, 'stroke-width': 2 }, svg);
            }
        });
        var holder = document.createElement('div');
        holder.className = 'bars';
        holder.appendChild(svg);
        box.appendChild(holder);
    }

    function tick(v, step) {
        var d = step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
        return v.toFixed(d);
    }

    function niceStep(max) {
        var raw = max / 5, p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), m = raw / p;
        return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
    }

    function draw(F) {
        var box;
        if ((box = document.getElementById('fig-overall'))) {
            // the extended study also gives the score on each kind of series: one button per view above the bars
            var views = [{ label: 'all ' + F.overall_n + ' tasks', sub: 'the ' + F.overall_n + ' tasks of the main grid', rows: F.overall }]
                .concat((F.overall_groups || []).map(function (g) {
                    return { label: g.label, sub: 'the ' + g.n + ' ' + g.sub, rows: g.rows };
                }));
            var subtitle = box.parentNode.querySelector('.fig__sub');
            var overallBox = box;
            (function show(cur) {
                var box = overallBox, all = views[cur].rows;
                box.innerHTML = '';
                if (views.length > 1) {
                    var bar = document.createElement('div');
                    bar.className = 'fig__views';
                    views.forEach(function (v, i) {
                        var b = document.createElement('button');
                        b.type = 'button';
                        b.className = 'chip' + (i === cur ? ' chip--on' : '');
                        b.setAttribute('aria-pressed', i === cur ? 'true' : 'false');
                        b.textContent = v.label;
                        b.addEventListener('click', function () { show(i); });
                        bar.appendChild(b);
                    });
                    box.appendChild(bar);
                    if (subtitle) subtitle.textContent = 'Geometric mean over ' + views[cur].sub + ', 1 is the best possible';
                }
                var rows = all.filter(function (r) { return colorOf(r.model) !== C.classical; }).map(function (r) {
                    return { label: NAMES[r.model], value: r.value, color: colorOf(r.model) };
                });
                bars(box, rows, { ref: 1, aria: 'Average error relative to the best possible forecast, by model'
                                                 + (views.length > 1 ? ', over ' + views[cur].sub : '') + '.' });
                // the original study and the extended one share this script: a family is in the legend when its bars are there
                var has = {};
                F.overall.forEach(function (r) { has[r.model] = true; });
                var fam = [['timeh2o', C.timeh2o, 'TimeH2O'], ['timestral-209m', C.timestral, 'Timestral'], ['patchtst-fm-r2', C.ptst, 'PatchTST-FM r2'], ['chronos-2', C.chronos, 'Chronos-2'],
                           ['chronos-2-synth', C.chronos2s, 'Chronos-2-Synth'],
                           ['timesfm-2.5', C.timesfm, 'TimesFM 2.5'], ['timesfm-3', C.timesfm3, 'TimesFM 3.0'], ['toto2-2.5b', C.toto, 'Toto 2.0'],
                           ['toto1', C.toto1, 'Toto 1.0, generative'], ['t0-gamma', C.t0, 't0-gamma'], ['tabby', C.tabby, 'Tabby'], ['tirex', C.tirex, 'TiRex 1.0'],
                           ['tirex-1.1', C.tirex11, 'TiRex 1.1'], ['tirex-2', C.tirex2, 'TiRex-2'], ['moirai-2', C.moirai2, 'Moirai 2.0'],
                           ['timer-s1', C.timers1, 'Timer-S1']];
                legend(box, fam.filter(function (f) { return has[f[0]]; }).map(function (f) { return { color: f[1], label: f[2] }; })
                               .concat([{ kind: 'dash', label: 'best possible (1)' }]));
                table(box, ['model', 'error / best possible'], all.map(function (r) { return [NAMES[r.model], fmt(r.value)]; }));
            })(0);
        }
        if ((box = document.getElementById('fig-cov'))) {
            var LBL = { known_link_rw: 'y = 2c + 1, c a random walk', known_link_ar1: 'y = 2c + 1, c an AR(1)',
                        lead_rw_L96: 'random walk, leader 96 steps ahead', lead_ar1_095_L96: 'AR(1), leader 96 steps ahead',
                        lead_rw_L32: 'random walk, leader 32 steps ahead' };
            var rows5 = [], more = F.cov.length && F.cov[0]['tirex-2'] !== undefined;   // the extended study
            var t0 = F.cov.length && F.cov[0]['t0-gamma'] !== undefined;
            F.cov.forEach(function (r, i) {
                var lead = r.task.indexOf('lead_') === 0;
                rows5.push({ header: LBL[r.task], gap: i > 0 });
                rows5.push({ label: lead ? 'Timestral 209M, as given' : 'Timestral 209M', value: r['timestral-209m'],
                             color: C.timestral, tick: r.oracle });
                if (lead) rows5.push({ label: 'Timestral 209M, shifted', value: r['timestral-209m_shifted'],
                                       color: C.option, tick: r.oracle });
                rows5.push({ label: lead ? 'Chronos-2, as given' : 'Chronos-2', value: r['chronos-2'],
                             color: C.chronos, tick: r.oracle });
                if (lead) rows5.push({ label: 'Chronos-2, shifted', value: r['chronos-2_shifted'],
                                       color: C.option, tick: r.oracle });
                rows5.push({ label: lead ? 'TimesFM 3.0, as given' : 'TimesFM 3.0', value: r['timesfm-3'],
                             color: C.timesfm3, tick: r.oracle });
                // shifted TimesFM 3.0 only where the lead covers the horizon (best possible 0), see the method details
                if (lead && r.oracle === 0) rows5.push({ label: 'TimesFM 3.0, shifted', value: r['timesfm-3_shifted'],
                                                         color: C.option, tick: r.oracle });
                if (!more) return;
                rows5.push({ label: lead ? 'TiRex-2, as given' : 'TiRex-2', value: r['tirex-2'], color: C.tirex2, tick: r.oracle });
                if (lead) rows5.push({ label: 'TiRex-2, shifted', value: r['tirex-2_shifted'], color: C.option, tick: r.oracle });
                // TimeH2O takes covariates known in advance only, so a leader goes in shifted or not at all
                rows5.push(lead ? { label: 'TimeH2O, shifted', value: r['timeh2o_shifted'], color: C.option, tick: r.oracle }
                                : { label: 'TimeH2O', value: r['timeh2o'], color: C.timeh2o, tick: r.oracle });
                if (r['t0-gamma'] === undefined) return;
                // t0 takes a covariate observed over the past as one more variate of the context
                rows5.push({ label: lead ? 't0-gamma, as given' : 't0-gamma', value: r['t0-gamma'], color: C.t0, tick: r.oracle });
                if (lead) rows5.push({ label: 't0-gamma, shifted', value: r['t0-gamma_shifted'], color: C.option, tick: r.oracle });
            });
            bars(box, rows5, { max: 1.3, ref: 1, aria: 'Error with the covariate divided by the error without it.' });
            legend(box, [{ color: C.timestral, label: 'Timestral 209M' }, { color: C.chronos, label: 'Chronos-2' },
                         { color: C.timesfm3, label: 'TimesFM 3.0' }]
                        .concat(more ? [{ color: C.tirex2, label: 'TiRex-2' }, { color: C.timeh2o, label: 'TimeH2O' }] : [])
                        .concat(t0 ? [{ color: C.t0, label: 't0-gamma' }] : [])
                        .concat([{ color: C.option, label: 'leader shifted into a known covariate' },
                         { kind: 'tick', label: 'best possible' }, { kind: 'dash', label: 'no gain (1)' }]));
            table(box, ['task', 'Timestral 209M', 'shifted', 'Chronos‑2', 'shifted', 'TimesFM 3.0', 'shifted']
                       .concat(more ? ['TiRex‑2', 'shifted', 'TimeH2O', 'shifted'] : []).concat(t0 ? ['t0‑gamma', 'shifted'] : [])
                       .concat(['best possible']), F.cov.map(function (r) {
                var lead = r.task.indexOf('lead_') === 0;
                return [LBL[r.task], fmt(r['timestral-209m']), r['timestral-209m_shifted'] === undefined ? '' : fmt(r['timestral-209m_shifted']),
                        fmt(r['chronos-2']), r['chronos-2_shifted'] === undefined ? '' : fmt(r['chronos-2_shifted']),
                        fmt(r['timesfm-3']), r['timesfm-3_shifted'] === undefined || r.oracle !== 0 ? '' : fmt(r['timesfm-3_shifted'])]
                    .concat(more ? [fmt(r['tirex-2']), r['tirex-2_shifted'] === undefined ? '' : fmt(r['tirex-2_shifted']),
                                    lead ? '' : fmt(r['timeh2o']), r['timeh2o_shifted'] === undefined ? '' : fmt(r['timeh2o_shifted'])] : [])
                    .concat(t0 ? [fmt(r['t0-gamma']), r['t0-gamma_shifted'] === undefined ? '' : fmt(r['t0-gamma_shifted'])] : [])
                    .concat([r.oracle === null ? 'n/a' : fmt(r.oracle)]);
            }));
        }
    }

    fetch('figures.json').then(function (r) { return r.json(); }).then(draw);
})();
