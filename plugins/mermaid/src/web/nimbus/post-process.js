// Copied from nimbus-markdown content/mermaid.js: what is done to an Ondine svg once it is drawn
import { lengthOf, NS } from "./flow.js";

// Ondine bends a link with a cubic curve where it changes lanes: redraw every link as straight runs that turn at
// right angles, each corner rounded. A curve keeps the direction it leaves and arrives in, so the arrowhead still fits
var CORNER = 8;
var close = (a, b) => Math.abs(a - b) < 0.01;
var elbow = (from, c1, c2, to) => {
  // the way the curve leaves and arrives: from its control points, or from the far end when a control point sits
  // on its own end
  var leave =
    !close(c1[0], from[0]) || !close(c1[1], from[1])
      ? c1
      : !close(c2[0], from[0]) || !close(c2[1], from[1])
        ? c2
        : to;
  var reach =
    !close(c2[0], to[0]) || !close(c2[1], to[1])
      ? c2
      : !close(c1[0], to[0]) || !close(c1[1], to[1])
        ? c1
        : from;
  var across = (a, b) => Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]);
  var out = across(from, leave);
  var into = across(reach, to);
  if (out && into) {
    var x = (from[0] + to[0]) / 2;
    return [[x, from[1]], [x, to[1]], to];
  }
  if (!out && !into) {
    var y = (from[1] + to[1]) / 2;
    return [[from[0], y], [to[0], y], to];
  }
  return [out ? [to[0], from[1]] : [from[0], to[1]], to];
};
// the points of a path written with M, L, H, V and C, or null for anything else (an arc stays as it is drawn)
var pointsOf = (d) => {
  var points = [];
  // e is the exponent of a number, not a command; a sign or a second dot also starts a number
  var parts = d.match(/[A-DF-Za-df-z][^A-DF-Za-df-z]*/g) || [];
  for (var part of parts) {
    var cmd = part[0];
    var n = (
      part.slice(1).match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || []
    ).map(Number);
    if (n.some(Number.isNaN)) return null;
    var last = points[points.length - 1];
    if (cmd === "M" || cmd === "L") {
      for (var i = 0; i + 1 < n.length; i += 2) points.push([n[i], n[i + 1]]);
    } else if (cmd === "H" && last)
      n.forEach((x) => points.push([x, points[points.length - 1][1]]));
    else if (cmd === "V" && last)
      n.forEach((y) => points.push([points[points.length - 1][0], y]));
    else if (cmd === "C" && last) {
      for (var j = 0; j + 5 < n.length; j += 6) {
        points.push(
          ...elbow(
            points[points.length - 1],
            [n[j], n[j + 1]],
            [n[j + 2], n[j + 3]],
            [n[j + 4], n[j + 5]],
          ),
        );
      }
    } else return null;
  }
  // drop repeated points and the middle of straight runs
  return points
    .filter(
      (p, k) =>
        !k || !close(p[0], points[k - 1][0]) || !close(p[1], points[k - 1][1]),
    )
    .filter((p, k, all) => {
      var a = all[k - 1];
      var b = all[k + 1];
      return (
        !a ||
        !b ||
        !(
          (close(a[0], p[0]) && close(p[0], b[0])) ||
          (close(a[1], p[1]) && close(p[1], b[1]))
        )
      );
    });
};
var r1 = (v) => Math.round(v * 100) / 100;
var roundedPath = (points) =>
  points.reduce((d, cur, i) => {
    if (!i) return "M" + r1(cur[0]) + "," + r1(cur[1]);
    var next = points[i + 1];
    if (!next) return d + "L" + r1(cur[0]) + "," + r1(cur[1]);
    var prev = points[i - 1];
    var l1 = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
    var l2 = Math.hypot(next[0] - cur[0], next[1] - cur[1]);
    // a corner takes at most half of either run, so two corners never overlap
    var r = Math.min(CORNER, l1 / 2, l2 / 2);
    if (!r) return d + "L" + r1(cur[0]) + "," + r1(cur[1]);
    return (
      d +
      "L" +
      r1(cur[0] - ((cur[0] - prev[0]) * r) / l1) +
      "," +
      r1(cur[1] - ((cur[1] - prev[1]) * r) / l1) +
      "Q" +
      r1(cur[0]) +
      "," +
      r1(cur[1]) +
      " " +
      r1(cur[0] + ((next[0] - cur[0]) * r) / l2) +
      "," +
      r1(cur[1] + ((next[1] - cur[1]) * r) / l2)
    );
  }, "");
// an entity relationship says its cardinality in words: 1 for the one side, N for the many side, whether or not it
// is optional. Ondine draws the crow's foot marks; they are read and replaced by a label at each end of the line
export const cardinalize = (svg) =>
  svg.classList.contains("ondine-er") &&
  svg.querySelectorAll(".ondine-edge").forEach((edge) => {
    var line = edge.querySelector(":scope > path:not(.ondine-marker)");
    var length = line && lengthOf(line);
    var marks = Array.from(edge.querySelectorAll(":scope > .ondine-marker"));
    if (!length || !marks.length) return;
    var ends = [
      { at: 0, way: 1, marks: [] },
      { at: length, way: -1, marks: [] },
    ];
    marks.forEach((mark) => {
      var box = mark.getBBox();
      var x = box.x + box.width / 2;
      var y = box.y + box.height / 2;
      var start = line.getPointAtLength(0);
      var end = line.getPointAtLength(length);
      ends[
        Math.hypot(x - start.x, y - start.y) <= Math.hypot(x - end.x, y - end.y)
          ? 0
          : 1
      ].marks.push(mark);
    });
    var group = document.createElementNS(NS, "g");
    group.setAttribute("class", "ondine-er-cardinality");
    ends.forEach(({ at, way, marks: own }) => {
      // a crow's foot is a path with a corner (three points), the one side is only bars
      var many = own.some((m) =>
        /^M[^MLZ]+L[^MLZ]+L[^MLZ]+/i.test(
          (m.getAttribute("d") || "").replace(/s+/g, ""),
        ),
      );
      var one = own.some((m) => m.tagName === "path");
      own.forEach((m) => m.remove());
      if (!many && !one) return;
      var word = many ? "N" : "1";
      var inner = line.getPointAtLength(
        Math.max(0, Math.min(length, at + way * 16)),
      );
      var label = document.createElementNS(NS, "g");
      label.setAttribute(
        "transform",
        "translate(" + inner.x + "," + inner.y + ")",
      );
      var rect = document.createElementNS(NS, "rect");
      [
        ["x", -7],
        ["y", -7],
        ["width", 14],
        ["height", 14],
        ["rx", 3],
      ].forEach(([k, v]) => rect.setAttribute(k, v));
      var text = document.createElementNS(NS, "text");
      [
        ["text-anchor", "middle"],
        ["dominant-baseline", "central"],
      ].forEach(([k, v]) => text.setAttribute(k, v));
      text.textContent = word;
      label.append(rect, text);
      group.append(label);
    });
    edge.append(group);
  });

// the members of a class, coloured like source code: visibility, names, types, punctuation. Ondine writes a member
// as one text, "+eat(food: Food) : bool" or "+String name"; split it into spans that the skin colours
export const memberParts = (text, method) => {
  var parts = [];
  var add = (kind, value) => value && parts.push([kind, value]);
  // words between the punctuation: a name, or a type once it follows ":" or leads a "Type name" pair
  var typed = (src) => {
    var words = src.split(/([\s,<>\[\]|&?:*]+)/);
    var after = false;
    words.forEach((w, i) => {
      if (!w) return;
      if (/^[\s,<>\[\]|&?:*]+$/.test(w)) {
        after = after || w.includes(":");
        return add("punct", w);
      }
      var next = words.slice(i + 1).find((x) => x && /\S/.test(x));
      add(
        after ||
          (!method &&
            /^\s+$/.test(words[i + 1] || "") &&
            next &&
            /^[\w$]/.test(next))
          ? "type"
          : "name",
        w,
      );
      if (after && !/^[\w$.]+$/.test(w)) after = false;
    });
  };
  var vis = /^[+\-#~]/.exec(text);
  if (vis) {
    add("vis", vis[0]);
    text = text.slice(1).replace(/^\s+/, "");
  }
  var call = method && /^([^(]*)\((.*)\)(.*)$/.exec(text);
  if (call) {
    add("fn", call[1]);
    add("punct", "(");
    call[2].split(/(,\s*)/).forEach((arg) => {
      if (/^,\s*$/.test(arg)) return add("punct", arg);
      var pair = /^(\s*)([^:]+?)(\s*:\s*)(.*)$/.exec(arg);
      if (pair) {
        add("name", pair[1] + pair[2]);
        add("punct", pair[3]);
        add("type", pair[4]);
      } else {
        var two = /^(\S+)(\s+)(\S+)$/.exec(arg.trim());
        two
          ? (add("type", two[1]), add("punct", two[2]), add("name", two[3]))
          : add("type", arg);
      }
    });
    add("punct", ")");
    var ret = /^(\s*:\s*)(.*)$/.exec(call[3]);
    ret ? (add("punct", ret[1]), add("type", ret[2])) : add("type", call[3]);
  } else typed(text);
  return parts;
};
export const highlightMembers = (svg) =>
  svg.querySelectorAll(".ondine-member").forEach((el) => {
    var text = el.textContent;
    if (el.children.length || !text) return;
    var method = el.classList.contains("ondine-method");
    el.textContent = "";
    memberParts(text, method).forEach(([kind, value]) => {
      var span = document.createElementNS(NS, "tspan");
      span.setAttribute("class", "mmd-syn-" + kind);
      span.setAttribute("xml:space", "preserve");
      span.textContent = value;
      el.appendChild(span);
    });
  });

export const straighten = (svg) =>
  svg
    .querySelectorAll(".ondine-edge > path:not(.ondine-marker)")
    .forEach((line) => {
      var points = pointsOf(line.getAttribute("d") || "");
      points &&
        points.length > 1 &&
        line.setAttribute("d", roundedPath(points));
    });
