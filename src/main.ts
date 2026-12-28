/**
 * main.ts — all DOM/UI for Syndrome Drain.
 *
 * Rule of the house: every NUMBER comes from model.ts (pure, sourced). This file
 * only renders and wires events. No math beyond layout/scaling lives here.
 */
import './style.css';
import {
  SCHEMES,
  effectiveSecurityBits,
  marginToFloor,
  isBelowFloor,
  syndromeCount,
  crossoverD,
  maxSafeReuseLog2,
  maxLog2DForDisplay,
  HAMMING_H,
  HAMMING_N,
  HAMMING_SYNDROME_COUNT,
  HAMMING_VECTOR_COUNT,
  HAMMING_COSET_SIZE,
  hammingSyndrome,
  weight,
  cosetForSyndrome,
  runHammingDoom,
  intToHammingSyndrome,
  type SchemeParams,
} from './model.ts';
import {
  makeRng,
  runDoomSweep,
  doomVerdict,
  PREDICTED_SLOPE,
  TOY_N,
  TOY_R,
  TOY_W,
  type DoomSweepResult,
} from './doom.ts';
import { mountExhibitStrip } from './exhibit-strip.ts';
import { mountSyndromeDrainChallenge } from './student-challenge.ts';

/* ------------------------------------------------------------------ helpers */
const $ = <T extends Element = HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`missing element: ${sel}`);
  return el;
};
const fmt = (n: number, d = 1) => n.toFixed(d);
/** Human-readable power-of-two count, e.g. 1,048,576 → "2^20 (≈1.0M)". */
const big = (n: number): string => {
  if (n < 1000) return n.toLocaleString();
  const units = [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ] as const;
  for (const [v, u] of units) if (n >= v) return `${(n / v).toFixed(1)}${u}`;
  return n.toLocaleString();
};

const SVG_NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag: string, attrs: Record<string, string | number>): SVGElement => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};
/** A <title> child — native SVG tooltip, also read by assistive tech. */
const svgTitle = (text: string): SVGElement => {
  const t = document.createElementNS(SVG_NS, 'title');
  t.textContent = text;
  return t;
};

/** Resolve a scheme's chart color from CSS variables (keeps theme in CSS). */
function schemeColor(id: SchemeParams['id']): string {
  const css = getComputedStyle(document.documentElement);
  const map: Record<SchemeParams['id'], string> = {
    bike: '--c-bike',
    hqc: '--c-hqc',
    mceliece: '--c-mceliece',
  };
  return css.getPropertyValue(map[id]).trim() || '#888';
}

/* --------------------------------------------------- shared chart geometry */
const MAX_LOG2D = maxLog2DForDisplay(); // derived from the model, not hardcoded
const FLOOR = SCHEMES[0].targetSecurityBits; // 143; identical across schemes

// y-range: a little headroom above the highest single-instance value and below
// the floor, both derived from the model.
const Y_MAX = Math.ceil(Math.max(...SCHEMES.map((s) => s.singleInstanceBits)) + 4);
const Y_MIN = Math.floor(
  Math.min(FLOOR, ...SCHEMES.map((s) => effectiveSecurityBits(s, 2 ** MAX_LOG2D))) - 2,
);

/* ============================================================= the chart */
function renderChart(currentLog2D: number): void {
  const host = $('#chart');
  host.replaceChildren();

  // viewBox space; CSS scales it responsively while keeping the aspect ratio.
  const W = 720;
  const H = 420;
  const m = { top: 20, right: 18, bottom: 48, left: 52 };
  const iw = W - m.left - m.right;
  const ih = H - m.top - m.bottom;

  const xOf = (log2d: number) => m.left + (log2d / MAX_LOG2D) * iw;
  const yOf = (bits: number) =>
    m.top + ih - ((bits - Y_MIN) / (Y_MAX - Y_MIN)) * ih;

  const svg = svgEl('svg', {
    viewBox: `0 0 ${W} ${H}`,
    preserveAspectRatio: 'xMidYMid meet',
    role: 'presentation',
  });

  // --- y grid + labels (bits) ---
  const yStep = 5;
  for (let b = Math.ceil(Y_MIN / yStep) * yStep; b <= Y_MAX; b += yStep) {
    svg.appendChild(
      svgEl('line', { class: 'grid-line', x1: m.left, y1: yOf(b), x2: W - m.right, y2: yOf(b) }),
    );
    const lbl = svgEl('text', {
      class: 'axis-label',
      x: m.left - 8,
      y: yOf(b) + 4,
      'text-anchor': 'end',
    });
    lbl.textContent = String(b);
    svg.appendChild(lbl);
  }

  // --- x labels (log2 D) ---
  const xStep = 5;
  for (let k = 0; k <= MAX_LOG2D; k += xStep) {
    svg.appendChild(
      svgEl('line', { class: 'grid-line', x1: xOf(k), y1: m.top, x2: xOf(k), y2: m.top + ih }),
    );
    const lbl = svgEl('text', {
      class: 'axis-label',
      x: xOf(k),
      y: m.top + ih + 18,
      'text-anchor': 'middle',
    });
    lbl.textContent = `2^${k}`;
    svg.appendChild(lbl);
  }

  // --- axes ---
  svg.appendChild(svgEl('line', { class: 'axis-line', x1: m.left, y1: m.top, x2: m.left, y2: m.top + ih }));
  svg.appendChild(svgEl('line', { class: 'axis-line', x1: m.left, y1: m.top + ih, x2: W - m.right, y2: m.top + ih }));

  const xTitle = svgEl('text', { class: 'axis-title', x: m.left + iw / 2, y: H - 6, 'text-anchor': 'middle' });
  xTitle.textContent = 'D — session keys per public key (log₂ scale)';
  svg.appendChild(xTitle);

  const yTitle = svgEl('text', {
    class: 'axis-title',
    x: 14,
    y: m.top + ih / 2,
    'text-anchor': 'middle',
    transform: `rotate(-90 14 ${m.top + ih / 2})`,
  });
  yTitle.textContent = 'Modeled work (bits)';
  svg.appendChild(yTitle);

  // --- floor line (143) ---
  svg.appendChild(
    svgEl('line', { class: 'floor-line', x1: m.left, y1: yOf(FLOOR), x2: W - m.right, y2: yOf(FLOOR) }),
  );
  const floorLbl = svgEl('text', { class: 'floor-label', x: W - m.right, y: yOf(FLOOR) - 6, 'text-anchor': 'end' });
  floorLbl.textContent = `Paper reference: ${FLOOR} bits`;
  svg.appendChild(floorLbl);

  // --- one polyline per scheme + its crossover markers ---
  const showPaper = ($('#show-paper') as HTMLInputElement).checked;
  const SAMPLES = 120;
  for (const s of SCHEMES) {
    const color = schemeColor(s.id);
    let d = '';
    for (let i = 0; i <= SAMPLES; i++) {
      const log2d = (i / SAMPLES) * MAX_LOG2D;
      const D = 2 ** log2d;
      const bits = effectiveSecurityBits(s, D);
      d += `${i === 0 ? 'M' : 'L'}${xOf(log2d).toFixed(2)} ${yOf(bits).toFixed(2)} `;
    }
    svg.appendChild(svgEl('path', { class: 'scheme-line', d, stroke: color }));

    const c = crossoverD(s);
    // MODELED crossover: filled circle where the idealized √D curve meets the floor.
    if (c.computedLog2Exact >= 0 && c.computedLog2Exact <= MAX_LOG2D) {
      const dot = svgEl('circle', {
        class: 'cross-dot',
        cx: xOf(c.computedLog2Exact),
        cy: yOf(FLOOR),
        r: 5,
        fill: color,
      });
      dot.appendChild(
        svgTitle(`${s.label}: modeled crossover ≈ 2^${fmt(c.computedLog2Exact, 1)} (idealized √D law)`),
      );
      svg.appendChild(dot);
    }
    // PAPER-STATED crossover: hollow diamond at the paper's full-ISD value.
    if (showPaper && c.paperStatedLog2 !== 'UNKNOWN' && c.paperStatedLog2 <= MAX_LOG2D) {
      const x = xOf(c.paperStatedLog2);
      const y = yOf(FLOOR);
      const r = 6;
      const diamond = svgEl('polygon', {
        class: 'paper-mark',
        points: `${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`,
        stroke: color,
        fill: 'var(--bg-elev-2)',
      });
      diamond.appendChild(svgTitle(`${s.label}: paper-stated crossover 2^${c.paperStatedLog2} (full-ISD table)`));
      svg.appendChild(diamond);
    }
  }

  // --- "now" marker at the current D ---
  svg.appendChild(svgEl('line', { class: 'now-line', x1: xOf(currentLog2D), y1: m.top, x2: xOf(currentLog2D), y2: m.top + ih }));
  for (const s of SCHEMES) {
    const bits = effectiveSecurityBits(s, 2 ** currentLog2D);
    if (bits >= Y_MIN && bits <= Y_MAX) {
      svg.appendChild(
        svgEl('circle', { class: 'now-dot', cx: xOf(currentLog2D), cy: yOf(bits), r: 4.5, fill: schemeColor(s.id) }),
      );
    }
  }

  host.appendChild(svg);
}

/* ===================================================== live readout table */
function renderReadout(D: number): void {
  const body = $('#readout-body');
  body.replaceChildren();
  for (const s of SCHEMES) {
    const bits = effectiveSecurityBits(s, D);
    const margin = marginToFloor(s, D);
    const below = isBelowFloor(s, D);

    const tr = document.createElement('tr');
    if (below) tr.className = 'is-below';
    tr.innerHTML = `
      <td data-label="Scheme">
        <span class="scheme-cell">
          <span class="swatch" style="background:${schemeColor(s.id)}"></span>
          ${s.label} <span class="muted small">${s.paramSet}</span>
        </span>
      </td>
      <td data-label="ISD/DOOM bits" class="num">${fmt(bits, 1)}</td>
      <td data-label="Margin to floor" class="num">${margin >= 0 ? '+' : ''}${fmt(margin, 1)}</td>
      <td data-label="Status">
        <span class="pill ${below ? 'danger' : 'safe'}">${below ? 'ISD BELOW FLOOR' : 'ISD ABOVE FLOOR'}</span>
      </td>`;
    body.appendChild(tr);
  }
}

/* ============================== chart legend (static) */
function renderLegend(): void {
  const host = $('#chart-legend');
  const schemes = SCHEMES.map(
    (s) => `<span class="lg-item"><span class="swatch" style="background:${schemeColor(s.id)}"></span>${s.label}</span>`,
  ).join('');
  host.innerHTML = `
    <div class="lg-row">${schemes}</div>
    <div class="lg-row lg-marks">
      <span class="lg-item"><span class="lg-dot"></span>modeled crossover <span class="muted">(idealized √D law)</span></span>
      <span class="lg-item"><span class="lg-diamond"></span>paper crossover <span class="muted">(full-ISD table)</span></span>
    </div>`;
}

/* ============================== live security-level meter (intuitive layer) */
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Qualitative band for a margin (bits) above the floor — labels, not numbers. */
function levelBand(margin: number): { label: string; cls: string } {
  if (margin >= 8) return { label: 'ISD margin ≥8', cls: 'lm-safe' };
  if (margin >= 0) return { label: 'Thin ISD margin', cls: 'lm-warn' };
  if (margin >= -8) return { label: 'ISD below floor', cls: 'lm-danger' };
  return { label: 'ISD far below floor', cls: 'lm-crit' };
}

/** Overall risk verdict (worst scheme drives it) — the big glanceable banner. */
function overallRisk(worstMargin: number, belowCount: number): {
  level: string;
  icon: string;
  status: string;
  sub: string;
} {
  if (belowCount > 0) {
    return {
      level: 'crit',
      icon: '✕',
      status:
        belowCount === 3
          ? 'ISD/DOOM: all three below the reference floor'
          : `ISD/DOOM: ${belowCount} of 3 below the reference floor`,
      sub: 'One or more ISD/DOOM estimates are below the paper’s 143-bit reference. Other attacks require separate analysis.',
    };
  }
  if (worstMargin < 8) {
    return {
      level: 'warn',
      icon: '⚠',
      status: 'ISD/DOOM margin is getting thin',
      sub: 'ISD/DOOM estimate is above the floor, but its margin is shrinking — plan to rotate.',
    };
  }
  return {
    level: 'safe',
    icon: '✓',
    status: 'ISD/DOOM margin above the floor',
    sub: 'Every scheme has an ISD/DOOM margin at this reuse level; structural attacks are outside this model.',
  };
}

/**
 * The glanceable "how bad is it right now?" panel: a bold risk banner driven by
 * the worst-case scheme, plus one bar per scheme showing how far each sits from
 * the 143-bit floor (the shaded zone is the below-floor danger area). Exact
 * numbers live in the readout table; this layer is the gut-check.
 */
function renderLevelMeter(D: number, log2d: number): void {
  const host = $('#level-meter');
  const floorFrac = clamp01((FLOOR - Y_MIN) / (Y_MAX - Y_MIN));

  const margins = SCHEMES.map((s) => marginToFloor(s, D));
  const worstMargin = Math.min(...margins);
  const belowCount = margins.filter((m) => m < 0).length;
  const risk = overallRisk(worstMargin, belowCount);

  const rows = SCHEMES.map((s) => {
    const bits = effectiveSecurityBits(s, D);
    const margin = marginToFloor(s, D);
    const band = levelBand(margin);
    const fillFrac = clamp01((bits - Y_MIN) / (Y_MAX - Y_MIN));
    return `
      <li class="lm-item ${band.cls}">
        <span class="lm-name">
          <span class="swatch" style="background:${schemeColor(s.id)}"></span>${s.label}
        </span>
        <span class="lm-track" role="presentation">
          <span class="lm-zone" style="width:${(floorFrac * 100).toFixed(1)}%"></span>
          <span class="lm-fill" style="width:${(fillFrac * 100).toFixed(1)}%"></span>
          <span class="lm-floor" style="left:${(floorFrac * 100).toFixed(1)}%"></span>
        </span>
        <span class="lm-band">${band.label}</span>
      </li>`;
  }).join('');

  host.innerHTML = `
    <div class="lm-banner lm-${risk.level}">
      <span class="lm-banner-icon" aria-hidden="true">${risk.icon}</span>
      <div class="lm-banner-text">
        <p class="lm-banner-status">${risk.status}</p>
        <p class="lm-banner-sub">
          <span class="lm-live">● live</span>
          At <strong>D = 2<sup>${log2d}</sup></strong>
          <span class="muted">(${big(D)} session${D === 1 ? '' : 's'} per key)</span>
          — ${risk.sub}
        </p>
      </div>
    </div>
    <ul class="lm-list">${rows}</ul>`;
}

/* ============================== screen-reader chart description (live) */
function describeForSR(D: number, log2d: number): void {
  const parts = SCHEMES.map((s) => {
    const bits = effectiveSecurityBits(s, D);
    return `${s.label} ${fmt(bits, 1)} bits, ${isBelowFloor(s, D) ? 'below' : 'above'} floor`;
  });
  $('#chart-desc').textContent =
    `At D = 2 to the power ${log2d} session keys: ${parts.join('; ')}. Paper’s classical reference is ${FLOOR} bits.`;
}

/* ============================== mechanism: syndrome-count cards (live) */
function renderSyndromeCards(D: number): void {
  const ul = $('#syndrome-cards');
  ul.replaceChildren();
  for (const s of SCHEMES) {
    const li = document.createElement('li');
    li.style.borderLeftColor = schemeColor(s.id);
    const expr = s.syndromeGrowth === 'nD' ? `≈ n · D` : `≈ D`;
    const note =
      s.syndromeGrowth === 'nD'
        ? `ring shifts donate n = ${s.codeLengthN.toLocaleString()} per session`
        : s.id === 'hqc'
          ? `ring blocked by the P′·T_ℓ truncation — one per session`
          : `no ring — one syndrome per session`;
    const count = syndromeCount(s, D);
    li.innerHTML = `
      <p class="sc-name">${s.label} <span class="muted small">${s.paramSet}</span></p>
      <p class="sc-expr mono" style="color:${schemeColor(s.id)}">${expr}</p>
      <p class="sc-note">${note}</p>
      <p class="sc-note">at current D: <strong>${big(count)}</strong> syndromes
        <span class="muted">(2<sup>${fmt(Math.log2(count), 1)}</sup>)</span></p>`;
    ul.appendChild(li);
  }
}

/** Render a duration in days as a human cadence ("~18 h"). The column heading already says "every". */
function cadence(days: number): string {
  if (!Number.isFinite(days) || days <= 0) return 'immediately';
  if (days < 1 / 24) return `~${Math.max(1, Math.round(days * 24 * 60))} min`;
  if (days < 1) return `~${Math.round(days * 24)} h`;
  if (days < 60) return `~${days < 10 ? days.toFixed(1) : Math.round(days)} days`;
  if (days < 730) return `~${Math.round(days / 30)} months`;
  return `~${Math.round(days / 365)} years`;
}

/* ============================== rotation policy calculator */
function renderOps(): void {
  const target = Math.max(1, Number(($('#target-input') as HTMLInputElement).value) || FLOOR);
  const safetyMargin = Math.max(0, Number(($('#margin-input') as HTMLInputElement).value) || 0);
  const budget = Math.max(1, Math.floor(Number(($('#budget-input') as HTMLInputElement).value) || 1));
  const rate = Math.max(1, Number(($('#rate-input') as HTMLInputElement).value) || 1);
  const effectiveTarget = target + safetyMargin; // require target PLUS the buffer

  $('#budget-pow').innerHTML = `≈ 2<sup>${fmt(Math.log2(budget), 1)}</sup> sessions.`;

  const body = $('#ops-body');
  body.replaceChildren();
  for (const s of SCHEMES) {
    const maxSafeLog2 = maxSafeReuseLog2(s, effectiveTarget); // model-sourced
    const maxSafeD = maxSafeLog2 < 0 ? 0 : 2 ** maxSafeLog2;
    const safe = budget <= maxSafeD;
    const rotateDays = maxSafeD / rate; // sessions-limit ÷ sessions-per-day

    const tr = document.createElement('tr');
    if (!safe) tr.className = 'is-below';
    const limitText =
      maxSafeLog2 < 0 ? `already below at D = 1` : `2^${maxSafeLog2} (≈ ${big(maxSafeD)})`;
    const cadenceText = maxSafeLog2 < 0 ? 'n/a' : cadence(rotateDays);
    tr.innerHTML = `
      <td data-label="Scheme">
        <span class="scheme-cell">
          <span class="swatch" style="background:${schemeColor(s.id)}"></span>
          ${s.label} <span class="muted small">${s.paramSet}</span>
        </span>
      </td>
      <td data-label="Max ISD/DOOM D" class="num">${limitText}</td>
      <td data-label="Rotate every" class="num">${cadenceText}</td>
      <td data-label="Your budget">
        <span class="pill ${safe ? 'safe' : 'danger'}">${safe ? 'WITHIN ISD LIMIT' : 'ROTATE FOR DOOM'}</span>
      </td>`;
    body.appendChild(tr);
  }
}

/* ============================== parameters & sources table (static) */
function renderSources(): void {
  const body = $('#src-body');
  body.replaceChildren();
  for (const s of SCHEMES) {
    const c = crossoverD(s);
    const growth = s.syndromeGrowth === 'nD' ? '≈ n · D' : '≈ D';
    const paper = c.paperStatedLog2 === 'UNKNOWN' ? 'UNKNOWN' : `2^${c.paperStatedLog2}`;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td data-label="Scheme">
        <span class="scheme-cell">
          <span class="swatch" style="background:${schemeColor(s.id)}"></span>
          ${s.label} <span class="muted small">${s.paramSet}</span>
        </span>
      </td>
      <td data-label="T₁ (MMT)" class="num">${fmt(s.singleInstanceBits, 2)} bits</td>
      <td data-label="Code length n" class="num">${s.codeLengthN.toLocaleString()}</td>
      <td data-label="Syndromes / D" class="mono">${growth}</td>
      <td data-label="Paper crossover" class="num">${paper}</td>
      <td data-label="Source" class="small muted">${s.source}</td>`;
    body.appendChild(tr);
  }
}

/* ============================== known-gaps crossover discrepancy line */
function renderCrossoverGap(): void {
  const li = $('#gap-crossover');
  const rows = SCHEMES.map((s) => {
    const c = crossoverD(s);
    const paper = c.paperStatedLog2 === 'UNKNOWN' ? 'UNKNOWN' : `2^${c.paperStatedLog2}`;
    const flag = c.agree ? '' : ' <span class="flag">— differs, both shown</span>';
    return `<li><strong>${s.label}:</strong> modeled crossover
      2^${fmt(c.computedLog2Exact, 1)} (where the curve hits the floor),
      paper-stated ${paper}${flag}</li>`;
  }).join('');
  li.innerHTML = `
    Computed-vs-paper crossover check (the idealized ½-slope law vs. the paper's
    full-ISD tables), with the modeled values quoted as model outputs to one
    decimal rather than rounded to a convenient integer:
    <ul style="margin:.5rem 0 0">${rows}</ul>
    <span class="small muted">For mceliece3488-64 the modeled value is lower than
    the paper's because its real ISD slope (≈0.39) is shallower than the ½ the law
    assumes — the demo shows both rather than trusting either.</span>`;
}

/* ==================================================================
   STEP 2 — "What is a syndrome?" primer ([7,4] Hamming code)
   Every number here is real coding-theory arithmetic from model.ts:
   s = H·e over GF(2), plus the coset (all patterns sharing that s).
   ================================================================== */
let primerError: Array<0 | 1> = [0, 0, 0, 0, 0, 0, 0];

/** Render the 7 flip buttons for the error vector e. */
function renderPrimerBits(): void {
  const host = $('#primer-bits');
  host.replaceChildren();
  for (let j = 0; j < HAMMING_N; j++) {
    const on = primerError[j] === 1;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `bit ${on ? 'bit-on' : ''}`;
    b.dataset.j = String(j);
    b.textContent = String(primerError[j]);
    b.setAttribute(
      'aria-label',
      `Error bit ${j + 1} of ${HAMMING_N}: currently ${on ? '1 (flipped)' : '0 (clean)'}. Activate to toggle.`,
    );
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.addEventListener('click', () => {
      primerError[j] = (primerError[j] ^ 1) as 0 | 1;
      renderPrimer();
    });
    host.appendChild(b);
  }
}

/** Render H·e = s as a readable parity computation, plus the collision pair. */
function renderPrimer(): void {
  renderPrimerBits();
  const s = hammingSyndrome(primerError);
  const w = weight(primerError);
  $('#primer-weight').textContent = String(w);

  // matrix rows: show each parity row and which flipped bits it XORs
  const matrix = $('#primer-matrix');
  const rowsHtml = HAMMING_H.map((row, r) => {
    const cells = row
      .map((h, j) => {
        const active = h === 1 && primerError[j] === 1;
        const covered = h === 1;
        const cls = active ? 'pm-hit' : covered ? 'pm-cov' : 'pm-off';
        return `<span class="pm ${cls}">${primerError[j]}</span>`;
      })
      .join('');
    return `<div class="pm-row"><span class="pm-label">row ${r + 1}</span>
      <span class="pm-cells">${cells}</span>
      <span class="pm-eq">= ${s[r]}</span></div>`;
  }).join('');
  matrix.innerHTML = rowsHtml;

  // syndrome chip + decimal read
  const sStr = s.join('');
  $('#primer-s').textContent = sStr;
  const dec = s[0] * 4 + s[1] * 2 + s[2];
  $('#primer-s-read').textContent =
    dec === 0
      ? '(all zero — H sees no error)'
      : `(= ${dec} in binary → the code says “a single flip at position ${dec}”)`;

  // collision: two DIFFERENT patterns sharing this syndrome. cosetForSyndrome is
  // sorted by weight; pick the lowest-weight and the next distinct one.
  const coset = cosetForSyndrome(s);
  const first = coset[0];
  const second = coset.find((e) => e.join('') !== first.join('')) ?? coset[1] ?? first;
  const fmtVec = (e: ReadonlyArray<0 | 1>) =>
    `<code class="vec">${e.join('')}</code> <span class="muted small">(weight ${weight(e)})</span>`;
  $('#primer-collision-text').innerHTML =
    `For the syndrome <code class="mono">${sStr}</code>, the fewest-flips explanation is
     ${fmtVec(first)} — but here is a <em>different</em> error with the very same
     fingerprint: ${fmtVec(second)}. In this tiny code exactly
     <strong>${coset.length}</strong> different error patterns share every syndrome.`;
}

/* ==================================================================
   STEP 3 — "Why √M?" DOOM intuition visual.
   M target syndromes as dots; a sweep band; hits scale with M so cost
   per hit falls as √M (−½·log₂M bits). Tied to the chart's current D.
   Pure geometry — no attack, no randomness beyond fixed dot layout.
   ================================================================== */
let doomLog2M = 0; // log2 of the number of targets shown in this panel

/** Deterministic pseudo-scatter so dots look spread but never move between renders. */
function scatterPoints(count: number, w: number, h: number, pad: number): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  // fixed low-discrepancy-ish sequence (golden-ratio), deterministic — no Math.random
  const g = 0.6180339887498949;
  for (let i = 0; i < count; i++) {
    const fx = (i * g) % 1;
    const fy = (i * g * g * 7 + 0.13 * i) % 1;
    pts.push([pad + fx * (w - 2 * pad), pad + fy * (h - 2 * pad)]);
  }
  return pts;
}

function renderDoomViz(): void {
  const host = $('#doom-viz');
  host.replaceChildren();
  const W = 520;
  const H = 240;
  const pad = 20;
  const M = 2 ** doomLog2M;
  const shown = Math.min(M, 128); // cap drawn dots; label carries the true count

  const svg = svgEl('svg', {
    viewBox: `0 0 ${W} ${H}`,
    preserveAspectRatio: 'xMidYMid meet',
    role: 'presentation',
  });

  // backdrop
  svg.appendChild(svgEl('rect', { class: 'doom-bg', x: 0, y: 0, width: W, height: H, rx: 8 }));

  // the "sweep" band — a single unit of the attacker's guessing work
  const bandW = 46;
  const bandX = (W - bandW) / 2;
  const band = svgEl('rect', {
    class: 'doom-band',
    x: bandX,
    y: pad - 6,
    width: bandW,
    height: H - 2 * (pad - 6),
    rx: 6,
  });
  svg.appendChild(band);
  const bandLbl = svgEl('text', { class: 'doom-band-lbl', x: W / 2, y: 14, 'text-anchor': 'middle' });
  bandLbl.textContent = 'one sweep of guessing';
  svg.appendChild(bandLbl);

  // target dots; any dot inside the band counts as "hit by this sweep"
  const pts = scatterPoints(shown, W, H, pad + 6);
  let hits = 0;
  for (const [x, y] of pts) {
    const inBand = x >= bandX && x <= bandX + bandW;
    if (inBand) hits++;
    const dot = svgEl('circle', {
      class: inBand ? 'doom-dot doom-dot-hit' : 'doom-dot',
      cx: x.toFixed(1),
      cy: y.toFixed(1),
      r: inBand ? 6 : 4.5,
    });
    svg.appendChild(dot);
  }

  // headline readout inside the viz
  const cap = svgEl('text', { class: 'doom-hit-lbl', x: W / 2, y: H - 8, 'text-anchor': 'middle' });
  cap.textContent =
    shown < M
      ? `${big(M)} targets — the more dots overlap the sweep, the likelier a hit`
      : `${M} target${M === 1 ? '' : 's'} · ${hits} caught by this one sweep`;
  svg.appendChild(cap);

  host.appendChild(svg);

  // SR description
  $('#doom-viz-desc').textContent =
    `${M} target syndrome${M === 1 ? '' : 's'} shown as dots. One sweep of attacker work ` +
    `catches any dot it overlaps; a hit gets likelier in proportion to the number of ` +
    `targets, while matching every sweep against them all makes the sweep about the ` +
    `square root of that number times slower. Netting the two, landing one hit costs ` +
    `about the square root of ${M} times less work — ` +
    `a discount of ${fmt(0.5 * doomLog2M, 1)} bits.`;
}

/** Update the DOOM panel's numbers (M, discount) and its tie-in to the chart's D. */
function renderDoomPanel(): void {
  const M = 2 ** doomLog2M;
  $('#doom-targets-val').textContent = big(M);
  $('#doom-m-count').textContent = big(M);
  $('#doom-m-exp').textContent = String(doomLog2M);
  const dslider = $('#doom-targets') as HTMLInputElement;
  dslider.setAttribute('aria-valuetext', `2 to the power ${doomLog2M} = ${big(M)} targets`);
  renderDoomViz();
}

/**
 * Tie the DOOM panel's on-screen bargain to the chart's current D: the attacker
 * holding a key for D sessions accumulates ≈ (worst-case) BIKE's n·D syndromes,
 * but the shared drain applies per doubling of D, so we express the discount in
 * D directly (½·log₂D) — the same law the chart plots.
 */
function renderDoomTie(log2d: number): void {
  const D = 2 ** log2d;
  $('#doom-tie-d').innerHTML = `D = 2<sup>${log2d}</sup>`;
  // syndromes: show the generic ≈ D (per-session) count; BIKE's n·D is in Step 4.
  $('#doom-tie-m').textContent = `≈ ${big(D)}`;
  $('#doom-tie-bits').textContent = `−${fmt(0.5 * log2d, 1)} bits`;
}

/* ==================================================================
   STEP 2b — decode-one-out-of-many on the SAME [7,4] code.
   A real random-order scan of all 128 error vectors against M targets.
   Every number below is either counted during that scan or computed in
   closed form; none of it is illustrated.
   ================================================================== */
function renderHammingDoom(): void {
  const M = Number(($('#hdoom-m') as HTMLInputElement).value);
  const trials = Number(($('#hdoom-trials') as HTMLInputElement).value);
  const run = runHammingDoom(M, trials, makeRng((Math.random() * 2 ** 31) >>> 0));

  const targetChips = run.targets
    .map((t) => `<code class="mono syndrome-chip-sm">${intToHammingSyndrome(t).join('')}</code>`)
    .join(' ');
  const hits = HAMMING_COSET_SIZE * M;
  const ratio = run.meanGuesses / run.expectedGuesses;
  const agrees = ratio > 0.75 && ratio < 1.25;

  $('#hdoom-out').innerHTML = `
    <p class="hdoom-line">
      Targets held: ${targetChips}
      <span class="muted small">(${hits} of ${HAMMING_VECTOR_COUNT} vectors are hits)</span>
    </p>
    <ul class="hdoom-stats">
      <li>
        <span class="hd-k">Measured</span>
        <span class="hd-v">${fmt(run.meanGuesses, 2)}</span>
        <span class="hd-u">guesses, averaged over ${run.trials} real scans</span>
      </li>
      <li>
        <span class="hd-k">Predicted</span>
        <span class="hd-v">${fmt(run.expectedGuesses, 2)}</span>
        <span class="hd-u">= 129 / (16·${M} + 1), exact</span>
      </li>
      <li class="${agrees ? 'hd-ok' : 'hd-off'}">
        <span class="hd-k">Verdict</span>
        <span class="hd-v">${agrees ? 'matches' : 'off'}</span>
        <span class="hd-u">measured ÷ predicted = ${fmt(ratio, 2)}${
          agrees
            ? ''
            : ' — this run landed outside ±25%; average more scans to tighten it'
        }</span>
      </li>
    </ul>
    <p class="hdoom-line small">
      Last scan ended on <code class="vec">${run.lastFound.join('')}</code>
      (weight ${weight(run.lastFound)}), whose syndrome
      <code class="mono">${hammingSyndrome(run.lastFound).join('')}</code>
      is target #${run.lastTargetIndex + 1} of ${M}. Verified against H before
      being reported.
    </p>`;
}

/* ==================================================================
   STEP 4 — the measured toy-DOOM lab.
   Runs a real two-list search on a real random code and plots the work
   it measured. No point on this chart exists until a search produced it.
   ================================================================== */
let lastSweep: DoomSweepResult | null = null;
let labRunGeneration = 0;

/** Remove evidence that no longer belongs to the controls currently on screen. */
function clearLabResultPanels(): void {
  lastSweep = null;
  $('#lab-verdict').replaceChildren();
  $('#lab-chart').replaceChildren();
  $('#lab-chart-desc').textContent = '';

  const tr = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = 4;
  td.className = 'muted';
  td.textContent = 'No result for the current controls.';
  tr.appendChild(td);
  $('#lab-body').replaceChildren(tr);
}

/** Invalidate both a completed measurement and any callback waiting to run. */
function invalidateLabEvidence(): void {
  labRunGeneration++;
  clearLabResultPanels();
  $('#lab-status').textContent = 'Controls changed. Run the sweep to measure this configuration.';
  ($('#lab-run') as HTMLButtonElement).disabled = false;
  ($('#lab-starve') as HTMLButtonElement).disabled = false;
}

function renderLabChart(result: DoomSweepResult): void {
  const host = $('#lab-chart');
  host.replaceChildren();
  const W = 720;
  const H = 380;
  const m = { top: 22, right: 18, bottom: 48, left: 56 };
  const iw = W - m.left - m.right;
  const ih = H - m.top - m.bottom;

  const xMax = Math.max(1, result.points[result.points.length - 1].log2M);
  const ys = result.points.flatMap((p) => [
    Math.log2(p.meanEnumerations),
    Math.log2(p.meanLookups),
  ]);
  const yLo = Math.floor(Math.min(...ys)) - 1;
  const yHi = Math.ceil(Math.max(...ys)) + 1;

  const xOf = (v: number) => m.left + (v / xMax) * iw;
  const yOf = (v: number) => m.top + ih - ((v - yLo) / (yHi - yLo)) * ih;

  const svg = svgEl('svg', {
    viewBox: `0 0 ${W} ${H}`,
    preserveAspectRatio: 'xMidYMid meet',
    role: 'presentation',
  });

  for (let v = yLo; v <= yHi; v++) {
    svg.appendChild(
      svgEl('line', { class: 'grid-line', x1: m.left, y1: yOf(v), x2: W - m.right, y2: yOf(v) }),
    );
    const lbl = svgEl('text', { class: 'axis-label', x: m.left - 8, y: yOf(v) + 4, 'text-anchor': 'end' });
    lbl.textContent = `2^${v}`;
    svg.appendChild(lbl);
  }
  for (let k = 0; k <= xMax; k++) {
    const lbl = svgEl('text', {
      class: 'axis-label',
      x: xOf(k),
      y: m.top + ih + 18,
      'text-anchor': 'middle',
    });
    lbl.textContent = `2^${k}`;
    svg.appendChild(lbl);
  }
  svg.appendChild(svgEl('line', { class: 'axis-line', x1: m.left, y1: m.top, x2: m.left, y2: m.top + ih }));
  svg.appendChild(
    svgEl('line', { class: 'axis-line', x1: m.left, y1: m.top + ih, x2: W - m.right, y2: m.top + ih }),
  );

  const xTitle = svgEl('text', { class: 'axis-title', x: m.left + iw / 2, y: H - 6, 'text-anchor': 'middle' });
  xTitle.textContent = 'M — target syndromes held at once (log₂ scale)';
  svg.appendChild(xTitle);
  const yTitle = svgEl('text', {
    class: 'axis-title',
    x: 14,
    y: m.top + ih / 2,
    'text-anchor': 'middle',
    transform: `rotate(-90 14 ${m.top + ih / 2})`,
  });
  yTitle.textContent = 'Measured operations (log₂ scale)';
  svg.appendChild(yTitle);

  // Reference: the −½ slope the law predicts, anchored at the M = 1 measurement.
  const anchor = Math.log2(result.points[0].meanEnumerations);
  svg.appendChild(
    svgEl('path', {
      class: 'lab-ideal',
      d: `M${xOf(0)} ${yOf(anchor)} L${xOf(xMax)} ${yOf(anchor + PREDICTED_SLOPE * xMax)}`,
    }),
  );
  const idealLbl = svgEl('text', {
    class: 'axis-label',
    x: xOf(xMax),
    y: yOf(anchor + PREDICTED_SLOPE * xMax) - 8,
    'text-anchor': 'end',
  });
  idealLbl.textContent = 'law: slope −0.5';
  svg.appendChild(idealLbl);

  const series = (
    pick: (p: DoomSweepResult['points'][number]) => number,
    cls: string,
    label: string,
    filled: boolean,
  ) => {
    let d = '';
    result.points.forEach((p, i) => {
      const x = xOf(p.log2M);
      const y = yOf(Math.log2(pick(p)));
      d += `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)} `;
    });
    svg.appendChild(svgEl('path', { class: `scheme-line ${cls}`, d }));
    for (const p of result.points) {
      const dot = svgEl('circle', {
        class: filled ? 'lab-dot' : 'lab-dot lab-dot-hollow',
        cx: xOf(p.log2M),
        cy: yOf(Math.log2(pick(p))),
        r: 4.5,
      });
      dot.appendChild(svgTitle(`${label} at M = ${p.M}: ${Math.round(pick(p))} (${p.solved}/${p.trials} solved)`));
      svg.appendChild(dot);
    }
  };
  series((p) => p.meanEnumerations, 'lab-enum', 'syndrome computations', true);
  series((p) => p.meanLookups, 'lab-lookup', 'table lookups', false);

  host.appendChild(svg);

  $('#lab-chart-desc').textContent =
    `Measured over ${result.totalTrials} searches on a random n=${result.code.n}, r=${result.code.r} ` +
    `code with error weight ${result.code.w}. Syndrome computations fell from ` +
    `${Math.round(result.points[0].meanEnumerations)} at one target to ` +
    `${Math.round(result.points[result.points.length - 1].meanEnumerations)} at ` +
    `${result.points[result.points.length - 1].M} targets, a fitted slope of ` +
    `${fmt(result.measuredSlope, 3)} per doubling. Table lookups rose over the same range, ` +
    `fitted slope ${fmt(result.measuredLookupSlope, 3)}.`;
}

function renderLabTable(result: DoomSweepResult): void {
  const body = $('#lab-body');
  body.replaceChildren();
  for (const p of result.points) {
    const tr = document.createElement('tr');
    if (p.solved < p.trials) tr.className = 'is-below';
    tr.innerHTML = `
      <td data-label="Targets M" class="mono">2<sup>${p.log2M}</sup> = ${p.M}</td>
      <td data-label="Syndrome computations" class="num">${Math.round(p.meanEnumerations).toLocaleString()}</td>
      <td data-label="Table lookups" class="num">${Math.round(p.meanLookups).toLocaleString()}</td>
      <td data-label="Solved" class="num">${p.solved} / ${p.trials}</td>`;
    body.appendChild(tr);
  }
}

function renderLabVerdict(result: DoomSweepResult): void {
  const v = doomVerdict(result);
  const cls = v.kind === 'agree' ? 'lm-safe' : v.kind === 'incomplete' ? 'lm-crit' : 'lm-warn';
  const icon = v.kind === 'agree' ? '✓' : v.kind === 'incomplete' ? '✕' : '⚠';
  $('#lab-verdict').innerHTML = `
    <div class="lm-banner lm-${cls === 'lm-safe' ? 'safe' : cls === 'lm-crit' ? 'crit' : 'warn'}">
      <span class="lm-banner-icon" aria-hidden="true">${icon}</span>
      <div class="lm-banner-text">
        <p class="lm-banner-status" data-verdict="${v.kind}">${v.headline}</p>
        <p class="lm-banner-sub">${v.detail}</p>
      </div>
    </div>`;
}

/** Run the sweep with the current control values and paint every result panel. */
function runLab(budgetOverride?: number): void {
  const maxLog2M = Number(($('#lab-maxm') as HTMLInputElement).value);
  const trials = Number(($('#lab-trials') as HTMLInputElement).value);
  const budgetInput = $('#lab-budget') as HTMLInputElement;
  const budget =
    budgetOverride ?? Math.max(1, Math.floor(Number(budgetInput.value) || 1));
  if (budgetOverride !== undefined) budgetInput.value = String(budgetOverride);
  const generation = ++labRunGeneration;

  const status = $('#lab-status');
  const runBtn = $('#lab-run') as HTMLButtonElement;
  const starveBtn = $('#lab-starve') as HTMLButtonElement;
  clearLabResultPanels();
  runBtn.disabled = true;
  starveBtn.disabled = true;
  status.textContent = `Searching… ${(maxLog2M + 1) * trials} real decodings queued.`;

  // Yield one frame so the "Searching…" text paints before the (fast) work.
  window.setTimeout(() => {
    // A control input can arrive after this run was queued but before this
    // callback begins. Never let that old request repaint evidence for the new
    // on-screen parameters.
    if (generation !== labRunGeneration) return;

    const t0 = performance.now();
    const result = runDoomSweep({ maxLog2M, trials, budget });
    const ms = performance.now() - t0;
    lastSweep = result;

    status.textContent =
      `${result.totalTrials} searches run in ${Math.round(ms)} ms · ` +
      `${result.totalSolved} found and re-verified a real weight-${result.code.w} error · ` +
      `budget ${budget.toLocaleString()} per search · seed ${result.seed}.`;
    renderLabVerdict(result);
    renderLabChart(result);
    renderLabTable(result);
    runBtn.disabled = false;
    starveBtn.disabled = false;
  }, 0);
}

/* ============================================================ theme toggle */
function initThemeToggle(): void {
  const btn = $('#theme-toggle') as HTMLButtonElement;
  const icon = $('#theme-icon');
  const apply = (theme: string) => {
    document.documentElement.setAttribute('data-theme', theme);
    const dark = theme === 'dark';
    icon.textContent = dark ? '🌙' : '☀️';
    btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  };
  apply(document.documentElement.getAttribute('data-theme') ?? 'dark');
  btn.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    localStorage.setItem('theme', next);
    apply(next);
    update(); // re-resolve CSS-variable colors for the new theme
  });
}

/* ============================================================ slider state */
const slider = $('#d-slider') as HTMLInputElement;

function update(): void {
  const log2d = Number(slider.value);
  const D = 2 ** log2d;

  $('#d-value').textContent = big(D);
  $('#d-exp').textContent = String(log2d);
  slider.setAttribute(
    'aria-valuetext',
    `2 to the power ${log2d} = ${big(D)} session keys`,
  );

  renderChart(log2d);
  renderLevelMeter(D, log2d);
  renderReadout(D);
  renderSyndromeCards(D);
  renderDoomTie(log2d);
  describeForSR(D, log2d);

  // keep a shareable ?d= in the URL (no history spam) so a chosen D can be linked
  const url = new URL(window.location.href);
  url.searchParams.set('d', String(log2d));
  window.history.replaceState(null, '', url);
}

/** Read an initial log2(D) from ?d=, clamped to the slider's range. */
function initialLog2D(): number {
  const raw = new URL(window.location.href).searchParams.get('d');
  const v = raw === null ? 0 : Number(raw);
  if (!Number.isFinite(v)) return 0;
  return Math.min(MAX_LOG2D, Math.max(0, Math.round(v)));
}

/* ================================================================== init */
function init(): void {
  slider.max = String(MAX_LOG2D);
  slider.value = String(initialLog2D());
  initThemeToggle();
  renderLegend();
  renderSources();
  renderOps();
  renderCrossoverGap();
  renderPrimer();
  renderDoomPanel();
  update();
  mountSyndromeDrainChallenge($('#challenge'));
  mountExhibitStrip();

  slider.addEventListener('input', update);
  $('#show-paper').addEventListener('change', () => renderChart(Number(slider.value)));

  // primer quick-actions
  $('#primer-clear').addEventListener('click', () => {
    primerError = [0, 0, 0, 0, 0, 0, 0];
    renderPrimer();
  });
  $('#primer-single').addEventListener('click', () => {
    // a single deterministic-ish flip driven by the clock is fine here (UI only,
    // not model math); keeps the "see a nonzero syndrome" affordance one click away.
    const j = Math.floor(Math.random() * HAMMING_N);
    primerError = [0, 0, 0, 0, 0, 0, 0];
    primerError[j] = 1;
    renderPrimer();
  });

  // [7,4] decode-one-out-of-many: sliders relabel live, the button searches.
  const hM = $('#hdoom-m') as HTMLInputElement;
  const hT = $('#hdoom-trials') as HTMLInputElement;
  const paintHdoomLabels = (): void => {
    $('#hdoom-m-val').textContent = hM.value;
    $('#hdoom-trials-val').textContent = hT.value;
    hM.setAttribute(
      'aria-valuetext',
      `${hM.value} of ${HAMMING_SYNDROME_COUNT} syndromes targeted`,
    );
    hT.setAttribute('aria-valuetext', `${hT.value} scans averaged`);
  };
  paintHdoomLabels();
  hM.addEventListener('input', paintHdoomLabels);
  hT.addEventListener('input', paintHdoomLabels);
  $('#hdoom-run').addEventListener('click', renderHammingDoom);

  // The measured toy-DOOM lab.
  $('#lab-n').textContent = String(TOY_N);
  $('#lab-r').textContent = String(TOY_R);
  $('#lab-w').textContent = String(TOY_W);
  const labMaxM = $('#lab-maxm') as HTMLInputElement;
  const labTrials = $('#lab-trials') as HTMLInputElement;
  const labBudget = $('#lab-budget') as HTMLInputElement;
  const paintLabLabels = (): void => {
    $('#lab-maxm-val').textContent = labMaxM.value;
    $('#lab-trials-val').textContent = labTrials.value;
    labMaxM.setAttribute('aria-valuetext', `sweep up to 2 to the power ${labMaxM.value} targets`);
    labTrials.setAttribute('aria-valuetext', `${labTrials.value} searches averaged per point`);
  };
  paintLabLabels();
  labMaxM.addEventListener('input', () => {
    paintLabLabels();
    invalidateLabEvidence();
  });
  labTrials.addEventListener('input', () => {
    paintLabLabels();
    invalidateLabEvidence();
  });
  labBudget.addEventListener('input', invalidateLabEvidence);
  $('#lab-run').addEventListener('click', () => runLab());
  // The break-it path: a budget far too small, so searches genuinely fail and
  // the verdict has to refuse the claim.
  $('#lab-starve').addEventListener('click', () => runLab(40));

  // DOOM √M panel: its own targets slider, plus theme re-render handled by update()
  const doomSlider = $('#doom-targets') as HTMLInputElement;
  doomSlider.addEventListener('input', () => {
    doomLog2M = Number(doomSlider.value);
    renderDoomPanel();
  });
  for (const id of ['#target-input', '#margin-input', '#budget-input', '#rate-input']) {
    $(id).addEventListener('input', renderOps);
  }
  // preset "jump to" buttons set the slider to a crossover and refresh
  document.querySelectorAll<HTMLButtonElement>('.preset[data-log2]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = Math.min(MAX_LOG2D, Math.max(0, Number(btn.dataset.log2)));
      slider.value = String(target);
      update();
    });
  });

  // rotation scenario buttons: set a realistic session rate (and a one-year
  // budget at that rate) so the calculator answers a concrete "what if".
  document.querySelectorAll<HTMLButtonElement>('.scenario[data-rate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rate = Math.max(1, Number(btn.dataset.rate) || 1);
      ($('#rate-input') as HTMLInputElement).value = String(rate);
      ($('#budget-input') as HTMLInputElement).value = String(rate * 365);
      renderOps();
    });
  });

  // keep the SVGs crisp if the user resizes / rotates the device
  let raf = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      renderChart(Number(slider.value));
      if (lastSweep) renderLabChart(lastSweep);
    });
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
