export const areas = ['Centering', 'Corners', 'Edges', 'Surface'];
export const sports = [
  'Baseball',
  'Basketball',
  'Football',
  'Hockey',
  'Soccer',
  'Racing',
  'Golf',
  'Tennis',
  'Wrestling',
  'Other',
];
export const tips = {
  Centering: 'Compare the printed borders on both axes.',
  Corners: 'Look for rounding, folds and exposed fibers.',
  Edges: 'Inspect all four sides for chips and rough cuts.',
  Surface: 'Tilt the physical card under light for scratches, dents and creases.',
};
export function overall(scores) {
  const values = areas.map((a) => scores[a]);
  if (values.some((v) => !Number.isInteger(v) || v < 1 || v > 10)) return null;
  const mean = values.reduce((a, b) => a + b, 0) / 4;
  return Math.round(Math.min(mean, Math.min(...values) + 1) * 2) / 2;
}
export function condition(n) {
  if (n == null) return 'Ungraded';
  return n >= 9.5
    ? 'Gem quality'
    : n >= 9
      ? 'Mint'
      : n >= 8
        ? 'Near mint–mint'
        : n >= 7
          ? 'Near mint'
          : n >= 5
            ? 'Excellent'
            : n >= 3
              ? 'Very good'
              : n >= 2
                ? 'Good'
                : 'Poor';
}
const quant = (a, q) =>
  a.length ? a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * q)] : 0;
const spread = (a) => quant(a, 0.85) - quant(a, 0.15);
const distance = (a, b) => Math.sqrt(a.reduce((v, n, i) => v + (n - b[i]) ** 2, 0));
export function inspectPixels(data, w, h) {
  // Restrict auto-measurements to an upright rectangular silhouette on a uniform mat.
  const pixel = (x, y) => {
    const k =
      4 *
      (Math.min(h - 1, Math.max(0, Math.round(y))) * w +
        Math.min(w - 1, Math.max(0, Math.round(x))));
    return [data[k], data[k + 1], data[k + 2]];
  };
  const xs = [0.02, 0.04, 0.96, 0.98],
    ys = [0.02, 0.04, 0.96, 0.98];
  const bg = xs.flatMap((x) => ys.map((y) => pixel(x * w, y * h)));
  const mat = [0, 1, 2].map((i) =>
    quant(
      bg.map((p) => p[i]),
      0.5,
    ),
  );
  const empty = { scores: {}, evidence: {} };
  if (
    quant(
      bg.map((p) => distance(p, mat)),
      0.9,
    ) > 35
  )
    return empty;
  const gate = Math.max(
    42,
    quant(
      bg.map((p) => distance(p, mat)),
      0.95,
    ) + 23,
  );
  const ink = (x, y) => distance(pixel(x, y), mat) > gate;
  function extent(n, test) {
    let lo = -1,
      hi = -1;
    for (let t = 1; t < n - 2; t++)
      if (test(t) && test(t + 1) && test(t + 2)) {
        lo = t;
        break;
      }
    for (let t = n - 2; t >= 2; t--)
      if (test(t) && test(t - 1) && test(t - 2)) {
        hi = t;
        break;
      }
    return [lo, hi];
  }
  const rows = Array.from({ length: 13 }, (_, i) =>
    extent(w, (x) => ink(x, h * (0.32 + i * 0.03))),
  );
  const cols = Array.from({ length: 13 }, (_, i) =>
    extent(h, (y) => ink(w * (0.32 + i * 0.03), y)),
  );
  const sides = [
    rows.map((r) => r[0]),
    rows.map((r) => r[1]),
    cols.map((r) => r[0]),
    cols.map((r) => r[1]),
  ];
  // A notch can displace several samples on a single side. Keep the outline
  // when most samples agree and let the edge check measure that damage.
  const tolerance = Math.max(2, Math.min(h, w) * 0.006);
  for (const side of sides) {
    const midpoint = quant(side, 0.5);
    const aligned = side.filter((point) => point >= 0 && Math.abs(point - midpoint) <= tolerance);
    if (aligned.length < 10) return empty;
  }
  const [l, r, t, b] = sides.map((a) => quant(a, 0.5)),
    cw = r - l,
    ch = b - t;
  if (
    cw < w * 0.42 ||
    ch < h * 0.45 ||
    l < 3 ||
    t < 3 ||
    r > w - 4 ||
    b > h - 4 ||
    Math.min(cw, ch) / Math.max(cw, ch) < 0.52 ||
    Math.min(cw, ch) / Math.max(cw, ch) > 0.92 ||
    Math.min(cw, ch) < 95
  )
    return empty;
  const scores = {},
    evidence = {};
  const k = Math.max(5, Math.round(Math.min(cw, ch) * 0.065));
  const corners = [
    [l, t, 1, 1],
    [r, t, -1, 1],
    [l, b, 1, -1],
    [r, b, -1, -1],
  ];
  const loss = corners.map(([cx, cy, dx, dy]) => {
    let blank = 0;
    for (let a = 1; a <= k; a++)
      for (let d = 1; d <= k; d++) if (!ink(cx + a * dx, cy + d * dy)) blank++;
    return blank / (k * k);
  });
  const cornerMax = Math.max(...loss);
  scores.Corners =
    cornerMax < 0.025
      ? 10
      : cornerMax < 0.07
        ? 9
        : cornerMax < 0.14
          ? 8
          : cornerMax < 0.23
            ? 7
            : cornerMax < 0.38
              ? 6
              : cornerMax < 0.55
                ? 5
                : 4;
  evidence.Corners =
    'Mat-colored pixels in the worst corner patch: ' +
    Math.round(cornerMax * 100) +
    '%. Check the enlarged scan.';
  let damaged = 0,
    total = 0;
  for (let i = 0.09; i < 0.92; i += 0.009) {
    const points = [
      [l + 2, t + ch * i],
      [r - 2, t + ch * i],
      [l + cw * i, t + 2],
      [l + cw * i, b - 2],
    ];
    for (const [x, y] of points) {
      if (!ink(x, y)) damaged++;
      total++;
    }
  }
  const edgeLoss = damaged / total;
  scores.Edges =
    edgeLoss < 0.005
      ? 10
      : edgeLoss < 0.02
        ? 9
        : edgeLoss < 0.05
          ? 8
          : edgeLoss < 0.1
            ? 7
            : edgeLoss < 0.2
              ? 6
              : 5;
  evidence.Edges =
    'Detected outline interruptions in ' +
    Math.round(edgeLoss * 100) +
    '% of edge samples. Printed edge wear needs inspection.';
  // Find a repeated transition from a uniform printed border to the artwork.
  function border(axis, dir, span, origin) {
    const widths = [];
    for (let i = 0.25; i < 0.76; i += 0.05) {
      const at = (d) =>
        axis === 'x' ? pixel(origin + dir * d, t + ch * i) : pixel(l + cw * i, origin + dir * d);
      const paper = at(3);
      for (let d = 4; d < span * 0.18; d++)
        if (distance(at(d), paper) > 48 && distance(at(d + 1), paper) > 42) {
          widths.push(d);
          break;
        }
    }
    if (widths.length < 8 || spread(widths) > Math.max(2, span * 0.012)) return null;
    return quant(widths, 0.5);
  }
  const widths = [
    border('x', 1, cw, l),
    border('x', -1, cw, r),
    border('y', 1, ch, t),
    border('y', -1, ch, b),
  ];
  if (widths.every((v) => v !== null)) {
    const [left, right, top, bottom] = widths;
    const a = Math.max(left, right) / (left + right),
      c = Math.max(top, bottom) / (top + bottom),
      worst = Math.max(a, c);
    scores.Centering =
      worst <= 0.55
        ? 10
        : worst <= 0.6
          ? 9
          : worst <= 0.65
            ? 8
            : worst <= 0.7
              ? 7
              : worst <= 0.75
                ? 6
                : worst <= 0.8
                  ? 5
                  : 4;
    const pct = (u, v) => Math.round((100 * u) / (u + v)) + '/' + Math.round((100 * v) / (u + v));
    evidence.Centering =
      'Detected print borders. Left/right ' +
      pct(left, right) +
      ', top/bottom ' +
      pct(top, bottom) +
      '. Confirm the design has matching borders.';
  }
  return { scores, evidence };
}
export function guessFields(text) {
  const lines = text
      .split(/\n/)
      .map((s) => s.trim())
      .filter(Boolean),
    result = {};
  const year = text.match(/\b(?:19|20)\d{2}\b/);
  if (year) result.year = year[0];
  const number = text.match(
    /(?:#|\bNo\.?\s+|\bCard\s+(?:No\.?|Number)\s*)\s*([A-Z]{0,4}-?\d{1,4}[A-Z]?)(?!\w)/i,
  );
  if (number) result.number = number[1];
  const name = lines.find(
    (s) =>
      /^[A-Z][A-Z'.-]+(?:\s+[A-Z][A-Z'.-]+){1,2}$/.test(s) &&
      !/(CLUB|LEAGUE|TEAM|BASEBALL|CARD|SERIES|OUTFIELD|PITCHER|ROOKIE|TOPPS|PANINI|BASKETBALL|FOOTBALL|SEASON|STATISTICS|RECORD)/.test(
        s,
      ),
  );
  if (name) result.player = name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  const sport = sports.find((s) => new RegExp('\\b' + s + '\\b', 'i').test(text));
  if (sport) result.sport = sport;
  return result;
}
export function validateRecord(r) {
  if (
    !r ||
    typeof r !== 'object' ||
    typeof r.id !== 'string' ||
    !/^[A-Za-z0-9-]{1,80}$/.test(r.id) ||
    typeof r.player !== 'string' ||
    !r.player.trim() ||
    typeof r.created !== 'string' ||
    !Number.isFinite(Date.parse(r.created)) ||
    !r.scores ||
    typeof r.scores !== 'object'
  )
    return false;
  if (
    !['front', 'back'].every(
      (side) =>
        (side === 'back' && !r[side]) ||
        (typeof r[side] === 'string' &&
          r[side].length < 12000000 &&
          /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/i.test(r[side])),
    )
  )
    return false;
  if (
    !areas.every(
      (a) =>
        r.scores[a] == null ||
        (Number.isInteger(r.scores[a]) && r.scores[a] >= 1 && r.scores[a] <= 10),
    )
  )
    return false;
  return [
    'player',
    'year',
    'number',
    'set',
    'team',
    'sport',
    'location',
    'notes',
    'scanText',
  ].every((k) => r[k] == null || (typeof r[k] === 'string' && r[k].length < 100000));
}
