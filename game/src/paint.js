"use strict";

const Paint = (() => {
  const canvas = document.getElementById("world");
  const c = canvas.getContext("2d", { alpha: false });
  const mini = document.getElementById("mini").getContext("2d");
  const { width: W, height: H } = Art;
  const ink = "#102628", gold = "#ffda85", paper = "#fff2c4";
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
  let w, h, ratio, z, fit, cx, cy, map = false, previous, time = 0;
  let hits = [], finale = -1, radarTime = -1, festivalView;
  let flame = null;

  function flare(id) {
    flame = { pin: Art.sites[id].pin, age: 0 };
  }

  function celebration(dt) {
    if (!flame) return;
    flame.age += dt;
    const u = flame.age / 2.6;
    if (u >= 1) {
      flame = null;
      return;
    }
    const p = screen(flame.pin);
    const y = p.y - 42 * z;
    glow(p.x, y, 80 * z, "#ffbc37", .85 * (1 - u));
    if (Game.save.reduce) return;
    c.save();
    c.globalAlpha = 1 - u;
    c.strokeStyle = "#fff198";
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(p.x, p.y, 88 * z * Math.sqrt(u), 23 * z * Math.sqrt(u), 0, 0, 7);
    c.stroke();
    for (let i = 0; i < 38; i++) {
      const x = p.x + Math.sin(i * 7 + u) * (18 + i % 6 * 9) * z;
      const v = y - (115 + i % 9 * 15) * u * z + i % 7 * 7;
      c.fillStyle = i % 2 ? "#ffed82" : "#ff9f37";
      c.fillRect(x, v, 4, 6);
    }
    c.restore();
  }

  function constrain() {
    const halfX = w / z / 2, halfY = h / z / 2;
    cx = halfX * 2 >= W ? W / 2 : clamp(cx, halfX, W - halfX);
    cy = halfY * 2 >= H ? H / 2 : clamp(cy, halfY, H - halfY);
  }

  function center() {
    cx = Game.save.x;
    cy = Game.save.y;
    Game.follow = true;
    constrain();
  }

  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    c.imageSmoothingEnabled = false;
    fit = Math.min(w / W, h / H);
    z = map ? fit : Math.max(z || clamp(Math.min(w / 660, h / 395), 1.45, 2.6),
      w / W, h / H);
    if (cx == null) center();
    constrain();
  }

  function toggleMap() {
    if (!map) {
      previous = { cx, cy, z };
      z = fit;
      cx = W / 2;
      cy = H / 2;
    } else {
      ({ cx, cy, z } = previous);
      z = Math.max(z, w / W, h / H);
    }
    map = !map;
    constrain();
    hits = [];
  }

  const screen = p => ({ x: (p.x - cx) * z + w / 2, y: (p.y - cy) * z + h / 2 });
  const world = (x, y) => ({ x: (x - w / 2) / z + cx, y: (y - h / 2) / z + cy });

  function zoom(factor, x = w / 2, y = h / 2) {
    const p = world(x, y);
    z = clamp(z * factor, map ? fit : Math.max(0.72, w / W, h / H), Math.max(5, fit));
    cx = p.x - (x - w / 2) / z;
    cy = p.y - (y - h / 2) / z;
    constrain();
    if (!map) Game.follow = false;
  }

  function drag(dx, dy) {
    cx -= dx / z;
    cy -= dy / z;
    if (!map) Game.follow = false;
    constrain();
  }

  function glow(x, y, r, color, alpha = 1) {
    const gradient = c.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, "rgba(255,176,57,0)");
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = gradient;
    c.fillRect(x - r, y - r, r * 2, r * 2);
    c.restore();
  }

  function disk(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function marker(ctx, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = ink;
    ctx.fillRect(-r - 2, -r - 2, 2 * r + 4, 2 * r + 4);
    ctx.fillStyle = color;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }

  function trail() {
    if (!Game.path.length) return;
    const start = screen(Game.save);
    c.save();
    c.lineCap = c.lineJoin = "round";
    c.beginPath();
    c.moveTo(start.x, start.y);
    for (const q of Game.path) {
      const p = screen(q);
      c.lineTo(p.x, p.y);
    }
    c.strokeStyle = "#13283cee";
    c.lineWidth = map ? 6 : 9;
    c.stroke();
    c.strokeStyle = "#ed842b";
    c.lineWidth -= 3;
    c.stroke();
    c.save();
    let prior = Game.save;
    for (const q of Game.path) {
      const middle = Art.ground((q.x + prior.x) / 2, (q.y + prior.y) / 2);
      if (middle === 2 || middle === 3) {
        const a = screen(prior), b = screen(q);
        c.strokeStyle = middle === 2 ? "#00c8de" : "#008a88";
        const section = new Path2D();
        section.moveTo(a.x, a.y);
        section.lineTo(b.x, b.y);
        c.stroke(section);
      }
      prior = q;
    }
    c.restore();
    c.setLineDash([7, 7]);
    c.lineDashOffset = -time * 13;
    c.strokeStyle = "#ffffdb";
    c.lineWidth = map ? 2 : 3;
    c.stroke();
    c.restore();
    const end = screen(Game.path[Game.path.length - 1]);
    disk(c, end.x, end.y, 8, ink);
    disk(c, end.x, end.y, 6, gold);
    disk(c, end.x, end.y, 3, "#ac3927");
  }

  function traveller() {
    const p = Game.save, kind = Game.mode();
    const moving = Game.walking && !p.reduce;
    const tick = moving ? Math.floor(Game.stride) % 4 : 0;
    const side = Game.face < 0 ? 3 : 1;
    const size = Math.max(.75, .86 / z);
    c.save();
    c.translate(p.x, p.y);
    c.scale(size, size);
    c.fillStyle = "rgba(18,29,29,.38)";
    c.beginPath();
    c.ellipse(0, 0, kind === "hero" ? 16 : 29, 5, 0, 0, 7);
    c.fill();
    if (kind === "boat") {
      c.fillStyle = "#dcf4d9aa";
      for (let j = 0; j < 4; j++) {
        const offset = ((time * 10 + j * 5) % 20);
        c.fillRect(-Game.face * (offset + 8), j * 2 - 4, 4, 1);
      }
    }
    if (kind === "hero") {
      Art.sprite(c, "hero" + Game.direction + tick, 0, 0);
    } else if (kind === "deer") {
      Art.sprite(c, "stag" + side + tick, 0, 0);
      Art.sprite(c, "heroSeat" + side + tick, -4 * Game.face, -22 - tick % 2);
    } else {
      const y = Math.sin(time * 2);
      Art.sprite(c, Game.face < 0 ? "boatL" : "boatR", 0, y);
      Art.sprite(c, "heroSeat" + side + tick, -3 * Game.face, y - 9);
    }
    glow(Game.face * 12, kind === "deer" ? -34 : -12, 14, "#ffd069", .38);
    c.restore();
  }

  function scenery() {
    const low = world(0, 0), high = world(w, h);
    const props = Art.props.filter(p => p.x > low.x - 160 && p.x < high.x + 160 &&
      p.y > low.y - 160 && p.y < high.y + 230);
    if (!Game.save.riding) {
      const stag = Game.save.stag;
      props.push({ ...stag, key: "stag10", shadow: [18, 5], scale: .75 });
    }
    c.fillStyle = "#19362745";
    for (const p of props) {
      if (!p.shadow?.length) continue;
      c.beginPath();
      c.ellipse(p.x, p.y, p.shadow[0], p.shadow[1], 0, 0, Math.PI * 2);
      c.fill();
    }
    props.push(Game.save);
    props.sort((a, b) => a.y - b.y);
    for (const p of props) {
      if (p === Game.save) traveller();
      else {
        if (p.docked && Game.water() && Trails.distance(p, Game.save) < 50) continue;
        const u = Game.save.x - p.x + p.ox, v = Game.save.y - p.y + p.oy;
        const hides = p.y >= Game.save.y && u > -18 && u < p.w + 18 && v > 0 && v < p.h + 45;
        c.globalAlpha = hides ? .16 : 1;
        Art.sprite(c, p.key, p.x, p.y, 0, false, p.scale);
        if (p.x === 1650 && p.y === 469) {
          c.save();
          c.translate(p.x, p.y - 102);
          c.rotate(time * (Game.weather() === "rain" ? .95 : .39));
          Art.sprite(c, "sails", 0, 0);
          c.restore();
        }
        c.globalAlpha = 1;
      }
    }
  }

  function air() {
    const hour = Game.save.minutes % 1440 / 60;
    const sun = Math.cos((hour - 12) * Math.PI / 12);
    const dark = clamp(.28 - sun * .58, 0, .51);
    c.fillStyle = "rgba(13,22,61," + dark + ")";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(251,127,55," + Math.max(0, .18 - Math.abs(sun) * .54) + ")";
    c.fillRect(0, 0, w, h);
    const weather = Game.weather();
    if (weather === "rain") {
      c.fillStyle = "#25445338";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#e7fbff70";
      c.lineWidth = 1;
      c.beginPath();
      for (let i = 0; i < w * h / 4600; i++) {
        const x = (i * 89.13 + time * 95) % (w + 10) - 10;
        const y = (i * i * 17.39 + time * (405 + i % 7 * 28)) % (h + 20) - 20;
        c.moveTo(x, y);
        c.lineTo(x + 3, y + 13);
      }
      c.stroke();
    } else if (weather === "mist") {
      for (let i = 0; i < 8; i++) {
        const x = (i * 317 + time * 11) % (w + 700) - 350;
        glow(x, i * 137 % h, 390, "#dbe9df", .19);
      }
    } else {
      c.fillStyle = "#ffe5aeba";
      for (let i = 0; i < 25; i++) {
        const x = (i * 211 + time * 12) % w, y = (i * 89 + time * 8) % h;
        c.fillRect(x + Math.sin(i + time) * 9, y, 3, 2);
      }
    }
    const p = screen(Game.save);
    c.globalCompositeOperation = "screen";
    if (dark > .02) {
      for (const [x, y, r] of Art.lights) {
        const q = screen({ x, y });
        if (q.x < -r * z || q.x > w + r * z || q.y < -r * z || q.y > h + r * z) continue;
        const nearHero = Math.hypot(q.x - p.x, q.y - p.y + 18 * z) / z;
        const strength = dark * clamp((nearHero - 14) / 45, .3, 1);
        glow(q.x, q.y, r * z * .78, "#ff942c", strength * .96);
        glow(q.x, q.y, 4.5 * z, "#fff498", strength * .82);
      }
    }
    glow(p.x, p.y - 12 * z, z * 62, "#ffac42", .11 + dark * .23);
    for (const id of ["inn", ...Game.save.lit]) {
      const q = screen(Art.sites[id].pin || Art.sites[id]);
      glow(q.x, q.y, 43 * z, "#ffb534", .32 + dark * .12);
    }
    c.globalCompositeOperation = "source-over";
    const shade = c.createRadialGradient(w / 2, h / 2, h * .24, w / 2, h / 2, Math.hypot(w, h) / 2);
    shade.addColorStop(0, "#0b201b00");
    shade.addColorStop(1, "#091d2440");
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
    // Restore the ink contours after the night tint and additive lighting.
    if (dark > 0) {
      c.save();
      c.globalAlpha = dark * 1.14;
      trail();
      c.translate(w / 2 - cx * z, h / 2 - cy * z);
      c.scale(z, z);
      c.globalAlpha = dark * 1.58;
      traveller();
      c.restore();
    }
  }

  function ripples() {
    const corner = world(0, 0);
    c.save();
    c.lineWidth = 1.25;
    for (let x = Math.floor(corner.x / 68) * 68; x < corner.x + w / z; x += 68) {
      for (let y = Math.floor(corner.y / 57) * 57; y < corner.y + h / z; y += 57) {
        const seed = Math.sin(x * 4 + y * 13);
        const q = { x: x + seed * 23, y: y + seed * 15 };
        if (Art.ground(q.x, q.y) !== 2) continue;
        const p = screen(q);
        const t = (time * .31 + seed + 1) % 1;
        c.strokeStyle = "rgba(197,255,239," + .5 * Math.sin(t * Math.PI) + ")";
        c.beginPath();
        c.ellipse(p.x, p.y, (3 + t * 11) * z, (1 + t * 3) * z, 0, .3, 5.1);
        c.stroke();
      }
    }
    c.restore();
  }

  function sparks() {
    for (const bug of Game.flies()) {
      const p = screen(bug);
      if (p.x < 0 || p.y < 0 || p.x > w || p.y > h) continue;
      const y = p.y - (map ? 0 : 9 + Math.sin(time * 2 + bug.index) * 4);
      glow(p.x, y, 14, "#e2ff37");
      if (!map) Art.sprite(c, "spark", p.x, y + 5, 0, false, .62 * z);
      c.fillStyle = "#ffffba";
      c.fillRect(p.x - 1, y - 5, 2, 10);
      c.fillRect(p.x - 5, y - 1, 10, 2);
      hits.push({ x: p.x - 13, y: y - 13, w: 26, h: 26, point: bug });
    }
  }

  function labels() {
    const focus = Game.target || Game.next();
    const small = w < 670;
    const size = small ? 13 : 15;
    const compact = small || h <= 480;
    const top = map ? 81 : compact ? 169 : 33;
    const bottom = h - (map ? 75 : compact ? 144 : 155);
    const hero = screen(Game.save);
    const places = Art.ids.map(Game.site);
    if (focus && !Art.ids.includes(focus.id)) places.push(focus);
    places.sort((a, b) => Number(b.id === focus?.id) - Number(a.id === focus?.id));
    c.font = "bold " + size + "px Georgia,serif";
    c.textBaseline = "middle";
    for (const place of places) {
      const active = !!focus && focus.id === place.id;
      const p = screen(place.pin || place);
      const d = Math.round(Trails.distance(place, Game.save));
      const label = (place.id ? tr(place.id) + "  " : "") + d + " m";
      const width = Math.ceil(c.measureText(label).width) + 27;
      const margin = width / 2 + 9;
      const left = margin, right = w - margin;
      const out = p.x < left || p.x > right || p.y < top || p.y > bottom;
      const color = Game.save.lit.includes(place.id) ? "#ff8651" : active ? gold : paper;
      if (!out || map) {
        marker(c, p.x, p.y, active ? 6 : 4, color);
        hits.push({ x: p.x - 11, y: p.y - 12, w: 22, h: 24, point: place });
      }
      if (out && !active && !map) continue;
      let x = clamp(p.x, left, right);
      const roof = place.roof || 40;
      let y = clamp(p.y - (map ? 23 : roof * z + 14), top, Math.max(top, bottom));
      if (!map) {
        if (!compact && (x < margin + 222 || x > w - margin - 243)) y = Math.max(y, 91);
        if (w <= 935 && !compact) y = Math.max(y, 192);
        if (Math.abs(x - hero.x) < margin + 45 && y > hero.y - 62 * z - 18 && y < hero.y + 38) {
          y = hero.y - 62 * z - 24 >= top ? hero.y - 62 * z - 24 : hero.y + 48;
        }
        if (!compact && x > w - margin - 182) y = Math.min(y, h - 194);
      }
      if (map && !active && (p.x < 0 || p.x > w || p.y < 0 || p.y > h)) continue;
      const box = { x: x - width / 2, y: y - 14, w: width, h: 28, point: place };
      const overlaps = () => hits.some(b => b.w > 28 &&
        Math.abs(b.y - box.y) < 32 && b.x < box.x + width + 4 && box.x < b.x + b.w + 4);
      if (overlaps()) {
        box.y += 34;
        if (overlaps() || box.y > bottom) continue;
        y += 34;
      }
      hits.push(box);
      c.fillStyle = active ? "#172a2af5" : "#142d2de0";
      c.strokeStyle = active ? gold : "#d7bd83ab";
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(box.x, box.y, width, 28, 7);
      c.fill();
      c.stroke();
      c.fillStyle = color;
      c.textAlign = "center";
      c.fillText(label, x, y + 1);
      if (out && active && !map) {
        c.save();
        c.translate(x, y);
        const a = Math.atan2(p.y - y, p.x - x);
        c.rotate(a);
        const edge = Math.min(width / 2 / Math.abs(Math.cos(a)), 14 / Math.abs(Math.sin(a)));
        c.beginPath();
        c.moveTo(edge + 9, 0);
        c.lineTo(edge, -5);
        c.lineTo(edge, 5);
        c.fill();
        c.restore();
      }
    }
  }

  function compass() {
    const scale = 320 / 645;
    mini.setTransform(scale, 0, 0, scale, 160 - Game.save.x * scale, 160 - Game.save.y * scale);
    mini.fillStyle = ink;
    mini.fillRect(-400, -400, W + 800, H + 800);
    mini.drawImage(Art.images.mini || Art.images.world, 0, 0, W, H);
    mini.strokeStyle = gold;
    mini.lineWidth = 8;
    mini.beginPath();
    mini.moveTo(Game.save.x, Game.save.y);
    for (const p of Game.path) mini.lineTo(p.x, p.y);
    mini.stroke();
    for (const id of Art.ids) {
      const p = Art.sites[id];
      marker(mini, p.x, p.y, 13, Game.save.lit.includes(id) ? "#ff7851" : paper);
    }
    disk(mini, Game.save.x, Game.save.y, 25, ink);
    disk(mini, Game.save.x, Game.save.y, 20, paper);
    disk(mini, Game.save.x, Game.save.y, 13, "#bd402c");
  }

  function festival() {
    const t = Game.save.reduce ? 9 : time - finale;
    c.fillStyle = "#0c183c63";
    c.fillRect(0, 0, w, h);
    // Keep the paper cups on the river as the current passes beneath the bridges.
    for (let i = 0; i < 144; i++) {
      const x = cx - w / z / 2 + (i * 93.7 + t * 7) % (w / z);
      const y = cy - h / z / 2 + (i * i * 13.6) % (h / z) + 2 * Math.sin(t + i);
      if (Art.ground(x, y) !== 2) continue;
      const p = screen({ x, y });
      glow(p.x, p.y, 28, "#ffa323", .86);
      c.fillStyle = "#f57f3e";
      c.fillRect(p.x - 7, p.y - 5, 14, 6);
      c.fillStyle = "#fff6ad";
      c.fillRect(p.x - 3, p.y - 10, 6, 7);
      c.fillStyle = "#ffc367ac";
      for (let j = 0; j < 4; j++) {
        c.fillRect(p.x - 4 + Math.sin(time * 3 + i + j) * 3, p.y + 4 + j * 3, 8 - j, 1);
      }
    }
    for (let i = 0; i < 60; i++) {
      if (i > t * 10) break;
      const a = (i * 71.7 + t * 22) % (h + 80);
      const x = (i * 147.11 + Math.sin(i + t * .4) * 14 + w) % w;
      const y = h + 40 - a;
      const r = 3 + i % 5;
      glow(x, y, r * 6, "#ff8b25", .75);
      c.fillStyle = "#ef6828";
      c.fillRect(x - r, y - r, r * 2, r * 2);
      c.fillStyle = "#fff49c";
      c.fillRect(x - r * .6, y - r * .8, r * 1.2, r * 1.4);
      c.fillStyle = "#713529";
      c.fillRect(x - r, y + r, 2 * r, 2);
    }
  }

  function draw(dt, ending) {
    if (!Game.save.reduce) time += dt;
    if (ending && finale < 0) {
      festivalView = { cx, cy, z };
      finale = time;
    }
    if (ending) {
      const progress = Game.save.reduce ? 1 : Math.min(1, (time - finale) / 3);
      const ease = progress * progress * (3 - 2 * progress);
      cx = festivalView.cx + (Art.start.x - festivalView.cx) * ease;
      cy = festivalView.cy + (Art.start.y + 95 - festivalView.cy) * ease;
      z = festivalView.z + (Math.max(1, w / W, h / H, h / 590) - festivalView.z) * ease;
      constrain();
    } else if (finale >= 0) {
      ({ cx, cy, z } = festivalView);
      finale = -1;
    } else if (Game.follow && !map) center();
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.fillStyle = ink;
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(w / 2 - cx * z, h / 2 - cy * z);
    c.scale(z, z);
    c.drawImage(map ? Art.images.mini : Art.images.world, 0, 0, W, H);
    c.restore();
    trail();
    if (!map) {
      ripples();
      c.save();
      c.translate(w / 2 - cx * z, h / 2 - cy * z);
      c.scale(z, z);
      scenery();
      c.restore();
      air();
      celebration(dt);
    } else {
      const p = screen(Game.save);
      disk(c, p.x, p.y, 10, paper);
      disk(c, p.x, p.y, 7, "#c43c29");
    }
    hits = [];
    if (ending) {
      festival();
    } else {
      finale = -1;
      sparks();
      labels();
    }
    radarTime -= dt;
    if (!map && radarTime <= 0) {
      compass();
      radarTime = .11;
    }
  }

  function pick(x, y) {
    const hit = hits.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (hit) return hit.point;
    const q = world(x, y);
    for (const id of Art.ids) {
      const site = Game.site(id);
      const building = Art.props.find(p => p.key === site.key &&
        p.x === site.pin.x && p.y === site.pin.y);
      if (building && q.x >= building.x - building.ox && q.x < building.x - building.ox + building.w &&
        q.y >= building.y - building.oy && q.y < building.y - building.oy + building.h) return site;
    }
    return q;
  }

  return { resize, draw, toggleMap, center, drag, zoom, pick, flare, get map() { return map; } };
})();
