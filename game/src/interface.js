"use strict";

const UI = (() => {
  const el = id => document.getElementById(id);
  const text = (node, value) => {
    if (node.textContent !== value) node.textContent = value;
  };
  const content = el("content");
  let page = "", place = "", until = 0, tip = false;
  const arrows = ["↑", "→", "↓", "←"];
  const seals = ["柳", "鐘", "風", "月", "蓮", "松", "果"];

  function add(tag, value, parent = content, cls = "") {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = value;
    parent.append(node);
    return node;
  }

  function button(action, label, parent, cls, value) {
    const b = add("button", label, parent, cls);
    b.dataset.action = action;
    if (value != null) b.dataset.value = value;
    return b;
  }

  function translate() {
    document.documentElement.lang = Game.save.zh ? "zh-CN" : "en";
    for (const node of document.querySelectorAll("[data-word]")) text(node, tr(node.dataset.word));
    for (const b of document.querySelectorAll("button[data-action]")) {
      const name = tr(b.dataset.action);
      b.setAttribute("aria-label", name);
      b.title = name;
    }
    text(document.querySelector("#options [data-action=language]"), tr("language"));
    text(el("legend"), tr("legend"));
    Game.notes.length = 0;
    el("toast").classList.remove("visible");
    until = 0;
  }

  function tally() {
    return "  " + Game.save.lit.length + "/5   ·   " + tr("fireflies") +
      "  " + Game.save.caught.length + "/12";
  }

  function journal() {
    const s = Game.save;
    add("h2", tr("chapter") + tally());
    add("p", tr(Game.full() ? s.festival ? "explore" : "return" : "guide"));
    if (s.reward) add("p", tr("reward"), content, "accent");
    else if (s.caught.length < 12) button("seek", tr("seek"));
    else button("go", tr("gift") + " · " + tr("fair"), content, "primary", "fair");
    add("h2", tr("stamps") + "  " + s.seen.length + "/7");
    Art.ids.forEach((id, i) => {
      const known = s.seen.includes(id);
      const row = add("article", "");
      add("b", known ? seals[i] : "·", row, "seal" + (known ? "" : " blank"));
      const prose = add("div", "", row);
      add("strong", tr(id) + (s.lit.includes(id) ? "  ✦ " + tr("lit") : ""), prose);
      add("p", tr(known ? id + "Lore" : "unknown"), prose);
      button("go", tr("route"), row, "", id);
    });
  }

  function dial() {
    const { goal, row, first } = Game.puzzle(place);
    add("p", tr("puzzle"));
    add("small", tr("carving"));
    const carving = add("div", "", content, "dials");
    const rings = add("div", "", content, "dials");
    row.forEach((v, i) => {
      add("b", arrows[goal[i]], carving);
      const b = button("turn", arrows[v], rings,
        goal[i] === v ? "aligned" : tip && first === i ? "primary" : "", i);
      b.setAttribute("aria-label", tr("turn") + " " + (i + 1) + " " + arrows[v]);
    });
    if (first < 0) {
      add("p", tr("spark"), content, "accent");
      button("kindle", tr("light"), content, "primary");
    } else button("hint", tr("hint"));
  }

  function pause() {
    add("p", tr("keys"));
    add("p", tr("touch"));
    button("motion", tr("motion") + " · " + tr(Game.save.reduce ? "on" : "off"));
    button("time", tr("time"));
    button("home", tr("home"));
    add("p", tr(Game.persistent ? "saved" : "memory"), content, "accent");
    button("reset", tr("reset"));
    button("close", tr("continue"), content, "primary");
  }

  function render() {
    const scroll = content.scrollTop;
    content.replaceChildren();
    text(el("title"), tr(place || page));
    if (page === "journal") journal();
    if (page === "pause") pause();
    if (page === "light") dial();
    if (page === "inspect") {
      add("p", tr(place + "Lore"));
      if (place === "fair") {
        add("h2", tr("fireflies") + "  " + Game.save.caught.length + "/12");
        if (!Game.save.reward) button("seek", tr("seek"), content, "primary");
        else add("p", tr("reward"));
      } else if (place === "inn") button("time", tr("time"));
      button("journal", tr("journal"));
    }
    if (page === "confirm") {
      button("close", tr("close"));
      button("erase", tr("reset"), content, "primary");
    }
    content.scrollTop = scroll;
  }

  function show(name = "", id = "") {
    if (Paint.map !== (name === "map")) Paint.toggleMap();
    page = name;
    place = id;
    tip = false;
    const modal = !!name && !["map", "ending"].includes(name);
    el("curtain").hidden = !modal;
    el("ending").hidden = name !== "ending";
    el("hud").hidden = el("tools").hidden = !!name;
    el("mapbar").hidden = el("legend").hidden = name !== "map";
    el("toast").hidden = !!name;
    if (modal) {
      render();
      content.scrollTop = 0;
      el("panel").querySelector("button").focus();
    } else el("world").focus({ preventScroll: true });
  }

  function go(point) {
    if (Game.plan(point)) show();
    else if (page) show();
  }

  function use() {
    const nearby = Game.local();
    const result = Game.interact(nearby);
    if (result === "light" || result === "inspect") show(result, nearby.id);
    if (result === "journal") show(result);
    if (result === "release" || result === "replay") show("ending");
  }

  function act(name, value) {
    switch (name) {
      case "close":
        if (page === "ending") Game.guide();
        show();
        break;
      case "journal": case "map": case "pause":
        show(page === name ? "" : name);
        break;
      case "language":
        Game.save.zh = !Game.save.zh;
        translate();
        Game.write();
        break;
      case "motion":
        Game.save.reduce = !Game.save.reduce;
        Game.write();
        render();
        break;
      case "time": case "home": Game.rest(name === "home"); show(); break;
      case "go": go(Game.site(value)); break;
      case "seek": go(Game.nearest(Game.flies())); break;
      case "run": Game.running = !Game.running; break;
      case "ride": Game.ride(); break;
      case "sail": Game.sail(); break;
      case "use": use(); break;
      case "plus": Paint.zoom(1.35); break;
      case "minus": Paint.zoom(1 / 1.35); break;
      case "center":
        if (Paint.map) Paint.zoom(2);
        Paint.center();
        break;
      case "turn":
        Game.turn(place, Number(value));
        tip = false;
        render();
        content.querySelectorAll(".dials button")[Number(value)].focus({ preventScroll: true });
        break;
      case "hint": tip = true; render(); break;
      case "kindle": Game.kindle(place); Paint.flare(place); show(); break;
      case "reset": show("confirm"); break;
      case "erase":
        try { localStorage.removeItem(Game.key); } catch {}
        Game.start();
        translate();
        show();
        Paint.center();
        break;
    }
  }

  function objective(goal) {
    if (!goal?.id) return tr("explore");
    const id = goal.id, name = tr(id);
    if (Game.lamps.includes(id) && !Game.save.lit.includes(id)) {
      return Game.save.zh ? "点亮" + name + "的灯" : "Light the lantern at " + name;
    }
    if (id === "inn" && Game.full()) return tr("return");
    if (id === "fly") return tr("catch");
    if (id === "fair" && Game.save.caught.length === 12) return tr("gift");
    return tr("route") + " · " + name;
  }

  function update(now) {
    const s = Game.save, goal = Game.target || Game.next();
    const compact = window.innerWidth <= 670;
    text(el("chapter"), compact ? "◆ " + s.lit.length + "/5    ✦ " + s.caught.length + "/12" :
      tr("chapter") + tally());
    text(el("goal"), objective(goal));
    const active = Game.path.length && !Game.preview;
    text(el("details"), tr("stamps") + "  " + s.seen.length + "/7" +
      (goal ? "   ·   " + Math.round(Trails.distance(s, goal)) + " m" : ""));
    const time = Math.floor(s.minutes) % 1440;
    const pad = n => String(n).padStart(2, "0");
    text(el("clock"), pad(Math.floor(time / 60)) + ":" + pad(time % 60) + "  ·  " + tr(Game.weather()));
    const nearby = Game.local();
    const name = tr(Game.action(nearby));
    el("use").hidden = Game.action(nearby) === "journal";
    text(el("use").lastElementChild, name);
    el("use").setAttribute("aria-label", name);
    el("use").classList.toggle("ready", !!nearby);
    text(el("hint"), active ? tr("nav") : tr("move"));
    for (const button of el("travel").children) {
      const a = button.dataset.action;
      const on = a === "run" && Game.running || a === "ride" && Game.mode() === "deer"
        || a === "sail" && Game.water();
      button.classList.toggle("active", on);
      if (a === "ride" || a === "sail") {
        button.title = tr(on ? a === "ride" ? "dismount" : "land" : a);
        button.setAttribute("aria-label", button.title);
      }
    }
    if (now >= until) {
      const message = Game.notes.shift();
      el("toast").classList.toggle("visible", !!message);
      if (message) {
        text(el("toast"), message);
        until = now + 2150;
      }
    }
    document.body.classList.toggle("still", s.reduce);
  }

  return { show, act, go, update, translate, get page() { return page; } };
})();
