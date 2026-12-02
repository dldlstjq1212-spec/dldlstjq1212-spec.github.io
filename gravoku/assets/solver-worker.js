/* 배치 계산은 화면이 멈추지 않게 따로 돌린다. */
importScripts('engine.js');
onmessage = function (e) {
  var d = e.data, G = self.GV, shapes = d.shapes.map(function (c) { return G.makeShape(c); });
  var r = G.solve(d.lo, d.hi, shapes), partial = null;
  if (!r && shapes.length > 1) partial = G.solvePartial(d.lo, d.hi, shapes);
  postMessage({ id: d.id, best: r, partial: partial });
};
