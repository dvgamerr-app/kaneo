// Copied from nimbus-markdown content/mermaid.js: fullscreen and zoom controls. Kaneo changes: the labels come
// from the plugin translations, fullscreen does not write the address (the router owns it) and moves the diagram
// to <body>, so a transformed sheet or dialog around the editor cannot trap its position: fixed
import { icon } from "./icons.js";
import { motion } from "./motion.js";

// mouse wheels send one large delta per notch (line mode in firefox); touchpads stream small
// or horizontal deltas. once a gesture looks like a touchpad, keep it until the stream pauses
var lastTrackpad = -Infinity;
var trackpad = (e) => {
  if (e.deltaMode !== 0) return false;
  if (
    e.deltaX !== 0 ||
    Math.abs(e.deltaY) < 30 ||
    e.timeStamp - lastTrackpad < 150
  ) {
    lastTrackpad = e.timeStamp;
    return true;
  }
  return false;
};

// fullscreen fills the browser viewport only, not the screen
export const setFullscreen = (pre, active) => {
  if (active === pre.classList.contains("mmd-fullscreen")) return;
  if (active) {
    pre._mmdHome = pre.parentNode;
    document.body.appendChild(pre);
  } else if (pre._mmdHome) {
    pre._mmdHome.isConnected ? pre._mmdHome.appendChild(pre) : pre.remove();
    pre._mmdHome = null;
  }
  pre.classList.toggle("mmd-fullscreen", active);
  document.documentElement.classList.toggle(
    "_mmd-fullscreen",
    !!document.querySelector("pre.mmd-fullscreen"),
  );
  pre._mmdFullscreen && pre._mmdFullscreen();
};

// keys go to the fullscreen diagram first: window capture runs before the dialogs around the editor see escape
window.addEventListener(
  "keydown",
  (e) => {
    var pre = document.querySelector("pre.mmd-fullscreen");
    if (!pre || e.ctrlKey || e.metaKey || e.altKey) return;
    var done = pre._mmdKey && pre._mmdKey(e);
    if (!done && e.key === "Escape") done = (setFullscreen(pre, false), true);
    if (!done) return;
    e.preventDefault();
    e.stopPropagation();
  },
  true,
);

// fullscreen + zoom controls; zoom/move only work in fullscreen, inline the diagram is static
// mouse: wheel zoom, drag move | touchpad: pinch zoom, two-finger move | touch: pinch zoom, drag move
// Kaneo: actions are the editor's own buttons (copy, show source), shown inline beside fullscreen. Inline needs
// nothing else, so the zoom controls, the player, the node card and panzoom are built the first time the diagram
// goes fullscreen: a page of diagrams keeps a few buttons each instead of every control
export const toolbar = (pre, createPanzoom, labels, actions = []) => {
  // every render builds a new set of controls: drop the previous set, its listeners and its panzoom
  pre._mmdDispose && pre._mmdDispose();
  var abort = new AbortController();
  var signal = abort.signal;
  var panzoom = null;
  var moves_ = null;
  pre._mmdDispose = () => {
    abort.abort();
    panzoom && panzoom.destroy();
    moves_ && moves_.dispose();
    pre
      .querySelectorAll(
        ":scope > .mmd-toolbar, :scope > .mmd-player, :scope > .mmd-card",
      )
      .forEach((el) => el.remove());
  };

  var bar = document.createElement("div");
  bar.className = "mmd-toolbar";
  var button = (name, title, onclick, into = bar) => {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.title = title;
    btn.setAttribute("aria-label", title);
    btn.dataset.action = name;
    btn.innerHTML = icon(name);
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      onclick(btn);
    });
    into.appendChild(btn);
    return btn;
  };
  var active = () => pre.classList.contains("mmd-fullscreen");
  // Kaneo: fullscreen first, then the editor's copy and show-source, so show-source sits where the code block
  // toolbar keeps its draw-again button and the two swap in place
  var full = button("fullscreen", labels.fullscreen, () =>
    setFullscreen(pre, !active()),
  );
  actions.forEach((action) => {
    var btn = button(action.id, action.label, async () => {
      if (action.id === "source") setFullscreen(pre, false);
      await action.run();
      if (action.id !== "copy") return;
      btn.innerHTML = icon("check");
      setTimeout(() => (btn.innerHTML = icon("copy")), 1200);
    });
    btn.dataset.host = "";
  });
  bar.addEventListener("pointerdown", (e) => e.stopPropagation());
  pre.appendChild(bar);

  var code = pre.querySelector(":scope > code.mermaid");
  var svg = code.querySelector("svg");
  var level = null;

  // everything fullscreen needs, once
  var build = () => {
    if (panzoom) return;
    panzoom = createPanzoom();
    var controls = document.createDocumentFragment();
    button("zoomOut", labels.zoomOut, () => panzoom.zoomOut(), controls);
    level = document.createElement("span");
    level.className = "mmd-level";
    level.title = labels.resetZoom;
    level.textContent = "100%";
    level.addEventListener("click", (e) => {
      e.stopPropagation();
      panzoom.reset();
    });
    controls.appendChild(level);
    button("zoomIn", labels.zoomIn, () => panzoom.zoomIn(), controls);
    button("reset", labels.reset, () => panzoom.reset(), controls);
    var play = button(
      "play",
      labels.play + " (P)",
      () => moves_.toggle(),
      controls,
    );
    bar.insertBefore(controls, bar.firstChild);

    moves_ = motion(pre, svg, signal, active, panzoom, labels);
    play.hidden = !moves_.plays;
    var svgEvent = (name, fn) =>
      svg.addEventListener(name, (e) => active() && fn(e), { signal });
    svgEvent("panzoomchange", (e) => {
      level.textContent = Math.round(e.detail.scale * 100) + "%";
    });
    code.addEventListener(
      "pointerdown",
      (e) => active() && panzoom.handleDown(e),
      { signal },
    );
    document.addEventListener(
      "pointermove",
      (e) => active() && panzoom.handleMove(e),
      { signal },
    );
    document.addEventListener(
      "pointerup",
      (e) => active() && panzoom.handleUp(e),
      { signal },
    );

    // keys while fullscreen: + - 0 zoom, arrows move, escape leaves
    var step = 40;
    var moves = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    pre._mmdKey = (e) => {
      if (moves_.key(e)) return true;
      if (e.key === "+" || e.key === "=") panzoom.zoomIn();
      else if (e.key === "-") panzoom.zoomOut();
      else if (e.key === "0") panzoom.reset();
      else if (moves[e.key]) panzoom.pan(...moves[e.key], { relative: true });
      else return false;
      return true;
    };

    pre.onwheel = (e) => {
      if (!active()) return;
      e.preventDefault();
      if (e.ctrlKey) {
        // touchpad pinch (reported as ctrl+wheel with small deltas)
        var scale = panzoom.getScale() * Math.exp(-e.deltaY * 0.01);
        panzoom.zoomToPoint(scale, e);
      } else if (trackpad(e)) {
        // touchpad two-finger scroll -> move
        var current = panzoom.getScale();
        panzoom.pan(-e.deltaX / current, -e.deltaY / current, {
          relative: true,
        });
      } else {
        // mouse wheel -> zoom
        panzoom.zoomWithWheel(e);
      }
    };
    pre.ondblclick = () => active() && panzoom.reset();
  };

  var sync = () => {
    var on = active();
    full.innerHTML = icon(on ? "exit" : "fullscreen");
    full.title = on ? labels.exitFullscreen : labels.fullscreen;
    full.setAttribute("aria-label", full.title);
    if (on) build();
    if (!panzoom) return;
    panzoom.setOptions({ touchAction: on ? "none" : "auto" });
    code.style.userSelect = svg.style.userSelect = on ? "none" : "";
    panzoom.reset({ animate: false });
    level.textContent = "100%";
    on || moves_.reset();
  };
  pre._mmdFullscreen = sync;
  sync();
};
