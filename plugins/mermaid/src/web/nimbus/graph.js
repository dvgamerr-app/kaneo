// Copied from nimbus-markdown content/mermaid.js
import { heads, lengthOf } from "./flow.js";

// the graph an Ondine (or dbml) svg draws: named nodes and the lines between them, oriented towards the arrowhead
// the diagrams the extension draws itself name a node "<svg>-<kind>-<id>-0" and join two with a
// path.relationshipLine that names them in data-from and data-to
var drawnNode = /-(?:dbml|journey|timeline|req|git|c4|mindmap)-(.+)-0$/;
export const graphOf = (svg) => {
  var drawn = !svg.classList.contains("ondine");
  var info = (() => {
    try {
      return (
        JSON.parse(svg.querySelector('metadata[class$="-model"]').textContent)
          .nodes || {}
      );
    } catch (err) {
      return {};
    }
  })();
  var nodes = drawn
    ? Array.from(svg.querySelectorAll("g.node[id]")).map((el) => {
        var id = (drawnNode.exec(el.id) || [])[1];
        return { el, id, name: id && info[id] && info[id].name };
      })
    : Array.from(
        svg.querySelectorAll(
          "g.ondine-node[data-id], g.ondine-cluster[data-id]",
        ),
      ).map((el) => ({
        el,
        id: el.dataset.id,
        cluster: el.classList.contains("ondine-cluster"),
      }));
  nodes = nodes.filter((n) => n.id);
  var byId = new Map(nodes.map((n) => [n.id, n]));
  // the nodes at the two ends of a line, by where it starts and stops: ids like "edge3" name no nodes
  var reach = (line) => {
    var length = lengthOf(line);
    var matrix = line.getScreenCTM();
    if (!length || !matrix) return null;
    var at = (distance) => {
      var point = line.getPointAtLength(distance).matrixTransform(matrix);
      var best = null;
      nodes.forEach((n) => {
        var box = n.el.getBoundingClientRect();
        var gap = Math.hypot(
          Math.max(box.left - point.x, 0, point.x - box.right),
          Math.max(box.top - point.y, 0, point.y - box.bottom),
        );
        // a cluster holds its own nodes, a point inside it belongs to the cluster only at its frame
        if (n.cluster && !gap)
          gap = Math.min(
            point.x - box.left,
            box.right - point.x,
            point.y - box.top,
            box.bottom - point.y,
          );
        if (!best || gap < best.gap) best = { id: n.id, gap };
      });
      // the arrowhead stops a few units short of the border
      return best && best.gap <= 14 * Math.abs(matrix.a) ? best.id : null;
    };
    var from = at(0);
    var to = at(length);
    return from && to ? { from, to } : null;
  };
  var edges = drawn
    ? Array.from(svg.querySelectorAll("path.relationshipLine[data-from]")).map(
        (el) => ({
          el,
          line: el,
          from: el.dataset.from,
          to: el.dataset.to,
          reverse: false,
          label: null,
        }),
      )
    : Array.from(
        svg.querySelectorAll("g.ondine-edge:not(.ondine-message)"),
      ).map((el) => {
        var line = el.querySelector(":scope > path:not(.ondine-marker)");
        var pair = line && reach(line);
        if (!pair) return null;
        var tips = heads(
          line,
          Array.from(el.querySelectorAll(":scope > .ondine-marker")),
        );
        // "A <|-- B" draws its head at the start of the line: the link runs towards it
        var reverse = tips.start && !tips.end;
        var label = el.dataset.id
          ? svg.querySelector(
              '.ondine-edge-label[data-id="' + CSS.escape(el.dataset.id) + '"]',
            )
          : null;
        return {
          el,
          line,
          from: reverse ? pair.to : pair.from,
          to: reverse ? pair.from : pair.to,
          reverse,
          label,
        };
      });
  return {
    nodes,
    byId,
    info,
    edges: edges.filter((e) => e && byId.has(e.from) && byId.has(e.to)),
  };
};
