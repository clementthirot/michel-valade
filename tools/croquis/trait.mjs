// Dessin au trait d'un ensemble de maillages vus d'un point donné, faces cachées retirées.
// Renvoie des lignes brisées en coordonnées de la scène : la page les projette avec sa propre caméra.

const BUFFER_SIZE = 2000; // côté du tampon de profondeur, en px
const DEPTH_BIAS = 0.012; // en unités de scène : une arête ne se cache pas elle-même
const SAMPLE_PX = 1.5;

/**
 * meshes : [{ material, positions, index }] ; camera : { eye, target, fov }.
 * materials : dans l'ordre du dessin, l'angle de pli de chaque matière, ou ses lignes relevées à la main,
 * { views, camera } (tressage.mjs).
 */
export function traceEdges(meshes, camera, { materials, minLength, tolerance }) {
  const project = createProjection(camera);
  const depth = renderDepth(meshes, project);
  const lines = [];
  const draw = (edges) => {
    const segments = edges.flatMap(([a, b]) => visibleParts(a, b, project, depth));
    lines.push(...chain(segments, project));
  };
  for (const [material, style] of Object.entries(materials)) {
    const parts = meshes.filter((mesh) => mesh.material === material);
    if (typeof style === 'number')
      parts.forEach((mesh) => draw(findFeatureEdges(mesh, camera.eye, style)));
    else
      for (const line of placeOnSurface(style.views, parts, style.camera))
        draw(line.slice(1).map((b, i) => [line[i], b]));
  }
  return lines
    .filter((line) => screenLength(line, project) >= minLength)
    .map((line) => simplify(line, project, tolerance));
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a) => {
  const length = Math.hypot(...a) || 1;
  return a.map((v) => v / length);
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function cameraAxes({ eye, target, fov }) {
  const back = unit(sub(eye, target));
  const right = unit(cross([0, 1, 0], back));
  const focal = BUFFER_SIZE / 2 / Math.tan((fov * Math.PI) / 360);
  return { back, right, up: cross(back, right), focal };
}

function createProjection(camera) {
  const { eye } = camera;
  const { back, right, up, focal } = cameraAxes(camera);
  return (point) => {
    const p = sub(point, eye);
    const z = -dot(p, back);
    return [
      BUFFER_SIZE / 2 + (dot(p, right) * focal) / z,
      BUFFER_SIZE / 2 - (dot(p, up) * focal) / z,
      z,
    ];
  };
}

/** Pose des lignes relevées à l'écran sur la surface qu'elles longent. */
function placeOnSurface(views, meshes, camera) {
  const depth = renderDepth(meshes, createProjection(camera));
  const { back, right, up, focal } = cameraAxes(camera);
  const depthAt = (x, y) => depth[Math.round(y) * BUFFER_SIZE + Math.round(x)];
  const topOf = (x, from) => {
    let y = from;
    while (depthAt(x, y) < Infinity) y--;
    return y + 1;
  };
  const place = ([x, y]) => {
    const z = nearestDepth(depthAt, x, y);
    if (z === undefined) return null;
    const dx = ((x - BUFFER_SIZE / 2) * z) / focal;
    const dy = ((BUFFER_SIZE / 2 - y) * z) / focal;
    return camera.eye.map((v, i) => v + right[i] * dx + up[i] * dy - back[i] * z);
  };
  return views.flatMap(({ origin, scale, lines }) =>
    lines.map((line) => {
      const points = line.map(([px, py]) => {
        const x = origin[0] + px / scale;
        return [x, py === null ? topOf(x, origin[1] + 20) : origin[1] + py / scale];
      });
      return smooth(points).map(place).filter(Boolean);
    }),
  );
}

/** Une ligne relevée à la main peut tomber à côté du bord : on prend la surface la plus proche à l'écran. */
function nearestDepth(depthAt, x, y) {
  for (let radius = 0; radius <= 8; radius++)
    for (let j = -radius; j <= radius; j++)
      for (let i = -radius; i <= radius; i++)
        if (depthAt(x + i, y + j) < Infinity) return depthAt(x + i, y + j);
  return undefined;
}

/** Courbe de Catmull-Rom passant par les points. */
function smooth(points) {
  if (points.length < 3) return points;
  const curve = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [i - 1, i, i + 1, i + 2].map(
      (k) => points[Math.min(points.length - 1, Math.max(0, k))],
    );
    for (let t = 0.125; t <= 1; t += 0.125)
      curve.push(
        [0, 1].map(
          (k) =>
            0.5 *
            (2 * p1[k] +
              (p2[k] - p0[k]) * t +
              (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t ** 2 +
              (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3),
        ),
      );
  }
  return curve;
}

function* triangles({ positions, index }) {
  const at = (i) => [positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]];
  const count = index ? index.length : positions.length / 3;
  for (let i = 0; i < count; i += 3) yield [0, 1, 2].map((k) => at(index ? index[i + k] : i + k));
}

function renderDepth(meshes, project) {
  const buffer = new Float32Array(BUFFER_SIZE ** 2).fill(Infinity);
  for (const mesh of meshes)
    for (const triangle of triangles(mesh)) fillTriangle(buffer, ...triangle.map(project));
  return buffer;
}

function fillTriangle(buffer, a, b, c) {
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (Math.abs(area) < 1e-9) return;
  const range = (axis) => [
    Math.max(0, Math.ceil(Math.min(a[axis], b[axis], c[axis]))),
    Math.min(BUFFER_SIZE - 1, Math.floor(Math.max(a[axis], b[axis], c[axis]))),
  ];
  const [x0, x1] = range(0);
  const [y0, y1] = range(1);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const u = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area;
      const v = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area;
      const w = 1 - u - v;
      if (u < 0 || v < 0 || w < 0) continue;
      const z = 1 / (u / a[2] + v / b[2] + w / c[2]);
      if (z < buffer[y * BUFFER_SIZE + x]) buffer[y * BUFFER_SIZE + x] = z;
    }
}

const keyOf = (point) => point.map((v) => Math.round(v * 5000)).join();

/** Bords libres, plis plus marqués que l'angle donné, et contour apparent vu de la caméra. */
function findFeatureEdges(mesh, eye, creaseDegrees) {
  const edges = new Map();
  for (const triangle of triangles(mesh)) {
    const normal = cross(sub(triangle[1], triangle[0]), sub(triangle[2], triangle[0]));
    if (Math.hypot(...normal) < 1e-12) continue;
    const face = { normal: unit(normal), front: dot(normal, sub(eye, triangle[0])) > 0 };
    const keys = triangle.map(keyOf);
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      if (keys[i] === keys[j]) continue;
      const id = keys[i] < keys[j] ? `${keys[i]}|${keys[j]}` : `${keys[j]}|${keys[i]}`;
      if (!edges.has(id)) edges.set(id, { ends: [triangle[i], triangle[j]], faces: [] });
      edges.get(id).faces.push(face);
    }
  }
  const limit = Math.cos((creaseDegrees * Math.PI) / 180);
  return [...edges.values()]
    .filter(({ faces: [first, second] }) => {
      if (!second) return true;
      return first.front !== second.front || dot(first.normal, second.normal) < limit;
    })
    .map(({ ends }) => ends);
}

function visibleParts(a, b, project, depth) {
  const [pa, pb] = [project(a), project(b)];
  const steps = Math.max(1, Math.ceil(Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) / SAMPLE_PX));
  const parts = [];
  let start = null;
  for (let i = 0; i < steps; i++) {
    const visible = isVisible(project(mix(a, b, (i + 0.5) / steps)), depth);
    if (visible && start === null) start = i;
    if (!visible && start !== null) {
      parts.push([mix(a, b, start / steps), mix(a, b, i / steps)]);
      start = null;
    }
  }
  if (start !== null) parts.push([mix(a, b, start / steps), b]);
  return parts;
}

function isVisible([x, y, z], depth) {
  const [column, row] = [Math.round(x), Math.round(y)];
  let farthest = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++)
      farthest = Math.max(farthest, depth[(row + j) * BUFFER_SIZE + column + i] ?? Infinity);
  return z <= farthest + DEPTH_BIAS && z <= (depth[row * BUFFER_SIZE + column] ?? Infinity) + 0.05;
}

/** Met bout à bout les segments qui se touchent, en continuant le plus droit possible. */
function chain(segments, project) {
  const items = segments.map(([a, b]) => ({ a, b, used: false }));
  const nodes = new Map();
  for (const item of items)
    for (const end of ['a', 'b']) {
      const key = keyOf(item[end]);
      if (!nodes.has(key)) nodes.set(key, []);
      nodes.get(key).push({ item, end });
    }
  const direction = (from, to) => {
    const [p, q] = [project(from), project(to)];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
  };
  const extend = (line) => {
    for (;;) {
      const tip = line[line.length - 1];
      const heading = direction(line[line.length - 2], tip);
      let best = null;
      for (const { item, end } of nodes.get(keyOf(tip)) ?? []) {
        if (item.used) continue;
        const next = item[end === 'a' ? 'b' : 'a'];
        const d = direction(tip, next);
        const straightness = d[0] * heading[0] + d[1] * heading[1];
        if (straightness > 0.4 && (!best || straightness > best.straightness))
          best = { item, next, straightness };
      }
      if (!best) return line;
      best.item.used = true;
      line.push(best.next);
    }
  };
  const lines = [];
  for (const item of items) {
    if (item.used) continue;
    item.used = true;
    lines.push(extend(extend([item.a, item.b]).reverse()));
  }
  return lines;
}

function screenLength(line, project) {
  const points = line.map(project);
  let length = 0;
  for (let i = 1; i < points.length; i++)
    length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return length;
}

/** Douglas-Peucker, mesuré à l'écran. */
function simplify(line, project, tolerance) {
  const points = line.map(project);
  const keep = new Set([0, line.length - 1]);
  const visit = (from, to) => {
    const [a, b] = [points[from], points[to]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const length = Math.hypot(dx, dy);
    let worst = tolerance;
    let split = -1;
    for (let i = from + 1; i < to; i++) {
      const [px, py] = [points[i][0] - a[0], points[i][1] - a[1]];
      const distance = length < 1 ? Math.hypot(px, py) : Math.abs(px * dy - py * dx) / length;
      if (distance > worst) [worst, split] = [distance, i];
    }
    if (split < 0) return;
    keep.add(split);
    visit(from, split);
    visit(split, to);
  };
  visit(0, line.length - 1);
  return line.filter((_, i) => keep.has(i));
}
