"use strict";

const Trails = (() => {
  // Terrain: 0 impassable, 1 land, 2 navigable water, 3 walkable bridge deck.
  const step = 4, cols = Art.width / step, rows = Art.height / step;
  const count = cols * rows;
  const costs = new Float32Array(count);
  const previous = new Int32Array(count);
  const closed = new Uint8Array(count);
  const tiles = new Uint8Array(count);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const point = i => ({ x: (i % cols) * step + 2, y: Math.floor(i / cols) * step + 2 });

  function init() {
    for (let i = 0; i < count; i++) {
      const p = point(i);
      tiles[i] = Art.ground(p.x, p.y);
    }
  }

  function link(a, b) {
    return a && b && !(a === 2 && b === 3 || a === 3 && b === 2);
  }

  // Sample the actual painted terrain between grid centers, including diagonal corners.
  function clear(a, b, transfer) {
    const n = Math.ceil(distance(a, b) * 1.5);
    let last = Art.ground(a.x, a.y);
    let x = a.x, y = a.y;
    for (let i = 1; i <= n; i++) {
      const u = i === n ? b.x : a.x + (b.x - a.x) * i / n;
      const v = i === n ? b.y : a.y + (b.y - a.y) * i / n;
      const kind = Art.ground(u, v);
      if (!link(last, kind) || (!transfer && (last === 2) !== (kind === 2))) return false;
      if (Math.floor(u) !== Math.floor(x) && Math.floor(v) !== Math.floor(y)) {
        if (!Art.ground(u, y) || !Art.ground(x, v)) return false;
      }
      last = kind;
      x = u;
      y = v;
    }
    return !!last;
  }

  function near(p, radius, valid) {
    let best = -1, gap = radius;
    for (let y = Math.max(0, Math.floor((p.y - radius) / step));
      y < rows && y * step <= p.y + radius; y++) {
      for (let x = Math.max(0, Math.floor((p.x - radius) / step));
        x < cols && x * step <= p.x + radius; x++) {
        const id = y * cols + x;
        if (!tiles[id]) continue;
        const q = point(id), d = distance(p, q);
        if (d <= gap && valid(q, tiles[id])) {
          gap = d;
          best = id;
        }
      }
    }
    return best;
  }

  function shore(p) {
    const type = Art.ground(p.x, p.y);
    if (type === 3) return null;
    const id = near(p, 15, (q, k) => k === (type === 2 ? 1 : 2) && clear(p, q, true));
    return id < 0 ? null : point(id);
  }

  function push(heap, node) {
    let i = heap.length;
    while (i) {
      const parent = (i - 1) >> 1;
      if (heap[parent].score <= node.score) break;
      heap[i] = heap[parent];
      i = parent;
    }
    heap[i] = node;
  }

  function pop(heap) {
    const first = heap[0], tail = heap.pop();
    if (!heap.length) return first.id;
    let i = 0;
    while (2 * i + 1 < heap.length) {
      let j = 2 * i + 1;
      if (heap[j + 1]?.score < heap[j].score) j++;
      if (heap[j].score >= tail.score) break;
      heap[i] = heap[j];
      i = j;
    }
    heap[i] = tail;
    return first.id;
  }

  function trace(id, start, target) {
    const raw = [];
    if (clear(point(id), target, false)) raw.push(target);
    for (; id >= 0; id = previous[id]) raw.push(point(id));
    raw.reverse();
    const result = [];
    let anchor = start;
    for (let i = 0; i < raw.length;) {
      let j = i;
      while (j + 1 < raw.length && j - i < 10 && clear(anchor, raw[j + 1], false)) j++;
      anchor = raw[j];
      result.push({ x: anchor.x, y: anchor.y });
      i = j + 1;
    }
    return result;
  }

  function find(start, target) {
    const from = near(start, 9, q => clear(start, q, false));
    const to = near(target, 32, (q, type) => {
      const kind = Art.ground(target.x, target.y);
      return !kind || ((type === 2) === (kind === 2) && clear(q, target, false));
    });
    if (from < 0 || to < 0) return [];
    const goal = point(to);
    const open = [{ id: from, score: 0 }];
    costs.fill(Infinity);
    closed.fill(0);
    previous[from] = -1;
    costs[from] = 0;
    while (open.length) {
      const i = pop(open);
      if (closed[i]) continue;
      if (i === to) return trace(i, start, target);
      closed[i] = 1;
      const a = point(i);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const j = i + dy * cols + dx;
          if (closed[j] || !link(tiles[i], tiles[j])) continue;
          const b = point(j);
          if (Math.abs(a.x - b.x) > step) continue;
          const change = (tiles[i] === 2) !== (tiles[j] === 2);
          const cost = costs[i] + distance(a, b) * (tiles[j] === 2 ? 1.12 : 1)
            + (change ? 36 : 0);
          if (cost >= costs[j] || !clear(a, b, change)) continue;
          previous[j] = i;
          costs[j] = cost;
          push(open, { id: j, score: cost + distance(b, goal) });
        }
      }
    }
    return [];
  }

  return { init, distance, clear, shore, find };
})();
