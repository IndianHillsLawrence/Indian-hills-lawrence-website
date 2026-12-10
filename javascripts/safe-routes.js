(function () {
  'use strict';

  var DATA_URL = 'data/safe-routes-graph.json';
  var WALK_M_PER_MIN = 80;
  var MAX_SNAP_M = 250;

  var map = L.map('route-map', { zoomControl: true }).setView([38.945, -95.252], 14);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);

  var resultEl = document.getElementById('route-result');
  var routeLayer = L.layerGroup().addTo(map);
  var graph = null;

  function metersBetween(lat1, lon1, lat2, lon2) {
    var r = 6371000, d2r = Math.PI / 180;
    var dLat = (lat2 - lat1) * d2r, dLon = (lon2 - lon1) * d2r;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * d2r) * Math.cos(lat2 * d2r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * r * Math.asin(Math.sqrt(a));
  }

  function buildGraph(raw) {
    var n = raw.nodes.length / 2;
    var m = raw.edges.length / 4;
    var lat = new Float64Array(n), lon = new Float64Array(n);
    for (var i = 0; i < n; i++) { lat[i] = raw.nodes[2 * i] / 1e5; lon[i] = raw.nodes[2 * i + 1] / 1e5; }

    var deg = new Int32Array(n + 1);
    for (var e = 0; e < m; e++) { deg[raw.edges[4 * e] + 1]++; deg[raw.edges[4 * e + 1] + 1]++; }
    for (var k = 0; k < n; k++) deg[k + 1] += deg[k];
    var fill = deg.slice(0, n);
    var to = new Int32Array(2 * m), len = new Float64Array(2 * m), cost = new Float64Array(2 * m);
    for (var j = 0; j < m; j++) {
      var a = raw.edges[4 * j], b = raw.edges[4 * j + 1];
      var l = raw.edges[4 * j + 2] / 10, c = raw.edges[4 * j + 3] / 10;
      var pa = fill[a]++; to[pa] = b; len[pa] = l; cost[pa] = c;
      var pb = fill[b]++; to[pb] = a; len[pb] = l; cost[pb] = c;
    }
    return { n: n, lat: lat, lon: lon, start: deg, to: to, len: len, cost: cost, schools: raw.schools };
  }

  // Minimal binary heap of [priority, node] pairs.
  function Heap() { this.a = []; }
  Heap.prototype.push = function (p, v) {
    var a = this.a, i = a.length;
    a.push([p, v]);
    while (i > 0) {
      var parent = (i - 1) >> 1;
      if (a[parent][0] <= a[i][0]) break;
      var t = a[parent]; a[parent] = a[i]; a[i] = t; i = parent;
    }
  };
  Heap.prototype.pop = function () {
    var a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      var i = 0, n = a.length;
      for (;;) {
        var l = 2 * i + 1, r = l + 1, s = i;
        if (l < n && a[l][0] < a[s][0]) s = l;
        if (r < n && a[r][0] < a[s][0]) s = r;
        if (s === i) break;
        var t = a[s]; a[s] = a[i]; a[i] = t; i = s;
      }
    }
    return top;
  };

  function dijkstra(g, source, weights) {
    var dist = new Float64Array(g.n).fill(Infinity);
    var walked = new Float64Array(g.n);
    var prev = new Int32Array(g.n).fill(-1);
    var heap = new Heap();
    dist[source] = 0;
    heap.push(0, source);
    while (heap.a.length) {
      var top = heap.pop(), d = top[0], u = top[1];
      if (d > dist[u]) continue;
      for (var p = g.start[u]; p < g.start[u + 1]; p++) {
        var v = g.to[p], nd = d + weights[p];
        if (nd < dist[v]) { dist[v] = nd; walked[v] = walked[u] + g.len[p]; prev[v] = u; heap.push(nd, v); }
      }
    }
    return { dist: dist, walked: walked, prev: prev };
  }

  function nearestNode(g, lat, lon) {
    var best = -1, bd = Infinity;
    for (var i = 0; i < g.n; i++) {
      var dy = g.lat[i] - lat, dx = (g.lon[i] - lon) * 0.78;
      var d = dy * dy + dx * dx;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  function bestSchool(g, run) {
    var best = null;
    g.schools.forEach(function (s) {
      var d = run.dist[s[3]];
      if (!best || d < best.d) best = { school: s, d: d, walked: run.walked[s[3]] };
    });
    return best;
  }

  function pathLatLngs(g, run, node) {
    var pts = [];
    for (var cur = node; cur !== -1; cur = run.prev[cur]) pts.push([g.lat[cur], g.lon[cur]]);
    return pts;
  }

  function minutes(m) { return Math.max(1, Math.round(m / WALK_M_PER_MIN)); }
  function km(m) { return (m / 1000).toFixed(2) + ' km (' + (m / 1609.34).toFixed(2) + ' mi)'; }

  function line(parent, label, text) {
    var p = document.createElement('p');
    var strong = document.createElement('strong');
    strong.textContent = label + ' ';
    p.appendChild(strong);
    p.appendChild(document.createTextNode(text));
    parent.appendChild(p);
  }

  function showRoute(latlng) {
    var g = graph;
    var home = nearestNode(g, latlng.lat, latlng.lng);
    var snapM = metersBetween(latlng.lat, latlng.lng, g.lat[home], g.lon[home]);
    routeLayer.clearLayers();
    resultEl.textContent = '';

    if (snapM > MAX_SNAP_M) {
      line(resultEl, 'Too far from a street.', 'Click closer to the Indian Hills area.');
      return;
    }

    var shortRun = dijkstra(g, home, g.len);
    var safeRun = dijkstra(g, home, g.cost);
    var shortest = bestSchool(g, shortRun);
    var safer = bestSchool(g, safeRun);

    L.polyline(pathLatLngs(g, shortRun, shortest.school[3]), { color: '#1f5fbf', weight: 5, dashArray: '8 8' }).addTo(routeLayer);
    L.polyline(pathLatLngs(g, safeRun, safer.school[3]), { color: '#1f8f4a', weight: 6, opacity: 0.9 }).addTo(routeLayer);
    L.circleMarker([g.lat[home], g.lon[home]], { radius: 8, color: '#000', weight: 2, fillColor: '#ffd84a', fillOpacity: 1 })
      .bindTooltip('Your home').addTo(routeLayer);

    line(resultEl, 'Shortest walk (blue dashed):', shortest.school[0] + ' Elementary, ' + km(shortest.walked) + ', about ' + minutes(shortest.walked) + ' min');
    line(resultEl, 'Safer walk (green):', safer.school[0] + ' Elementary, ' + km(safeRun.walked[safer.school[3]]) + ', about ' + minutes(safeRun.walked[safer.school[3]]) + ' min');
    var extra = safeRun.walked[safer.school[3]] - shortest.walked;
    if (safer.school[0] === shortest.school[0] && Math.abs(extra) < 15) {
      line(resultEl, 'Result:', 'The shortest walk is also the safer walk.');
    } else if (extra > 0) {
      line(resultEl, 'Result:', 'The safer walk is about ' + Math.round(extra) + ' m longer.');
    }
  }

  function addSchools(g) {
    g.schools.forEach(function (s) {
      L.marker([s[1], s[2]], { title: s[0] + ' Elementary', alt: s[0] + ' Elementary' })
        .bindTooltip(s[0] + ' Elementary', { permanent: false }).addTo(map);
    });
    L.rectangle([[38.9335, -95.2640], [38.9560, -95.2455]], { color: '#1f4d2f', weight: 2, dashArray: '6 6', fill: false, interactive: false })
      .bindTooltip('Indian Hills (approximate)', { sticky: true }).addTo(map);
  }

  resultEl.textContent = 'Loading street data\u2026';
  fetch(DATA_URL).then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }).then(function (raw) {
    graph = buildGraph(raw);
    addSchools(graph);
    map.on('click', function (ev) { showRoute(ev.latlng); });
    showRoute(L.latLng(38.9447, -95.2548));
  }).catch(function () {
    resultEl.textContent = 'Sorry, the street data could not be loaded. Please try again later.';
  });
})();
