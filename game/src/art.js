"use strict";

// All positions, frame sizes and anchors are measured in world units after scaling.
const Art = (() => {
  const width = 2048, height = 1536;
  const ids = ["inn", "bell", "mill", "moon", "lotus", "pine", "fair"];
  const images = {};
  let data;

  function ground(x, y) {
    if (!(x >= 0 && y >= 0 && x < width && y < height)) return 0;
    return data.terrain(Math.floor(x), Math.floor(y));
  }

  function loadImage(path) {
    if (!/^[\w./ -]+$/.test(path) || path.startsWith("/") || path.includes("..")) {
      throw Error("Expected local art path");
    }
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(Error("Missing image " + path));
      img.src = path;
    });
  }

  async function load(source) {
    data = source;
    for (const id of ids) {
      const p = data.places[id];
      if (!p || ![1, 3].includes(ground(p.x, p.y))) throw Error("Invalid landing " + id);
    }
    if (data.flies.length < 12 || data.flies.some(p => !ground(p.x, p.y))) {
      throw Error("Check firefly sites");
    }
    await Promise.all(Object.entries(data.images).map(async ([key, path]) => {
      images[key] = await loadImage(path);
    }));
    if (!images.world || !images.sheet) throw Error("Expected world & sheet");
    for (const name of ["hero00", "stag10", "boatR", "heroSeat10", "sails", "spark"]) {
      if (!data.frames[name]?.length) throw Error("Missing frames " + name);
    }
  }

  // Frame = [sourceX, sourceY, sourceW, sourceH, drawW?, drawH?, pivotX?, pivotY?].
  // Default origin is bottom center. Optional directional or motion sequences.
  function sprite(ctx, key, x, y, tick = 0, flip = false, scale = 1) {
    const frames = data.frames[key];
    if (!frames?.length) return false;
    const [sx, sy, sw, sh, w = sw, h = sh, ox = w / 2, oy = h] =
      frames[Math.floor(tick) % frames.length];
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(flip ? -scale : scale, scale);
    ctx.drawImage(images.sheet, sx, sy, sw, sh, -ox, -oy, w, h);
    ctx.restore();
    return true;
  }

  return {
    width, height, ids, images, ground, load, sprite,
    get sites() { return data.places; },
    get flies() { return data.flies; },
    get props() { return data.props; },
    get lights() { return data.lights; },
    get start() { return data.start; },
    get stag() { return data.stag; }
  };
})();
