"use strict";

(() => {
  const canvas = document.getElementById("world");
  const stick = document.getElementById("stick");
  const keys = new Set(), pointers = new Map();
  const actions = {
    KeyQ: "journal", KeyE: "use", KeyR: "ride", KeyB: "sail", KeyM: "map", KeyT: "time"
  };
  let pad = null, ax = 0, ay = 0, last = 0, hud = 0;

  function clearPad() {
    pad = null;
    ax = ay = 0;
    stick.firstElementChild.style.transform = "";
  }

  function clearInput() {
    keys.clear();
    pointers.clear();
    clearPad();
  }

  function keydown(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.code === "Tab" && UI.page && !["ending", "map"].includes(UI.page)) {
      const buttons = [...document.querySelectorAll("#panel button")];
      const i = buttons.indexOf(document.activeElement);
      buttons[(i + buttons.length + (e.shiftKey ? -1 : 1)) % buttons.length].focus();
      e.preventDefault();
      return;
    }
    if (e.code === "Escape") {
      if (!e.repeat) {
        if (UI.page) UI.act("close");
        else if (!Game.follow) Paint.center();
        else UI.show("pause");
      }
      clearInput();
      return;
    }
    const action = actions[e.code];
    if (action) {
      e.preventDefault();
      if (e.repeat) return;
      if (!UI.page || UI.page === action) UI.act(action);
      if (UI.page) clearInput();
      return;
    }
    if (UI.page && !Paint.map) return;
    if (/^(Key[WASD]|Arrow(Up|Left|Down|Right)|Shift(Left|Right))$/.test(e.code)) {
      e.preventDefault();
      keys.add(e.code);
    }
  }

  function padMove(e) {
    if (e.pointerId !== pad) return;
    const r = stick.getBoundingClientRect();
    const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
    const norm = Math.max(32, Math.hypot(x, y));
    ax = x / norm;
    ay = y / norm;
    stick.firstElementChild.style.transform = "translate(" + ax * 29 + "px," + ay * 29 + "px)";
  }

  function begin(e) {
    if (e.button !== 0 || UI.page && !Paint.map) return;
    canvas.setPointerCapture(e.pointerId);
    const x = e.clientX, y = e.clientY;
    pointers.set(e.pointerId, { x, y, startX: x, startY: y, moved: false });
    if (pointers.size > 1) for (const p of pointers.values()) p.moved = true;
  }

  function slide(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const x = e.clientX, y = e.clientY;
    if (Math.hypot(x - p.startX, y - p.startY) > 5) p.moved = true;
    if (!p.moved) return;
    if (pointers.size === 2) {
      const q = [...pointers.values()].find(other => other !== p);
      const d = Trails.distance(p, q);
      if (d > 8) Paint.zoom(Trails.distance({ x, y }, q) / d, (x + q.x) / 2, (y + q.y) / 2);
    } else Paint.drag(x - p.x, y - p.y);
    p.x = x;
    p.y = y;
  }

  function release(e) {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (!p || p.moved || UI.page && !Paint.map) return;
    UI.go(Paint.pick(e.clientX, e.clientY));
  }

  function bind() {
    window.addEventListener("resize", Paint.resize);
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", e => keys.delete(e.code));
    window.addEventListener("blur", clearInput);
    window.addEventListener("pagehide", Game.write);
    document.addEventListener("visibilitychange", () => {
      clearInput();
      if (document.hidden) {
        Game.write();
        if (!UI.page) UI.show("pause");
      }
    });
    document.addEventListener("click", e => {
      const b = e.target.closest("[data-action]");
      if (b) {
        UI.act(b.dataset.action, b.dataset.value);
        if (UI.page) clearInput();
        else canvas.focus({ preventScroll: true });
      } else if (e.target.id === "curtain") UI.show();
    });
    canvas.addEventListener("contextmenu", e => {
      e.preventDefault();
      clearInput();
      Game.stop();
    });
    canvas.addEventListener("wheel", e => {
      e.preventDefault();
      Paint.zoom(Math.exp(Math.max(-.35, Math.min(.35, -e.deltaY * .0015))), e.clientX, e.clientY);
    }, { passive: false });
    canvas.addEventListener("pointerdown", begin);
    canvas.addEventListener("pointermove", slide);
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("lostpointercapture", e => pointers.delete(e.pointerId));
    stick.addEventListener("pointerdown", e => {
      if (pad !== null) return;
      pad = e.pointerId;
      stick.setPointerCapture(pad);
      padMove(e);
    });
    stick.addEventListener("pointermove", padMove);
    stick.addEventListener("lostpointercapture", e => {
      if (e.pointerId === pad) clearPad();
    });
  }

  function frame(now) {
    const dt = Math.min(.06, (now - last) / 1000);
    last = now;
    const held = (a, b) => Number(keys.has(a) || keys.has(b));
    const x = held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft") + ax;
    const y = held("KeyS", "ArrowDown") - held("KeyW", "ArrowUp") + ay;
    if (Paint.map && (x || y)) Paint.drag(-x * dt * 400, -y * dt * 400);
    if (!UI.page) {
      Game.update(dt, x, y, held("ShiftLeft", "ShiftRight"));
      if (now >= hud) {
        UI.update(now);
        hud = now + 90;
      }
    }
    Paint.draw(!UI.page || UI.page === "ending" ? dt : 0, UI.page === "ending");
    requestAnimationFrame(frame);
  }

  async function boot() {
    await Art.load(Landscape.read(window.ValeArtwork));
    Trails.init();
    Game.start();
    Paint.resize();
    UI.translate();
    UI.update(0);
    bind();
    document.getElementById("loading").hidden = true;
    canvas.focus();
    requestAnimationFrame(frame);
  }

  boot().catch(error => {
    document.getElementById("loading").textContent = "Lantern Vale · " + error.message;
    console.error(error);
  });
})();
