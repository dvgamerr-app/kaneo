// Copied from nimbus-markdown content/mermaid.js: node focus, comets along links, step playback and the node card
import { calm, flow, heads, lit } from "./flow.js";
import { graphOf } from "./graph.js";
import { icon } from "./icons.js";
import { memberParts } from "./post-process.js";
import { timeline } from "./timeline.js";
import { tokens } from "./tokens.js";

var tint = (edge, dir) => {
  var style = edge.el.style;
  if (!dir) {
    style.removeProperty("--_l");
    style.removeProperty("stroke");
    delete edge.el.dataset.mmdDir;
    return;
  }
  edge.el.dataset.mmdDir = dir;
  style.setProperty("--_l", lit(dir));
  style.setProperty("stroke", lit(dir), "important");
};

// playback steps: the messages of a sequence diagram top to bottom, the transitions of a state machine as it
// unfolds from its start. Each step lights its parts and sends a comet along its lines
var say = (el) =>
  el
    ? Array.from(el.querySelectorAll("text"))
        .map((t) => t.textContent.trim())
        .filter(Boolean)
        .join(" ") || el.textContent.trim()
    : "";
var sequenceSteps = (svg) =>
  Array.from(svg.querySelectorAll("g.ondine-message")).map((el) => {
    var line = el.querySelector(":scope > path:not(.ondine-marker)");
    var markers = Array.from(el.querySelectorAll(":scope > .ondine-marker"));
    // a cross is a lost message, drawn as two strokes
    var lost = markers.some(
      (m) => ((m.getAttribute("d") || "").match(/M/gi) || []).length > 1,
    );
    var tips = line ? heads(line, markers) : { start: false, end: true };
    var label = svg.querySelector(
      '.ondine-edge-label[data-id="' + CSS.escape(el.dataset.id || "") + '"]',
    );
    return {
      lines: line
        ? [
            {
              line,
              ways: tips.start && tips.end ? [1, -1] : [tips.start ? -1 : 1],
              lost,
            },
          ]
        : [],
      parts: [el, label],
      to: [],
      label: say(label),
    };
  });

var stateSteps = (graph) => {
  var { nodes, byId, edges } = graph;
  var named = (id) => {
    var node = byId.get(id);
    var text =
      node && node.el.querySelector(".ondine-label, .ondine-cluster-label");
    return (
      (node && node.name) ||
      (text && text.textContent.trim()) ||
      (/start/.test(id) ? "Start" : /end/.test(id) ? "End" : id)
    );
  };
  var rect = (n) => n.el.getBoundingClientRect();
  var holds = (cluster, n) => {
    var a = rect(cluster);
    var b = rect(n);
    return (
      n !== cluster &&
      b.left >= a.left &&
      b.right <= a.right &&
      b.top >= a.top &&
      b.bottom <= a.bottom
    );
  };
  var clusters = nodes.filter((n) => n.cluster);
  var incoming = new Set(edges.map((e) => e.to));
  // a fork or join bar is a node much taller than wide, or wider than tall
  var bar = (id) => {
    var node = byId.get(id);
    var box = node && !node.cluster && rect(node);
    return !!box && (box.height > box.width * 3 || box.width > box.height * 3);
  };
  var order = [];
  var entered = new Set();
  var queue = [];
  // depth first: a state's transitions play before the siblings that were waiting. Reaching a composite state
  // plays what is inside it first, then the transitions that leave it
  var enter = (id) => {
    if (entered.has(id)) return;
    entered.add(id);
    var node = byId.get(id);
    var out = edges.filter((e) => e.from === id);
    if (!node || !node.cluster) return void queue.unshift(...out);
    var inside = [];
    nodes
      .filter(
        (n) =>
          !n.cluster &&
          holds(node, n) &&
          !incoming.has(n.id) &&
          !entered.has(n.id),
      )
      .forEach((n) => {
        entered.add(n.id);
        inside.push(...edges.filter((e) => e.from === n.id));
      });
    queue.unshift(...inside, ...out);
  };
  nodes
    .filter((n) => !incoming.has(n.id) && !clusters.some((c) => holds(c, n)))
    .reverse()
    .forEach((n) => enter(n.id));
  while (queue.length) {
    var next = queue.shift();
    if (order.includes(next)) continue;
    order.push(next);
    enter(next.to);
  }
  edges.filter((e) => !order.includes(e)).forEach((e) => order.push(e));
  var steps = [];
  order.forEach((edge) => {
    var said =
      (edge.label ? say(edge.label) + " · " : "") +
      named(edge.from) +
      " → " +
      named(edge.to);
    var lines = [
      { line: edge.line, ways: [edge.reverse ? -1 : 1], lost: false },
    ];
    // the branches that leave a fork, and the ones that meet at a join, play together
    var key = bar(edge.from)
      ? "from:" + edge.from
      : bar(edge.to)
        ? "to:" + edge.to
        : null;
    var step = key && steps.find((s) => s.key === key);
    if (step) {
      step.lines.push(...lines);
      step.parts.push(edge.el, edge.label);
      step.to.push(edge.to);
      step.label += " | " + said;
    } else {
      steps.push({
        lines,
        parts: [edge.el, edge.label],
        to: [edge.to],
        label: said,
        key,
      });
    }
  });
  return steps;
};

// fullscreen motion: hover a node to light its links, click it to focus it with comets running along them,
// play a sequence or a state machine step by step. Inline the diagram stays still
export const motion = (pre, svg, signal, active, panzoom, labels) => {
  var kind = svg.getAttribute("aria-roledescription") || "";
  var graph = null;
  var model = () => graph || (graph = graphOf(svg));
  var focused = null;

  var clearFocus = () => {
    svg
      .querySelectorAll(".mmd-on, .mmd-selected")
      .forEach((el) => el.classList.remove("mmd-on", "mmd-selected"));
    svg.querySelectorAll(".mmd-flow").forEach((el) => el.remove());
    graph && graph.edges.forEach((edge) => tint(edge, null));
  };
  var focus = (id) => {
    clearFocus();
    focused = id;
    svg.classList.toggle("mmd-focus", !!id);
    drawCard(id);
    if (!id) return;
    var { nodes, byId, edges } = model();
    var shown = new Set([id]);
    edges
      .filter((e) => e.from === id || e.to === id)
      .forEach((edge, index) => {
        var dir = edge.from === id ? "out" : "in";
        shown.add(edge.from).add(edge.to);
        edge.el.classList.add("mmd-on");
        edge.label && edge.label.classList.add("mmd-on");
        tint(edge, dir);
        flow(edge.line, dir, {
          delay: Math.min(index, 6) * 0.2,
          loop: true,
          reverse: edge.reverse,
        });
      });
    nodes.forEach((n) => n.el.classList.toggle("mmd-on", shown.has(n.id)));
    byId.get(id).el.classList.add("mmd-selected");
  };
  var nodeAt = (target) => {
    var el =
      target &&
      target.closest &&
      target.closest("g.ondine-node, g.ondine-cluster, g.node");
    return el ? model().nodes.find((n) => n.el === el) : null;
  };

  // hover: light up the links of the node under the pointer
  var hovered = [];
  var peeked = null;
  var peek = (node) => {
    if (peeked === node) return;
    peeked = node;
    hovered.forEach(
      (edge) => edge.el.classList.contains("mmd-on") || tint(edge, null),
    );
    hovered = [];
    if (!node || focused || playing()) return;
    hovered = model().edges.filter(
      (e) => e.from === node.id || e.to === node.id,
    );
    hovered.forEach((edge) => tint(edge, edge.from === node.id ? "out" : "in"));
  };
  pre.addEventListener("mouseover", (e) => active() && peek(nodeAt(e.target)), {
    signal,
  });
  pre.addEventListener("mouseleave", () => peek(null), { signal });

  var down = null;
  // capture: panzoom stops pointerdown from bubbling in fullscreen, a bubbling listener would read every later
  // click as a drag
  pre.addEventListener(
    "pointerdown",
    (e) => (down = { x: e.clientX, y: e.clientY }),
    { capture: true, signal },
  );
  pre.addEventListener(
    "click",
    (e) => {
      if (
        !active() ||
        (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4)
      )
        return;
      var node = nodeAt(e.target);
      if (!node && !focused) return;
      var open = node && node.id !== focused && !playing();
      open && stop();
      focus(open ? node.id : null);
    },
    { signal },
  );

  // playback, for a sequence diagram or a state machine
  var TRAVEL = 1100;
  var HOLD = 1500;
  var steps = null;
  // a timeline plays its own reveal along the baseline, a journey walks its stages like a state machine
  var tl = kind === "timeline" && !calm() ? timeline.motion(svg) : null;
  var walks = kind === "state" || kind === "journey";
  var stepsOf = () =>
    steps ||
    (steps = tl
      ? tl.steps.map((s) => ({ lines: [], parts: [], to: [], label: s.label }))
      : kind === "sequence"
        ? sequenceSteps(svg)
        : walks
          ? stateSteps(model())
          : []);
  var plays = kind === "sequence" || walks || !!tl;
  var at = -1;
  var run = false;
  var timer = 0;
  var drawn = [];
  var playing = () => run;

  var h = (tag, cls, text) => {
    var el = document.createElement(tag);
    el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  };
  // popup card for the focused node: what it is, what it holds (columns, members, fields) and clickable links to the
  // nodes it is joined to. The drawn diagrams hand over their own model in a <metadata> element
  var card = h("div", "mmd-card");
  card.hidden = true;
  ["pointerdown", "click", "dblclick", "wheel"].forEach((type) =>
    card.addEventListener(type, (e) => e.stopPropagation()),
  );
  pre.appendChild(card);
  var flavours = [
    "focal",
    "store",
    "external",
    "input",
    "optional",
    "security",
  ];
  var labelOf = (n) => {
    var data = model().info[n.id] || {};
    var text = n.el.querySelector(
      ".ondine-label, .ondine-cluster-label, text:not(.ondine-member, .ondine-annotation)",
    );
    return (
      data.title ||
      data.name ||
      n.name ||
      (text && text.textContent.trim()) ||
      n.id
    );
  };
  var center = (el) => {
    var box = el.getBoundingClientRect();
    var area = pre.getBoundingClientRect();
    var scale = panzoom.getScale();
    panzoom.pan(
      (area.left + area.width / 2 - box.left - box.width / 2) / scale,
      (area.top + area.height / 2 - box.top - box.height / 2) / scale,
      { relative: true, animate: true },
    );
  };
  var cardRow = (
    name,
    { chips = [], type = "", sub = "", code = null } = {},
  ) => {
    var row = h("div", "mmd-col");
    var line = h("div", "mmd-col-line");
    code ? line.append(code) : line.append(h("strong", "mmd-col-name", name));
    chips.forEach((chip) => line.append(h("span", "mmd-chip", chip)));
    type && line.append(h("code", "mmd-col-type", type));
    row.append(line);
    sub && row.append(h("small", "mmd-col-sub", sub));
    return row;
  };
  var cardStat = (text, value, dir) => {
    var cell = h("div", "mmd-stat");
    if (dir) cell.dataset.dir = dir;
    cell.append(
      h("span", "mmd-card-label", text),
      h("strong", "", String(value)),
    );
    return cell;
  };
  var memberCode = (text, method) => {
    var code = h("code", "mmd-member");
    var dark = pre.classList.contains("mmd-dark");
    var syn = tokens[dark ? "dark" : "light"].syn;
    Object.keys(syn).forEach((key) =>
      card.style.setProperty("--mmd-syn-" + key, syn[key]),
    );
    memberParts(text, method).forEach(([part, value]) =>
      code.append(h("span", "mmd-syn-" + part, value)),
    );
    return code;
  };
  // what a node says about itself: [eyebrow, note, stats, sections of rows]
  var describe = (node, data) => {
    var sections = [];
    var rows = (title, list) =>
      list.length && sections.push([title + " · " + list.length, list]);
    var members = Array.from(node.el.querySelectorAll(".ondine-member"));
    if (data.cols) {
      var enumeration = data.kind === "enum";
      rows(
        enumeration ? "Values" : "Columns",
        data.cols.map((col) =>
          cardRow(col.name, {
            chips: col.chips || [],
            type: col.type,
            sub: [
              col.inc && "auto increment",
              col.def && "default " + col.def,
              col.note,
            ]
              .filter(Boolean)
              .join(" · "),
          }),
        ),
      );
      rows(
        "Indexes",
        data.indexes.map((ix) =>
          cardRow(ix.name, {
            chips: ix.unique ? ["UQ"] : [],
            sub: "(" + ix.cols.join(", ") + ")",
          }),
        ),
      );
      return {
        eyebrow: enumeration ? "Enum" : "Table",
        note: data.note,
        sections,
        stats: [
          cardStat(enumeration ? "Values" : "Columns", data.cols.length),
          cardStat("Indexes", data.indexes.length),
        ],
      };
    }
    if (data.score != null) {
      rows(
        "Actors",
        data.actors.map((actor) => cardRow(actor)),
      );
      return {
        eyebrow: "Stage " + data.n + (data.section ? " · " + data.section : ""),
        note: data.low ? "Lowest point of the journey" : "",
        sections,
        stats: [
          cardStat("Level", data.level),
          cardStat("Score", data.score + "/5"),
        ],
      };
    }
    if (data.events) {
      data.story &&
        sections.push(["What happened", [h("p", "mmd-card-desc", data.story)]]);
      rows(
        "Events",
        data.events.map((event) => cardRow(event)),
      );
      return {
        eyebrow:
          "Period " + data.n + (data.section ? " · " + data.section : ""),
        note: data.major ? "Busiest period of the timeline" : "",
        sections,
        stats: [
          cardStat("Events", data.events.length),
          cardStat("Since previous", data.gap == null ? "—" : "+" + data.gap),
        ],
      };
    }
    if (data.tag) {
      var fields = [
        ["Id", data.id],
        ["Text", data.text],
        ["Type", data.type],
        ["Risk", data.risk],
        ["Verify", data.verify],
        ["Doc ref", data.docref],
      ].filter(([, v]) => v);
      rows(
        "Fields",
        fields.map(([name, value]) => cardRow(name, { sub: value })),
      );
      return { eyebrow: data.kind || data.tag, note: "", sections, stats: [] };
    }
    if (data.quadrant) {
      sections.push([
        "Position",
        [cardRow("Quadrant " + data.quadrant, { sub: data.cell || "" })],
      ]);
      return {
        eyebrow: "Point",
        note: "",
        sections,
        stats: [cardStat("X", data.x), cardStat("Y", data.y)],
      };
    }
    if (members.length) {
      var tag = node.el.querySelector(".ondine-annotation");
      [
        ["Attributes", "ondine-attribute"],
        ["Methods", "ondine-method"],
      ].forEach(([title, cls]) =>
        rows(
          title,
          members
            .filter((m) => m.classList.contains(cls))
            .map((m) =>
              cardRow("", {
                code: memberCode(m.textContent, cls === "ondine-method"),
              }),
            ),
        ),
      );
      return {
        eyebrow: tag ? tag.textContent.replace(/[«»]/g, "").trim() : "Class",
        note: "",
        sections,
        stats: [],
      };
    }
    var flavour = flavours.find((k) => node.el.classList.contains(k));
    return {
      eyebrow: flavour ? "Node · " + flavour : "Node",
      note: "",
      sections,
      stats: [],
    };
  };
  var drawCard = (id) => {
    card.replaceChildren();
    card.hidden = !id;
    if (!id) return;
    var { byId, edges, info } = model();
    var node = byId.get(id);
    var data = info[id] || {};
    var incoming = edges.filter((e) => e.to === id);
    var outgoing = edges.filter((e) => e.from === id);
    var about = describe(node, data);
    var title = labelOf(node);

    var head = h("div", "mmd-card-head");
    var copy = h("div", "mmd-card-copy");
    copy.append(
      h("span", "mmd-card-eyebrow", about.eyebrow),
      h("strong", "mmd-card-title", title),
    );
    about.note && copy.append(h("span", "mmd-card-note", about.note));
    var close = h("button", "mmd-card-close", "×");
    close.type = "button";
    close.title = labels.close + " (Esc)";
    close.setAttribute("aria-label", labels.close);
    close.addEventListener("click", () => focus(null));
    head.append(copy, close);

    var counts = h("div", "mmd-card-stats mmd-auto");
    counts.append(
      ...about.stats,
      cardStat("In", incoming.length, "in"),
      cardStat("Out", outgoing.length, "out"),
    );
    var body = h("div", "mmd-card-list mmd-card-body");
    about.sections.forEach(([text, list]) =>
      body.append(h("span", "mmd-card-label mmd-card-section", text), ...list),
    );

    var linked = incoming.concat(outgoing.filter((e) => !incoming.includes(e)));
    linked.length &&
      body.append(
        h(
          "span",
          "mmd-card-label mmd-card-section",
          "Connections · " + linked.length,
        ),
      );
    linked.forEach((edge) => {
      var out = edge.from === id;
      var other = byId.get(out ? edge.to : edge.from);
      if (!other) return;
      var meta =
        (info.links && info.links[(/L-\d+$/.exec(edge.el.id) || [])[0]]) || {};
      var name = labelOf(other);
      var via = meta.childCol
        ? (out
            ? "this." + meta.childCol + " → " + name + "." + meta.parentCol
            : name + "." + meta.childCol + " → this." + meta.parentCol) +
          (meta.label ? " · " + meta.label.toLowerCase() : "")
        : meta.type || (edge.label && edge.label.textContent.trim()) || "";
      var row = h("button", "mmd-row");
      row.type = "button";
      row.dataset.dir = out ? "out" : "in";
      var text = h("span", "mmd-row-copy");
      text.append(h("strong", "", name));
      via && text.append(h("small", "", via));
      row.append(h("span", "mmd-row-dir", out ? "→" : "←"), text);
      var on = () =>
        edge.el.classList.contains("mmd-on") || tint(edge, out ? "out" : "in");
      var off = () => edge.el.classList.contains("mmd-on") || tint(edge, null);
      row.addEventListener("mouseenter", on);
      row.addEventListener("focus", on);
      row.addEventListener("mouseleave", off);
      row.addEventListener("blur", off);
      row.addEventListener("click", () => {
        off();
        focus(other.id);
        center(other.el);
      });
      body.append(row);
    });
    card.append(head, counts, body);
  };

  var player = h("div", "mmd-player");
  player.hidden = true;
  ["pointerdown", "click", "dblclick", "wheel"].forEach((type) =>
    player.addEventListener(type, (e) => e.stopPropagation()),
  );
  var tool = (name, title, onclick) => {
    var btn = h("button", "mmd-player-btn");
    btn.type = "button";
    btn.title = title;
    btn.setAttribute("aria-label", title);
    btn.innerHTML = icon(name);
    btn.addEventListener("click", onclick);
    return btn;
  };
  var counter = h("span", "mmd-player-count");
  var caption = h("span", "mmd-player-caption");
  var playTool = tool("play", labels.play + " (P)", () => toggle());
  var closeTool = h("button", "mmd-player-close", "×");
  closeTool.type = "button";
  closeTool.title = labels.close + " (Esc)";
  closeTool.setAttribute("aria-label", labels.close);
  closeTool.addEventListener("click", () => stop());
  plays &&
    player.append(
      tool("prev", labels.previous + " ([)", () => move(-1)),
      playTool,
      tool("next", labels.next + " (])", () => move(1)),
      counter,
      caption,
      closeTool,
    );
  plays && pre.appendChild(player);

  var mark = (current) => {
    if (tl) return tl.frame(current);
    var list = stepsOf();
    list.forEach((step, j) => {
      var state =
        current < 0
          ? ""
          : j < current
            ? "done"
            : j === current
              ? "now"
              : "wait";
      step.parts.forEach(
        (el) =>
          el &&
          (state
            ? el.setAttribute("data-mmd-seq", state)
            : el.removeAttribute("data-mmd-seq")),
      );
    });
    if (!walks) return;
    // the state just reached is lit, the ones reached before keep their colours, the rest wait
    var starts = new Set(
      model()
        .nodes.filter((n) => !model().edges.some((e) => e.to === n.id))
        .map((n) => n.id),
    );
    model().nodes.forEach((n) => {
      var reached =
        starts.has(n.id) ||
        current >= list.length ||
        list.slice(0, Math.max(current, 0)).some((s) => s.to.includes(n.id));
      var now =
        current >= 0 &&
        current < list.length &&
        list[current].to.includes(n.id);
      var state = current < 0 ? "" : now ? "now" : reached ? "done" : "wait";
      state
        ? n.el.setAttribute("data-mmd-seq", state)
        : n.el.removeAttribute("data-mmd-seq");
    });
  };
  var clearDrawn = () => {
    drawn.forEach((el) => el.remove());
    drawn = [];
  };
  var travel = (step) =>
    step.lines.forEach(({ line, ways, lost }) =>
      ways.forEach((way) => {
        var color = lost ? "var(--mmd-danger)" : "var(--mmd-flow-out)";
        var streak = flow(line, "out", {
          reverse: way < 0,
          over: TRAVEL,
          color,
        });
        streak.isConnected && drawn.push(streak);
      }),
    );
  var paint = () => {
    var list = stepsOf();
    playTool.innerHTML = icon(run ? "pause" : "play");
    playTool.title =
      (run ? labels.pause : at >= list.length ? labels.replay : labels.play) +
      " (P)";
    playTool.setAttribute("aria-label", playTool.title);
  };
  var go = (i) => {
    var list = stepsOf();
    clearTimeout(timer);
    clearDrawn();
    focused && focus(null);
    player.hidden = false;
    svg.classList.add("mmd-seq");
    at = Math.max(0, Math.min(i, list.length - 1));
    mark(at);
    travel(list[at]);
    counter.textContent = at + 1 + " / " + list.length;
    caption.textContent = list[at].label;
    paint();
    if (run)
      timer = setTimeout(
        () => (at + 1 < list.length ? go(at + 1) : finish()),
        HOLD,
      );
  };
  // the run ends complete: every step back at full strength
  var finish = () => {
    var list = stepsOf();
    clearTimeout(timer);
    clearDrawn();
    run = false;
    at = list.length;
    mark(at);
    counter.textContent = list.length + " / " + list.length;
    caption.textContent = labels.complete;
    paint();
  };
  var pause = () => {
    run = false;
    clearTimeout(timer);
    paint();
  };
  var toggle = () => {
    var list = stepsOf();
    if (!list.length) return;
    if (at < 0 || at >= list.length) {
      run = true;
      go(0);
    } else if (run) pause();
    else {
      run = true;
      go(at);
    }
  };
  var move = (by) => {
    var list = stepsOf();
    if (!list.length) return;
    pause();
    if (by > 0 && at >= list.length - 1 && at >= 0) return finish();
    go(at < 0 ? 0 : at >= list.length ? list.length - 1 : at + by);
  };
  var stop = () => {
    run = false;
    clearTimeout(timer);
    clearDrawn();
    at = -1;
    steps && mark(-1);
    svg.classList.remove("mmd-seq");
    player.hidden = true;
    plays && paint();
  };

  return {
    plays,
    toggle,
    // keys: P play, [ ] step, escape closes the player, then the focus
    key: (e) => {
      if (plays && (e.key === "p" || e.key === "P")) return (toggle(), true);
      if (plays && e.key === "[") return (move(-1), true);
      if (plays && e.key === "]") return (move(1), true);
      if (e.key === "Escape" && at >= 0) return (stop(), true);
      if (e.key === "Escape" && focused) return (focus(null), true);
      return false;
    },
    // leaving fullscreen: nothing keeps running, and the layout may have moved, so the graph is read again
    reset: () => {
      stop();
      peek(null);
      focus(null);
      graph = null;
      steps = null;
    },
    dispose: () => {
      stop();
      player.remove();
      card.remove();
    },
  };
};
