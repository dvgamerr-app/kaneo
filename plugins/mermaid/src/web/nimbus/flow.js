// Copied from nimbus-markdown content/mermaid.js: comets that travel along a line, and which ends of a line
// carry an arrowhead

export const NS = "http://www.w3.org/2000/svg";
export const calm = () =>
  !!window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// links out of the focused node are orange, links into it are blue
export const lit = (dir) => `var(--mmd-flow-${dir === "in" ? "in" : "out"})`;

// the comet: a streak that travels along a line in its drawn direction, one-shot for a playing step, looping
// while a node stays focused. Stacked dashes share one head but differ in length, so the streak thins out behind
// a bright core; each dash is stroked with its own gradient, clear at the tail and solid at the head
var comet = [
  ["glow", 1],
  ["tail", 1],
  ["body", 0.75],
  ["head", 0.5],
  ["core", 0.3],
];
var flowSeq = 0;
// a long streak, about half the line, between 80px and 260px but never longer than a short line
var streakSpan = (length) =>
  Math.min(length * 0.8, Math.max(80, Math.min(260, length * 0.5)));
export const lengthOf = (el) => {
  try {
    return el.getTotalLength();
  } catch (err) {
    return 0;
  }
};
var fadeOf = (part, defs) => {
  var fade = document.createElementNS(NS, "linearGradient");
  fade.id = "mmd-flow-fade-" + ++flowSeq;
  fade.setAttribute("class", "mmd-flow-" + part + "-fade");
  fade.setAttribute("gradientUnits", "userSpaceOnUse");
  [
    [0, 0],
    [1, 1],
  ].forEach(([offset, opacity]) => {
    var stop = document.createElementNS(NS, "stop");
    stop.setAttribute("offset", offset);
    stop.setAttribute("stop-opacity", opacity);
    fade.appendChild(stop);
  });
  defs.appendChild(fade);
  return fade;
};
// the copy of the line that carries one dash of the comet
var dashOf = (el, part, fade, dash) => {
  var line = el.cloneNode(false);
  ["id", "style", "class", "stroke-dasharray", "data-mmd-seq"].forEach((name) =>
    line.removeAttribute(name),
  );
  line.setAttribute("class", "mmd-flow-" + part);
  line.style.setProperty("stroke", "url(#" + fade.id + ")", "important");
  line.style.strokeDasharray = dash;
  return line;
};
// the line sampled once into at most 256 points: asking the path on every frame stalls a large diagram
var sampled = (el, length) => {
  var pitch = Math.max(2, length / 256);
  var count = Math.ceil(length / pitch);
  var samples = null;
  return (d) => {
    samples =
      samples ||
      Array.from({ length: count + 1 }, (_, k) =>
        el.getPointAtLength(Math.min(k * pitch, length)),
      );
    var i = Math.min(Math.floor(d / pitch), count - 1);
    var a = samples[i];
    var b = samples[i + 1];
    var f = (d - i * pitch) / Math.min(pitch, length - i * pitch);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  };
};
// a point on the line, carried straight on past either end so the gradient keeps its span there
var carried = (point, length) => (d) => {
  var clamped = Math.max(0, Math.min(length, d));
  var p = point(clamped);
  if (clamped === d) return p;
  var q = point(d < 0 ? Math.min(length, 1) : Math.max(0, length - 1));
  var dx = p.x - q.x;
  var dy = p.y - q.y;
  var n = Math.hypot(dx, dy) || 1;
  var past = Math.abs(d - clamped);
  return { x: p.x + (dx / n) * past, y: p.y + (dy / n) * past };
};
var ease = (t) => (1 - Math.cos(Math.PI * t)) / 2;
var LOOP = 2400;
// reverse runs it from the end of the path back to the start, over takes the clock for a one-shot
export const flow = (
  line,
  dir,
  { delay = 0, loop = false, reverse = false, over = 1400, color = "" } = {},
) => {
  var group = document.createElementNS(NS, "g");
  group.setAttribute("class", "mmd-flow");
  group.dataset.dir = dir;
  color && group.style.setProperty("--c", color);
  var length = lengthOf(line);
  if (!length || calm()) return group;
  var span = streakSpan(length);
  var defs = document.createElementNS(NS, "defs");
  group.appendChild(defs);
  line.parentNode.appendChild(group);
  var layers = comet.map(([part, share]) => {
    var fade = fadeOf(part, defs);
    var len = span * share;
    var dash = dashOf(line, part, fade, len + " " + (length + span) * 2);
    group.appendChild(dash);
    return { dash, fade, len };
  });
  var at = carried(sampled(line, length), length);
  // dashoffset and gradient both follow the head; the streak enters from before the source and drains wholly
  // into the target
  var duration = loop ? LOOP : over;
  var start = performance.now() + delay * 1000;
  var frame = (now) => {
    if (!group.isConnected) return;
    var t = Math.max(0, now - start) / duration;
    if (!loop && t >= 1) return group.remove();
    var run = ease(loop ? t % 1 : t);
    var head = reverse ? length - run * (length + span) : run * (length + span);
    var to = at(head);
    layers.forEach(({ dash, fade, len }) => {
      var from = at(reverse ? head + len : head - len);
      dash.style.strokeDashoffset = -(reverse ? head : head - len);
      fade.setAttribute("x1", from.x);
      fade.setAttribute("y1", from.y);
      fade.setAttribute("x2", to.x);
      fade.setAttribute("y2", to.y);
    });
    requestAnimationFrame(frame);
  };
  frame(performance.now());
  return group;
};

// which ends of a line carry an arrowhead: a marker drawn near its first or last point
export const heads = (line, markers) => {
  var length = lengthOf(line);
  if (!length) return { start: false, end: false };
  var first = line.getPointAtLength(0);
  var last = line.getPointAtLength(length);
  var near = (p, box) =>
    Math.hypot(box.x + box.width / 2 - p.x, box.y + box.height / 2 - p.y) < 12;
  var boxes = markers.map((m) => m.getBBox());
  return {
    start: boxes.some((b) => near(first, b)),
    end: boxes.some((b) => near(last, b)),
  };
};
