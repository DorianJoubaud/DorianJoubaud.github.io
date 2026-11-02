/* ============================================================
   Bar figures of the note on foundation models as data
   augmenters, drawn as SVG from figures.json. One builder draws
   every figure: chips switch between its views, horizontal bars
   carry their value at the end and run left of the zero axis when
   negative, a dashed line can mark a reference, and every figure
   has a legend when it has two keys or more, a hover tooltip and
   a table view.
   ============================================================ */
(function () {
    'use strict';

    var NS = 'http://www.w3.org/2000/svg';
    var C = {
        chronos: '#862e9c', timesfm: '#6aa5ec', sundial: '#e6a700', moirai: '#7c4a03',
        slate: '#616f86', green: '#2b8a3e',
        ink: '#1f2222', muted: '#6a6f72', rule: '#ececea', zero: '#c4c8c6', surface: '#ffffff'
    };
    function colorOf(key) {
        if (key === 'chronos-2') return C.chronos;
        if (key === 'timesfm-2.5') return C.timesfm;
        if (key === 'sundial') return C.sundial;
        if (key === 'moirai-1.1') return C.moirai;
        if (key === 'copies') return C.green;           // the small model trained on the copies
        return C.slate;                                  // no foundation model: alone, the rule, standard augmentation
    }
    // how the table writes the numbers of row.cells, column by column (otherwise in the figure's own format)
    var CELLS = {
        datasets: ['mse', 'pct', 'pct', 'pct', 'pct', 'pct'],
        cost: [null, null, 'num', 'num', null, null, null],
        history: [null, 'ratio', 'ratio', 'ratio', 'ratio']     // the usual history first, then the ladder
    };

    /* ---------- formats: true minus sign, U+202F in thousands, U+00A0 before a unit ---------- */
    var MINUS = '−', NNBSP = ' ', NBSP = ' ';
    function thousands(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP); }
    function nb(s) { return String(s).replace(/(\d),(?=\d{3}(?!\d))/g, '$1' + NNBSP); }    // "16,000" in a text
    function bind(s) {                           // a table cell never breaks "Chronos-2" or "TimesFM 2.5"
        return nb(s).replace(/([A-Za-z])-(\d)/g, '$1‑$2').replace(/([A-Za-z]) (\d+\.\d)/g, '$1' + NBSP + '$2');
    }
    function pct(v, signed) {                    // one decimal everywhere, "0.0 %" without a sign
        var s = Math.abs(v).toFixed(1);
        if (s === '0.0') return '0.0' + NBSP + '%';
        return (v < 0 ? MINUS : signed ? '+' : '') + s + NBSP + '%';
    }
    function num(v) {                            // three decimals under 0.1, two under 1, one under 100, none from 100
        var a = Math.abs(v);
        var s = a < 0.1 ? a.toFixed(3) : a < 1 ? a.toFixed(2) : a < 100 ? a.toFixed(1) : thousands(Math.round(a));
        return (v < 0 ? MINUS : '') + s;
    }
    function formatter(f) {
        if (f.unit === 'ms') return function (v) { return num(v) + NBSP + 'ms'; };
        return function (v) { return pct(v, !!f.signed); };
    }
    function cell(v, kind, f) {
        if (typeof v === 'string') return bind(v);
        if (v === null || v === undefined || !isFinite(v)) return 'n/a';
        if (kind === 'mse' || kind === 'ratio') return (v < 0 ? MINUS : '') + Math.abs(v).toFixed(3);
        if (kind === 'num') return num(v);
        if (kind === 'pct') return pct(v, !!f.signed);
        return formatter(f)(v);
    }
    function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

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

    /* ---------- tooltip: above the finger on touch, hidden on scroll or on a tap elsewhere ---------- */
    var tip = document.createElement('div');
    tip.className = 'viewer__tip';
    tip.style.position = 'fixed';
    tip.hidden = true;
    document.body.appendChild(tip);
    function showTip(ev, content) {
        tip.innerHTML = content;
        tip.style.whiteSpace = '';
        tip.style.maxWidth = '';
        tip.hidden = false;
        if (tip.offsetWidth > window.innerWidth - 16) {          // long notes wrap on a phone
            tip.style.whiteSpace = 'normal';
            tip.style.maxWidth = (window.innerWidth - 16) + 'px';
        }
        var x = ev.clientX + 14, y;
        if (x + tip.offsetWidth > window.innerWidth - 8) x = Math.max(8, ev.clientX - 14 - tip.offsetWidth);
        if (ev.pointerType === 'touch') {
            y = ev.clientY - 28 - tip.offsetHeight;
            if (y < 8) y = Math.min(ev.clientY + 28, window.innerHeight - tip.offsetHeight - 8);
        } else y = Math.min(ev.clientY + 14, window.innerHeight - tip.offsetHeight - 8);
        tip.style.left = x + 'px';
        tip.style.top = Math.max(8, y) + 'px';
    }
    function hideTip() { tip.hidden = true; }
    window.addEventListener('scroll', function () { if (!tip.hidden) hideTip(); }, { passive: true });
    document.addEventListener('pointerdown', function (ev) {
        if (!tip.hidden && !(ev.target.closest && ev.target.closest('.bars svg'))) hideTip();
    });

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

    /* rows: arrays of cell texts, or {header} for a group row across the table. note: one line under it. */
    function table(box, head, rows, note, open) {
        var d = document.createElement('details');
        if (open) d.open = true;
        var sm = document.createElement('summary');
        sm.textContent = 'Table';
        d.appendChild(sm);
        var t = document.createElement('table');
        // names keep normal figures: tabular ones stretch "Chronos-2" (as in the explorer table); numbers stay tabular
        var tr = document.createElement('tr');
        head.forEach(function (h) {
            var th = document.createElement('th');
            th.textContent = h;
            th.style.fontVariantNumeric = 'normal';
            tr.appendChild(th);
        });
        t.appendChild(tr);
        rows.forEach(function (r) {
            var row = document.createElement('tr');
            if (r.header !== undefined) {
                var th = document.createElement('th');
                th.colSpan = head.length;
                th.textContent = r.header;
                th.style.fontVariantNumeric = 'normal';
                row.appendChild(th);
            } else r.forEach(function (v, j) {
                var td = document.createElement('td');
                td.textContent = v;
                if (j === 0) td.style.fontVariantNumeric = 'normal';
                row.appendChild(td);
            });
            t.appendChild(row);
        });
        d.appendChild(t);
        if (note) {
            var n = document.createElement('span');
            n.className = 'fc__note';
            n.style.marginTop = '0.4rem';
            n.style.color = 'var(--color-muted)';
            n.textContent = note;
            d.appendChild(n);
        }
        box.appendChild(d);
    }

    var measure = document.createElement('canvas').getContext('2d');
    function textWidth(s, bold) { measure.font = (bold ? '600 ' : '') + '12px Inter, sans-serif'; return measure.measureText(s).width; }
    function has(r) { return !r.header && r.value !== null && r.value !== undefined && isFinite(r.value); }

    /* Label column and plot area. Labels go above their bars when they do not fit beside them, or when the
       bars would keep less than 120 px (phones). stack forces the choice, so that the views of one figure
       share their layout. */
    function geometry(W, rows, fmt, stack) {
        var LAB = Math.min(190, Math.round(W * 0.4));
        if (rows.some(function (r) { return r.header; })) LAB = Math.min(170, Math.round(W * 0.34));
        var widest = Math.max.apply(null, rows.map(function (r) { return r.label ? textWidth(r.label) : 0; }));
        if (W >= 480 && widest > LAB - 4 && widest + 8 <= W * 0.42) LAB = Math.ceil(widest + 8);   // long labels on a wide frame
        var padL = 0, padR = 44;                    // room for the values, left of the negative bars, right of the others
        rows.forEach(function (r) {
            if (!has(r)) return;
            var w = Math.ceil(textWidth(fmt(r.value)) + 9);
            if (r.value < 0) padL = Math.max(padL, w); else padR = Math.max(padR, w);
        });
        var stacked = stack !== undefined ? stack : widest > LAB - 4 || W - padR - (LAB + 8 + padL) < 120;
        return { LAB: LAB, stacked: stacked, X0: (stacked ? 1 : LAB + 8) + padL, X1: W - padR };
    }

    /* The far end of a bar is rounded. z: the zero axis, w: the length, neg: the bar runs left of z. */
    function barPath(z, w, top, h, neg) {
        var r = Math.min(4, w, h / 2), d = neg ? -1 : 1, s = neg ? 0 : 1;
        return 'M' + z + ',' + top + ' h' + d * (w - r) + ' a' + r + ',' + r + ' 0 0 ' + s + ' ' + d * r + ',' + r
            + ' v' + (h - 2 * r) + ' a' + r + ',' + r + ' 0 0 ' + s + ' ' + (-d * r) + ',' + r + ' h' + (-d * (w - r)) + ' z';
    }

    /* Horizontal bars. rows: [{label, value, color, note, gap, header}], opts: {ref, fmt, aria, stack, dom}.
       The domain runs from min(0, values, ref) to max(values, ref) with the zero line as the axis: a
       negative bar runs left of it with its value left of its end, any non-zero bar keeps 2 px.
       dom: {lo, hi, rows}, the domain and the rows of every view of the figure, so that a chip keeps the
       zero axis and the scale in place. */
    function bars(box, rows, opts) {
        var W = Math.max(280, box.clientWidth), BAR = 16, fmt = opts.fmt, dom = opts.dom || null;
        var g = geometry(W, dom ? dom.rows : rows, fmt, opts.stack), LAB = g.LAB, stacked = g.stacked, X0 = g.X0, X1 = g.X1;
        var ROW = stacked ? 36 : 26, HEAD = 26;
        var tops = [], y = 4;
        rows.forEach(function (r) {
            if (r.gap) y += 10;
            tops.push(y);
            y += r.header ? HEAD : ROW;
        });
        var H = y + 22;
        var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': opts.aria || '' });
        var ref = opts.ref !== undefined && opts.ref !== null ? opts.ref : null, ends = [0];
        rows.forEach(function (r) { if (has(r)) ends.push(r.value); });
        if (ref !== null) ends.push(ref);
        var lo = Math.min.apply(null, ends) * 1.12, hi = Math.max.apply(null, ends) * 1.12;
        if (dom) { lo = dom.lo; hi = dom.hi; }
        if (hi - lo <= 0) hi = 1;
        var sx = function (v) { return X0 + (X1 - X0) * (v - lo) / (hi - lo); };
        var z = sx(0), rx = ref === null ? null : Math.round(sx(ref)) + 0.5;
        // grid lines and 1-2-5 ticks, fewer on a narrow frame so that their labels never touch, then the zero axis
        var step, first, last;
        for (var n = 5; n >= 2; n--) {
            step = niceStep(hi - lo, n);
            first = Math.ceil(lo / step - 1e-9);
            last = Math.floor(hi / step + 1e-9);
            var room = 0;
            for (var j = first; j <= last; j++) room = Math.max(room, textWidth(tick(j * step, step)));
            if ((X1 - X0) * step / (hi - lo) >= room + 10) break;
        }
        for (var i = first; i <= last; i++) {
            var x = Math.round(sx(i * step)) + 0.5, lab = tick(i * step, step), tw = textWidth(lab);
            if (i !== 0) el('line', { x1: x, x2: x, y1: 0, y2: H - 20, stroke: C.rule }, svg);
            text(svg, x, H - 6, lab, { 'text-anchor': x - tw / 2 < 0 ? 'start' : x + tw / 2 > W ? 'end' : 'middle', 'class': 'muted' });
        }
        var zx = Math.round(z) + 0.5;
        el('line', { x1: zx, x2: zx, y1: 0, y2: H - 20, stroke: C.zero }, svg);
        if (rx !== null)                            // under the bars and their labels
            el('line', { x1: rx, x2: rx, y1: 0, y2: H - 20, stroke: C.ink, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, svg);
        // a text that the dashed reference line would cross gets a white backing
        function put(x, yb, s, attrs, bold) {
            var tw = textWidth(s, bold), x0 = attrs['text-anchor'] === 'end' ? x - tw : x;
            if (rx !== null && rx >= x0 - 4 && rx <= x0 + tw + 4) el('rect', { x: x0 - 4, y: yb - 11, width: tw + 8, height: 14, fill: C.surface }, svg);
            return text(svg, x, yb, s, attrs);
        }
        rows.forEach(function (r, i) {
            var top = tops[i];
            if (r.header) {
                put(0, top + 17, r.header, { 'font-weight': 600, 'paint-order': 'stroke', stroke: C.surface, 'stroke-width': 3 }, true);
                return;
            }
            var cy = stacked ? top + 17 + BAR / 2 : top + ROW / 2;
            var halo = { 'paint-order': 'stroke', stroke: C.surface, 'stroke-width': 3 };
            if (stacked) put(0, top + 12, r.label, halo);
            else text(svg, LAB, cy + 4, r.label, { 'text-anchor': 'end' });
            if (!has(r)) { text(svg, z + 4, cy + 4, 'n/a', { 'class': 'muted' }); return; }
            var neg = r.value < 0, w = Math.abs(sx(r.value) - z);
            if (r.value !== 0) w = Math.max(2, w);
            if (w > 0) el('path', { d: barPath(z, w, cy - BAR / 2, BAR, neg), fill: r.color }, svg);
            put(neg ? z - w - 5 : z + w + 5, cy + 4, fmt(r.value),
                neg ? { 'paint-order': 'stroke', stroke: C.surface, 'stroke-width': 3, 'text-anchor': 'end' } : halo);
            var note = r.note ? (typeof r.note === 'string' ? [r.note] : r.note) : [];
            var content = '<b>' + esc(r.label) + '</b><br>' + esc(fmt(r.value))
                + note.map(function (s) { return '<br>' + esc(nb(s)); }).join('');
            var hit = el('rect', { x: 0, y: top, width: W, height: ROW, fill: 'transparent' }, svg);
            hit.addEventListener('pointermove', function (ev) { showTip(ev, content); });
            hit.addEventListener('pointerdown', function (ev) { showTip(ev, content); });
            hit.addEventListener('pointerleave', function (ev) { if (ev.pointerType !== 'touch') hideTip(); });
        });
        var holder = document.createElement('div');
        holder.className = 'bars';
        holder.appendChild(svg);
        box.appendChild(holder);
    }

    function tick(v, step) {
        var d = step >= 1 ? 0 : step >= 0.1 ? 1 : 2, a = Math.abs(v);
        if (a < step / 1e6) return '0';
        return (v < 0 ? MINUS : '') + (d ? a.toFixed(d) : thousands(Math.round(a)));
    }

    function niceStep(span, n) {
        var raw = span / (n || 5), p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), m = raw / p;
        return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
    }

    /* ---------- one builder for every figure of figures.json ---------- */
    var F = null, FIGS = [];

    function drawBars(id) {
        var f = F[id], box = document.getElementById('fig-' + id);
        if (!f || !box) return;
        var frame = box.parentNode, titleEl = frame.querySelector('.fig__title'), subEl = frame.querySelector('.fig__sub');
        var sub0 = subEl ? subEl.innerHTML : '';
        var sets = f.chips || [], pick = sets.map(function (s) { return s.choices[0][0]; }), buttons = [];
        if (sets.length) {                          // one row of chips per set, just before the holder
            var bar = document.createElement('div');
            bar.className = 'fc fc__bar';
            frame.insertBefore(bar, box);
            sets.forEach(function (set, si) {
                var row = document.createElement('div');
                row.className = 'fc__row';
                var g = document.createElement('div');
                g.className = 'fc__group';
                row.appendChild(g);
                bar.appendChild(row);
                buttons[si] = set.choices.map(function (c) {
                    var b = document.createElement('button');
                    b.type = 'button';
                    b.className = 'chip';
                    b.textContent = nb(c[1]);
                    b.addEventListener('click', function () {
                        if (pick[si] === c[0]) return;
                        pick[si] = c[0];
                        render();
                    });
                    g.appendChild(b);
                    return b;
                });
            });
        }
        function choiceLabel(si) {
            var c = sets[si].choices.filter(function (x) { return x[0] === pick[si]; })[0];
            return c ? nb(c[1]) : '';
        }
        function render() {
            sets.forEach(function (set, si) {
                set.choices.forEach(function (c, ci) {
                    var on = pick[si] === c[0], b = buttons[si][ci];
                    b.className = 'chip' + (on ? ' chip--on' : '');
                    b.setAttribute('aria-pressed', on ? 'true' : 'false');
                });
            });
            var v = f.views[sets.length ? pick.join('|') : 'all'];
            var old = box.querySelector('details'), open = !!(old && old.open);
            box.innerHTML = '';
            if (!v) { box.textContent = 'This figure could not be drawn.'; return; }
            if (subEl) { if (v.sub) subEl.textContent = nb(v.sub); else subEl.innerHTML = sub0; }
            var fmt = formatter(f), W = Math.max(280, box.clientWidth);
            // the views of a figure share one layout, so that a chip never moves the labels, and one domain,
            // so that it never moves the zero axis or rescales the bars ("scale": "view" keeps one per view)
            var dom = null, stack;
            if (f.scale !== 'view') {
                var all = [], ends = [0];
                Object.keys(f.views).forEach(function (k) {
                    var vk = f.views[k];
                    all = all.concat(rowsOf(vk));
                    if (vk.ref !== undefined && vk.ref !== null) ends.push(vk.ref);
                });
                all.forEach(function (r) { if (has(r)) ends.push(r.value); });
                dom = { lo: Math.min.apply(null, ends) * 1.12, hi: Math.max.apply(null, ends) * 1.12, rows: all };
                stack = geometry(W, all, fmt).stacked;
            } else {
                stack = Object.keys(f.views).some(function (k) { return geometry(W, rowsOf(f.views[k]), fmt).stacked; });
            }
            var aria = [titleEl ? titleEl.textContent.replace(/\s+/g, ' ').trim() : ''];
            sets.forEach(function (s, si) { aria.push(choiceLabel(si)); });
            bars(box, rowsOf(v), { ref: v.ref, fmt: fmt, aria: aria.join(', '), stack: stack, dom: dom });
            if (f.legend && f.legend.length > 1) legend(box, f.legend.map(function (it) {
                return { color: colorOf(it[0]), label: nb(it[1]), kind: it[2] };
            }));
            if (f.head) table(box, f.head.map(bind), tableRows(v, fmt), v.table_note ? nb(v.table_note) : '', open);
        }
        function rowsOf(v) {                        // group headers, then their rows, 10 px between groups
            var rows = [];
            v.groups.forEach(function (g, gi) {
                if (g.header) rows.push({ header: nb(g.header), gap: gi > 0 });
                g.rows.forEach(function (r, ri) {
                    rows.push({ label: nb(r.label), value: r.value, color: colorOf(r.key), note: r.note,
                                gap: !g.header && gi > 0 && ri === 0 });
                });
            });
            return rows;
        }
        /* The table of the current view: the row label, then row.cells or the value. Rows without cells are left
           out when other rows carry cells, a group summed up by one row is written as one line named by its
           header, and group headers become rows when two groups or more are listed. Then the extra rows. */
        function tableRows(v, fmt) {
            var kinds = CELLS[id] || [], any = false, blocks = [], out = [];
            function cellsOf(r) { return r.cells ? r.cells.map(function (x, j) { return cell(x, kinds[j], f); }) : [fmt(r.value)]; }
            v.groups.forEach(function (g) { g.rows.forEach(function (r) { if (r.cells) any = true; }); });
            v.groups.forEach(function (g) {
                var rs = any ? g.rows.filter(function (r) { return r.cells; }) : g.rows;
                if (!rs.length) return;
                if (g.header && rs.length === 1 && g.rows.length > 1) blocks.push({ rows: [[bind(g.header)].concat(cellsOf(rs[0]))] });
                else blocks.push({ header: g.header ? bind(g.header) : null,
                                   rows: rs.map(function (r) { return [bind(r.label)].concat(cellsOf(r)); }) });
            });
            var heads = blocks.filter(function (b) { return b.header; }).length > 1;
            blocks.forEach(function (b) {
                if (heads && b.header) out.push({ header: b.header });
                out = out.concat(b.rows);
            });
            (v.extra || []).forEach(function (e) {
                out.push([bind(e[0])].concat(e.slice(1).map(function (x) { return cell(x, null, f); })));
            });
            return out;
        }
        FIGS.push(render);
        render();
    }

    function redraw() { FIGS.forEach(function (r) { r(); }); }

    var lastW = window.innerWidth, timer = null;
    window.addEventListener('resize', function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
            if (window.innerWidth === lastW) return;
            lastW = window.innerWidth;
            hideTip();
            redraw();
        }, 150);
    });

    fetch('figures.json').then(function (r) { return r.json(); }).then(function (d) {
        F = d;
        var pending = document.fonts && document.fonts.status === 'loading';
        Object.keys(F).forEach(drawBars);
        if (pending) document.fonts.ready.then(redraw);     // label widths are measured in Inter
    }).catch(function () {
        Array.prototype.forEach.call(document.querySelectorAll('.fig__frame > [id^="fig-"]'), function (b) {
            if (!b.firstChild) b.textContent = 'The figures could not be loaded.';
        });
    });
})();
