"use strict";

const Landscape = (() => {
  function decode(encoded) {
    const pairs = atob(encoded);
    const cells = new Uint8Array(512 * 384);
    const codes = { 0: 0, 1: 1, 3: 1, 4: 2, 7: 3 };
    let cursor = 0;
    for (let i = 0; i < pairs.length; i += 2) {
      const end = cursor + pairs.charCodeAt(i);
      const code = codes[pairs.charCodeAt(i + 1)];
      if (code == null || end > cells.length) throw Error("Broken terrain run " + i);
      cells.fill(code, cursor, end);
      cursor = end;
    }
    if (cursor !== cells.length) throw Error("Incomplete terrain");
    return (x, y) => cells[(y >> 2) * 512 + (x >> 2)];
  }

  function read(data) {
    if (!data) throw Error("Missing art/catalog.js");
    const terrain = decode(data.grid);
    const frames = {}, places = {}, props = [], lights = [...data.lights];
    for (const [key, entry] of Object.entries(data.atlas)) {
      const [sx, sy, w, h, ox, oy] = entry;
      frames[key] = [[sx, sy, w, h, w, h, ox, oy]];
    }
    // Keep the original footpoint for drawing. Choose a nearby free cell if
    // the painted doorway or a spark sits just inside the collision mask.
    function landing(x, y, dry = true) {
      let best, gap = Infinity;
      for (let dy = -36; dy <= 36; dy += 2) {
        for (let dx = -36; dx <= 36; dx += 2) {
          const d = dx * dx + dy * dy;
          if (d >= gap || x + dx < 0 || x + dx >= 2048 || y + dy < 0 || y + dy >= 1536) continue;
          const k = terrain(x + dx, y + dy);
          if (!k || dry && k === 2) continue;
          best = { x: x + dx, y: y + dy };
          gap = d;
        }
      }
      if (!best) throw Error("No landing near " + x + ", " + y);
      return best;
    }
    data.places.forEach(([key, bx, by, x, y], i) => {
      places[Art.ids[i]] = {
        ...landing(x, y), pin: { x: bx, y: by }, key, radius: 34, roof: data.atlas[key]?.[5]
      };
    });
    for (const [key, x, y] of data.objects) {
      const [, , w, h, ox, oy, , shadow, lamps] = data.atlas[key];
      props.push({ key, x, y, w, h, ox, oy, shadow });
      for (const [u, v, radius] of lamps || []) lights.push([x + u, y + v, radius]);
    }
    const start = landing(...data.start);
    const stag = landing(start.x - 52, start.y + 33);
    for (const [, , dx, , , x, y] of data.piers) {
      props.push({ key: dx < 0 ? "boatL" : "boatR", x, y, docked: true });
    }
    return {
      images: { world: "art/terrain.webp", sheet: "art/sprites.png", mini: "art/map.webp" },
      terrain, frames, places, props, lights, start, stag,
      flies: data.sparks.map(([x, y]) => landing(x, y, false))
    };
  }

  return { read };
})();
