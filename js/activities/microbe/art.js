// Shared bacteria drawings (original, simple SVG) for Microbe Mission.
export const COL = { '+': '#5b2a86', '-': '#e2457a', x: '#7a7a8c' };

const face = (cx, cy) => `<g class="mm-face"><circle cx="${cx - 7}" cy="${cy - 3}" r="4.2" fill="#fff"/><circle cx="${cx + 7}" cy="${cy - 3}" r="4.2" fill="#fff"/><circle cx="${cx - 6}" cy="${cy - 2.5}" r="2" fill="#231f20"/><circle cx="${cx + 8}" cy="${cy - 2.5}" r="2" fill="#231f20"/><path d="M${cx - 5} ${cy + 5}q5 4 10 0" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/></g>`;

/** One cute cell for the blaster. shape: c | b | s */
export function bug(shape, gram) {
  const c = COL[gram] || COL.x, st = 'stroke="#231f20" stroke-width="3"';
  if (shape === 'c') return `<svg viewBox="0 0 100 70"><circle cx="50" cy="35" r="28" fill="${c}" ${st}/>${face(50, 35)}</svg>`;
  if (shape === 's') return `<svg viewBox="0 0 100 70"><path d="M10 35q10-22 20 0t20 0t20 0t20 0" fill="none" stroke="#231f20" stroke-width="16" stroke-linecap="round"/><path d="M10 35q10-22 20 0t20 0t20 0t20 0" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round"/><circle cx="91" cy="34" r="2" fill="#fff"/><circle cx="85" cy="31" r="2" fill="#fff"/></svg>`;
  return `<svg viewBox="0 0 100 70"><rect x="8" y="14" width="84" height="42" rx="21" fill="${c}" ${st}/>${face(50, 35)}</svg>`;
}

/** A small "under the microscope" picture with the usual arrangement. */
export function cells(shape, gram, arr = 'single') {
  const c = COL[gram] || COL.x;
  let s = '';
  if (shape === 'c') {
    const pts = arr === 'cluster' ? [[40, 30], [52, 26], [48, 40], [60, 36], [36, 42], [56, 48]]
      : arr === 'chain' ? [[18, 34], [30, 34], [42, 34], [54, 34], [66, 34], [78, 34]]
        : arr === 'pair' ? [[38, 26], [50, 26], [46, 46], [58, 46]] : [[50, 35]];
    s = pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.5"/>`).join('');
  } else if (shape === 's') {
    s = [[18, 22], [30, 46]].map(([x, y]) => `<path d="M${x} ${y}q6-10 12 0t12 0t12 0t12 0" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`).join('');
    return `<svg viewBox="0 0 100 70" aria-hidden="true">${s}</svg>`;
  } else {
    const rods = arr === 'chain' ? [[14, 35, 0], [36, 35, 0], [58, 35, 0], [80, 35, 0]] : [[30, 24, 20], [62, 22, -15], [44, 46, -30], [74, 48, 10]];
    s = rods.map(([x, y, a]) => `<rect x="${x - 10}" y="${y - 4.5}" width="20" height="9" rx="4.5" transform="rotate(${a} ${x} ${y})"/>`).join('');
  }
  return `<svg viewBox="0 0 100 70" aria-hidden="true"><g fill="${c}" stroke="#0004">${s}</g></svg>`;
}
