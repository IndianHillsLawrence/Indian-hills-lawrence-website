const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '..', 'javascripts', 'boundaries-map.js'), 'utf8');

test('both map close buttons close the map and restore focus', () => {
  let focused = 0;
  const summary = { addEventListener() {}, focus() { focused++; } };
  const buttons = [0, 1].map(() => ({
    hidden: true,
    addEventListener(type, handler) { if (type === 'click') this.click = handler; }
  }));
  const details = {
    open: false,
    querySelector: () => summary,
    querySelectorAll: () => buttons,
    addEventListener() {}
  };
  const mapElement = { closest: () => details };
  const document = { getElementById: () => mapElement };
  vm.runInNewContext(script, { document });

  buttons.forEach((button, index) => {
    assert.equal(button.hidden, false);
    details.open = true;
    button.click();
    assert.equal(details.open, false);
    assert.equal(focused, index + 1);
  });
});

test('residential hearts alternate animal hugs, including by keyboard, and respect reduced motion', async () => {
  let toggle;
  let reducedMotion = false;
  let overlay = null;
  let moveStart;
  const markerLayers = {};
  const details = {
    open: false,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener(type, handler) { if (type === 'toggle') toggle = handler; }
  };
  const mapElement = {
    closest: () => details,
    getBoundingClientRect: () => ({ left: 20, top: 100, right: 520 })
  };
  const map = {
    attributionControl: { setPrefix() {}, addAttribution() {} },
    fitBounds() {}, invalidateSize() {}, closePopup() {},
    on(type, handler) { if (type === 'movestart') moveStart = handler; },
    getZoom: () => 14,
    setView() { if (moveStart) moveStart(); },
    latLngToContainerPoint: () => ({ x: 200, y: 200 }),
    hasLayer: () => false
  };
  const simpleLayer = { addTo() { return this; }, bringToFront() {} };
  function node() {
    return {
      children: [],
      style: { setProperty(name, value) { this[name] = value; } },
      setAttribute() {},
      appendChild(child) { this.children.push(child); },
      remove() { if (overlay === this) overlay = null; }
    };
  }
  const animals = ['raccoon', 'squirrel'].map((name) => ({ cloneNode: () => ({ name }) }));
  const document = {
    getElementById: () => mapElement,
    querySelectorAll: () => animals,
    querySelector: () => ({ getBoundingClientRect: () => ({ left: 50, top: 30, bottom: 80, width: 40, height: 50 }) }),
    createElement: node,
    body: { appendChild(child) { overlay = child; } }
  };
  const L = {
    map: () => map,
    tileLayer: () => simpleLayer,
    control: () => ({ addTo() {} }),
    layerGroup: () => simpleLayer,
    featureGroup(layers) {
      if (layers) return { getBounds: () => ({}) };
      return { addTo() { return this; }, addLayer() {} };
    },
    geoJSON(data, options) {
      if (data.features[0] && data.features[0].properties.kind === 'address-point') {
        for (const feature of data.features) {
          const events = {};
          const element = {
            setAttribute() {},
            addEventListener(type, handler) { events[type] = handler; }
          };
          const layer = {
            on(type, handler) { events[type] = handler; },
            getElement: () => element,
            getLatLng: () => ({}),
            getPopup: () => null
          };
          markerLayers[feature.properties.category] = events;
          options.onEachFeature(feature, layer);
          events.add();
        }
      }
      return simpleLayer;
    }
  };
  const kinds = ['boundary', 'approved-boundary', 'added-boundary', 'street', 'street-label', 'facility-point', 'trail', 'trail-access', 'amenity', 'bus-route', 'bus-stop', 'crosswalk', 'schoolCrossing', 'schoolFlasher', 'beacon', 'sidewalk', 'safeRoute', 'speed', 'schoolZone'];
  const features = kinds.map((kind) => ({ properties: { kind } })).concat(
    ['home', 'church'].map((category) => ({ properties: { kind: 'address-point', category } }))
  );
  const fetch = async () => ({ ok: true, json: async () => ({ features }) });
  const window = {
    L, innerHeight: 800, requestAnimationFrame: (callback) => callback(),
    matchMedia: () => ({ matches: reducedMotion }),
    setTimeout: () => 1, clearTimeout() {}
  };
  vm.runInNewContext(script, { document, window, L, fetch, console });
  details.open = true;
  toggle();
  await new Promise(setImmediate);

  markerLayers.home.click();
  assert.equal(overlay.children[1].children[0].name, 'raccoon');
  markerLayers.home.keydown({ key: 'Enter', preventDefault() {}, stopPropagation() {} });
  assert.equal(overlay.children[1].children[0].name, 'squirrel');
  markerLayers.church.click();
  assert.equal(overlay, null);
  reducedMotion = true;
  markerLayers.home.click();
  assert.equal(overlay, null);
});

test('map key isolates each category and restores all without showing duplicate park points', async () => {
  let toggle;
  let filter;
  const activeLayers = new Set();
  const categoryLayers = [];
  const elements = [];
  const details = {
    open: false,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener(type, handler) { if (type === 'toggle') toggle = handler; }
  };
  const mapElement = { closest: () => details };
  const map = {
    attributionControl: { setPrefix() {}, addAttribution() {} },
    fitBounds() {}, on() {}, invalidateSize() {}, closePopup() {},
    getZoom: () => 14,
    hasLayer: (layer) => activeLayers.has(layer),
    removeLayer: (layer) => activeLayers.delete(layer)
  };
  const layer = { addTo() { return this; }, bringToFront() {} };
  function element(tag) {
    const node = {
      tag, children: [], events: {}, style: {},
      appendChild(child) { this.children.push(child); },
      setAttribute() {},
      addEventListener(type, handler) { this.events[type] = handler; }
    };
    elements.push(node);
    return node;
  }
  const L = {
    map: () => map,
    tileLayer: () => layer,
    control: () => ({ addTo() { this.onAdd(); } }),
    DomUtil: { create: () => element('div') },
    DomEvent: { disableClickPropagation() {}, disableScrollPropagation() {}, on() {}, stopPropagation() {} },
    geoJSON(data, options) {
      if (options.filter) filter = options.filter;
      return layer;
    },
    layerGroup: () => layer,
    featureGroup(layers) {
      if (layers) return { getBounds: () => ({}) };
      const group = { addTo() { activeLayers.add(this); return this; } };
      categoryLayers.push(group);
      return group;
    }
  };
  const kinds = ['boundary', 'approved-boundary', 'added-boundary', 'street', 'address-point', 'street-label', 'facility-point', 'trail', 'trail-access', 'amenity', 'bus-route', 'bus-stop', 'crosswalk', 'schoolCrossing', 'schoolFlasher', 'beacon', 'sidewalk', 'safeRoute', 'speed', 'schoolZone'];
  const features = kinds.map((kind) => ({ properties: { kind } }));
  const fetch = async () => ({ ok: true, json: async () => ({ features }) });
  const document = { getElementById: () => mapElement, createElement: element };
  const window = { L, requestAnimationFrame: (callback) => callback() };
  vm.runInNewContext(script, { document, window, L, fetch, console });
  details.open = true;
  toggle();
  await new Promise(setImmediate);

  assert.equal(typeof filter, 'function');
  assert.equal(filter({ properties: { category: 'park', duplicateFacility: 'Naismith Valley Park' } }), false);
  assert.equal(filter({ properties: { category: 'park' } }), true);
  assert.equal(filter({ properties: { category: 'home' } }), true);

  const radios = elements.filter((node) => node.tag === 'input');
  assert.equal(radios[0].checked, true);
  assert.equal(activeLayers.size, categoryLayers.length);
  radios.slice(1).forEach((radio, index) => {
    radio.events.change();
    assert.deepEqual([...activeLayers], [categoryLayers[index]]);
  });
  radios[0].events.change();
  assert.equal(activeLayers.size, categoryLayers.length);
  assert.ok(categoryLayers.every((group) => activeLayers.has(group)));
});

test('Loop access is at the mapped trail from Broken Arrow Park', () => {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'indian-hills-map.geojson'), 'utf8'));
  const access = data.features.find((feature) => feature.properties.kind === 'trail-access');
  const trail = data.features.find((feature) => feature.properties.sourceWay === 382150799);
  assert.ok(access);
  assert.ok(trail);
  assert.deepEqual(access.geometry.coordinates, trail.geometry.coordinates[0]);
});

test('amenity markers distinguish playgrounds, swings, courts, and facilities', () => {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'indian-hills-map.geojson'), 'utf8'));
  const amenities = data.features.filter((feature) => feature.properties.kind === 'amenity');
  const library = data.features.find((feature) =>
    feature.properties.kind === 'facility-point' && feature.properties.name === 'Little Free Library');
  const sources = amenities.flatMap((feature) => feature.properties.sourceWays);
  assert.deepEqual(new Set(amenities.map((feature) => feature.properties.symbol)), new Set(['P', 'W', 'G', 'B', 'S', 'F', 'T', 'V']));
  assert.ok(library);
  assert.equal(library.properties.category, 'amenity');
  assert.equal(library.properties.symbol, 'L');
  assert.ok(library.properties.details.includes('25th and Belle Crest'));
  const staticMap = fs.readFileSync(path.join(__dirname, '..', 'images', 'indian-hills-boundaries.svg'), 'utf8');
  assert.match(staticMap, /<title>Little Free Library \(approximate\)<\/title>/);
  assert.match(staticMap, /L Library\*/);
  assert.equal(amenities.filter((feature) => feature.properties.symbol === 'P').length, 3);
  assert.equal(amenities.filter((feature) => feature.properties.symbol === 'W').length, 2);
  assert.ok(amenities.find((feature) => feature.properties.symbol === 'V').properties.details.includes('unconfirmed'));
  assert.equal(sources.length, new Set(sources).size);
  assert.ok(amenities.every((feature) => feature.geometry.type === 'Point' && feature.properties.name));
});

test('nearby bus stops have their served routes mapped nearby', () => {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'indian-hills-map.geojson'), 'utf8'));
  const stops = data.features.filter((feature) => feature.properties.kind === 'bus-stop');
  const routes = data.features.filter((feature) => feature.properties.kind === 'bus-route');
  assert.deepEqual(new Set(stops.map((stop) => stop.properties.stopId)),
    new Set(['55', '43', '22', '401', '20', '402', '56', '21', '41', '23']));
  assert.deepEqual(new Set(routes.map((route) => route.properties.route)), new Set(['5', '7', '11']));

  function distanceToSegment(point, start, end) {
    const x = (start[0] - point[0]) * 86600;
    const y = (start[1] - point[1]) * 111000;
    const dx = (end[0] - start[0]) * 86600;
    const dy = (end[1] - start[1]) * 111000;
    const lengthSquared = dx * dx + dy * dy;
    const position = lengthSquared ? Math.max(0, Math.min(1, -(x * dx + y * dy) / lengthSquared)) : 0;
    return Math.hypot(x + position * dx, y + position * dy);
  }

  for (const stop of stops) {
    for (const routeNumber of stop.properties.routes) {
      const distances = routes.filter((route) => route.properties.route === routeNumber)
        .flatMap((route) => route.geometry.coordinates)
        .flatMap((line) => line.slice(1).map((end, index) =>
          distanceToSegment(stop.geometry.coordinates, line[index], end)));
      assert.ok(distances.length && Math.min(...distances) < 30,
        `Stop ${stop.properties.stopId} is missing nearby route ${routeNumber}`);
    }
  }
});

test('school safety map distinguishes reported locations from City records', () => {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'indian-hills-map.geojson'), 'utf8'));
  const features = (kind) => data.features.filter((feature) => feature.properties.kind === kind);
  for (const kind of ['crosswalk', 'sidewalk', 'safeRoute', 'speed', 'schoolFlasher', 'beacon']) {
    assert.ok(features(kind).length, `${kind} data is missing`);
  }
  assert.ok(features('safeRoute').every((route) => route.properties.schools.length > 0));
  assert.ok(features('speed').every((street) => street.properties.speedMph > 0));
  assert.ok(features('beacon').some((beacon) => beacon.properties.name.includes('HAWK')));

  const guard = features('schoolCrossing').find((crossing) =>
    crossing.properties.name.includes('27th and Louisiana'));
  assert.ok(guard.properties.details.includes('City GIS lists this location as unstaffed'));
  assert.ok(guard.properties.details.includes('not confirmed'));
  assert.ok(guard.properties.details.includes('3:11-3:41 p.m.'));
  assert.ok(guard.properties.details.includes('1:40-2:10 p.m. Wednesday'));
  assert.equal(features('schoolZone').length, 2);
  assert.ok(features('schoolZone').every((zone) =>
    zone.properties.details.includes('not a verified regulatory boundary')));
});
