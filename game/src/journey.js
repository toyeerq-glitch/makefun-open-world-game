"use strict";

const Game = (() => {
  const lamps = Art.ids.slice(1, 6);
  const key = "lantern-vale.traveller.v1";
  const { distance } = Trails;
  let save, persistent = true, target = null, path = [], walking = false;
  let face = 1, direction = 0, stride = 0, elapsed = 0, lastWrite = 0, running = false;
  let follow = true, arranged = false;
  const notes = [];
  const water = () => Art.ground(save.x, save.y) === 2;
  const full = () => save.lit.length === lamps.length;
  const mode = () => water() ? "boat" : save.riding ? "deer" : "hero";
  const weather = () => ["clear", "mist", "clear", "rain", "clear", "rain", "mist"]
    [Math.floor(save.minutes / 180) % 7];

  function start() {
    const { x, y } = Art.start;
    save = {
      x, y, stag: { ...Art.stag }, minutes: 505, zh: false, riding: false,
      reduce: matchMedia("(prefers-reduced-motion: reduce)").matches,
      lit: [], seen: ["inn"], caught: [], reward: false, festival: false, dials: {}
    };
    try {
      const s = JSON.parse(localStorage.getItem(key));
      if (s && typeof s === "object") {
        for (const name of ["zh", "riding", "reduce", "reward", "festival"]) {
          if (typeof s[name] === "boolean") save[name] = s[name];
        }
        if (Number.isFinite(s.minutes) && s.minutes >= 0) save.minutes = s.minutes;
        if (s.stag && Art.ground(s.stag.x, s.stag.y)) save.stag = s.stag;
        if (Number.isFinite(s.x) && Number.isFinite(s.y) && Art.ground(s.x, s.y)) {
          save.x = s.x;
          save.y = s.y;
        }
        const subset = (values, allowed) =>
          allowed.filter(id => Array.isArray(values) && values.includes(id));
        save.lit = subset(s.lit, lamps);
        save.seen = subset(s.seen, Art.ids);
        save.caught = subset(s.caught, Art.flies.map((_, i) => i)).slice(0, 12);
        save.reward &&= save.caught.length === 12;
        save.festival &&= full();
        for (const id of lamps) {
          const row = s.dials?.[id];
          if (Array.isArray(row) && row.length === 3 &&
            row.every(v => Number.isInteger(v) && v >= 0 && v <= 3)) save.dials[id] = row;
        }
      }
    } catch {
      persistent = false;
    }
    guide();
    write();
  }

  function write() {
    lastWrite = elapsed;
    try {
      localStorage.setItem(key, JSON.stringify(save));
      persistent = true;
    } catch {
      persistent = false;
    }
  }

  function notify(text) {
    notes.push(text);
    if (notes.length > 3) notes.shift();
  }

  function flies() {
    if (save.caught.length >= 12) return [];
    return Art.flies.map((p, i) => ({ x: p.x, y: p.y, index: i, id: "fly" }))
      .filter(p => !save.caught.includes(p.index));
  }

  function nearest(list) {
    return list.reduce((a, b) => !a || distance(save, a) > distance(save, b) ? b : a, null);
  }

  function site(id) {
    return { ...Art.sites[id], id };
  }

  function next() {
    if (!full()) return nearest(lamps.filter(id => !save.lit.includes(id)).map(site));
    if (!save.festival) return site("inn");
    if (!save.reward) return nearest(flies()) || site("fair");
    return null;
  }

  function stop() {
    follow = true;
    target = null;
    path = [];
    arranged = false;
    walking = false;
  }

  function plan(p, preview = false) {
    stop();
    if (!p) return false;
    path = Trails.find(save, p);
    if (!path.length) {
      notify(tr("blocked"));
      return false;
    }
    target = p.id ? p : path[path.length - 1];
    arranged = preview;
    return true;
  }

  function guide() {
    plan(next(), true);
  }

  function local() {
    const nearby = Art.ids.map(site).filter(p => distance(save, p) <= (p.radius || 29));
    const bug = nearest(flies());
    if (bug && distance(save, bug) <= 18) nearby.push(bug);
    return nearby.find(p => target?.id === p.id && target.index === p.index)
      || nearest(nearby);
  }

  function action(p) {
    if (!p) return path.length ? (arranged ? "route" : "stop") : "journal";
    if (p.id === "fly") return "catch";
    if (p.id === "fair" && !save.reward && save.caught.length === 12) return "gift";
    if (p.id === "inn" && full()) return save.festival ? "replay" : "release";
    if (lamps.includes(p.id) && !save.lit.includes(p.id)) return "light";
    return "inspect";
  }

  function interact(p) {
    const name = action(p);
    if (name === "route") {
      arranged = false;
      follow = true;
    }
    if (name === "stop") stop();
    if (name === "catch") {
      save.caught.push(p.index);
      notify(tr("fireflies") + "  " + save.caught.length + " / 12");
      if (save.caught.length === 12) plan(site("fair"), true);
      else plan(nearest(flies()), true);
    }
    if (name === "gift") {
      save.reward = true;
      notify(tr("reward"));
      guide();
    }
    if (name === "release" || name === "replay") {
      stop();
      save.festival = true;
      save.minutes += (1215 - save.minutes % 1440 + 1440) % 1440;
    }
    write();
    return name;
  }

  // Triangular coupling lets every configuration be solved from left to right.
  function puzzle(id) {
    const i = lamps.indexOf(id);
    const goal = [i % 4, (i * 3 + 1) % 4, (i * i + i + 2) % 4];
    const row = save.dials[id] ||= goal.map((v, j) => (v + 1 + (i + j) % 3) % 4);
    return { goal, row, first: row.findIndex((v, j) => goal[j] !== v) };
  }

  function turn(id, i) {
    const { row } = puzzle(id);
    row[i] = (row[i] + 1) % 4;
    if (i < 2) row[i + 1] = (row[i + 1] + 1) % 4;
    write();
  }

  function kindle(id) {
    if (puzzle(id).first >= 0 || save.lit.includes(id)) return;
    save.lit.push(id);
    notify(tr(id) + "  ·  " + tr("lit") + "  " + save.lit.length + "/5");
    guide();
    write();
  }

  function ride() {
    if (water()) return notify(tr("dry"));
    save.riding = !save.riding;
    if (!save.riding) {
      const q = { x: save.x - face * 37, y: save.y + 12 };
      save.stag = Trails.clear(save, q, false) ? q : { x: save.x, y: save.y };
    }
    write();
  }

  function sail() {
    const q = Trails.shore(save);
    if (!q) return notify(tr("bank"));
    stop();
    move(q);
    write();
  }

  function move(q) {
    const wet = water();
    const d = distance(save, q);
    if (Math.abs(q.x - save.x) > 0.01) face = Math.sign(q.x - save.x);
    if (d > .01) direction = Math.abs(q.y - save.y) > Math.abs(q.x - save.x)
      ? (q.y > save.y ? 0 : 2) : (face === 1 ? 1 : 3);
    stride += d / 6;
    save.x = q.x;
    save.y = q.y;
    walking = true;
    if (wet !== water()) notify(tr(wet ? "land" : "sail"));
  }

  function update(dt, dx, dy, shift) {
    elapsed += dt;
    save.minutes += dt * 2;
    walking = false;
    const speed = water() ? 78 : save.riding ? (save.reward ? 130 : 100) : 53;
    let budget = dt * speed * (running || shift ? 1.55 : 1);
    if (dx || dy) {
      stop();
      const norm = Math.max(1, Math.hypot(dx, dy));
      const x = save.x + dx * budget / norm, y = save.y + dy * budget / norm;
      for (const q of [{ x, y }, { x, y: save.y }, { x: save.x, y }]) {
        if (distance(save, q) && Trails.clear(save, q, false)) {
          move(q);
          break;
        }
      }
    } else if (!arranged && path.length) {
      while (budget > 0 && path.length) {
        const q = path[0], d = distance(save, q);
        if (d <= budget) {
          move(path.shift());
          budget -= d;
        } else {
          move({ x: save.x + (q.x - save.x) * budget / d,
            y: save.y + (q.y - save.y) * budget / d });
          break;
        }
      }
      if (!path.length) {
        target = null;
        write();
      }
    }
    for (const id of Art.ids) {
      if (!save.seen.includes(id) && distance(save, site(id)) <= (site(id).radius || 29) + 16) {
        save.seen.push(id);
        notify(tr("found") + "  ·  " + tr(id));
        write();
      }
    }
    if (elapsed - lastWrite > 4) write();
  }

  function rest(home) {
    if (home) {
      stop();
      save.x = Art.sites.inn.x;
      save.y = Art.sites.inn.y;
      guide();
    }
    save.minutes += 360;
    write();
  }

  return {
    start, write, site, flies, mode, local, action, interact, turn, puzzle, kindle,
    next, guide, plan, stop, update, rest, water, ride, sail, weather, lamps, full,
    notes, notify, nearest, key,
    get save() { return save; },
    get persistent() { return persistent; },
    get path() { return path; },
    get target() { return target; },
    get preview() { return arranged; },
    get walking() { return walking; },
    get face() { return face; },
    get direction() { return direction; },
    get stride() { return stride; },
    get running() { return running; },
    set running(v) { running = v; },
    get follow() { return follow; },
    set follow(v) { follow = v; }
  };
})();
