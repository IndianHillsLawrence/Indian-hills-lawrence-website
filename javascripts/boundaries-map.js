(function () {
  'use strict';

  var mapElement = document.getElementById('neighborhood-boundary-map');
  if (!mapElement) return;

  var details = mapElement.closest('details');
  var map = null;
  var streetLabels = null;
  var activeHug = null;
  var hugTimer = null;
  var nextAnimal = 0;
  var lawrenceLoopUrl = 'https://www.lawrenceks.gov/City/PRC/Parks-Outdoors/Lawrence-Loop';
  var transitRoutesUrl = 'https://lawrencetransit.org/routes/';
  if (details) {
    var summary = details.querySelector('summary');
    var closeButtons = details.querySelectorAll('.close-boundary-map');
    if (summary && closeButtons.length) {
      summary.addEventListener('click', function (event) {
        if (details.open) event.preventDefault();
      });
      closeButtons.forEach(function (button) {
        button.addEventListener('click', function () {
          clearHug();
          details.open = false;
          summary.focus();
        });
        button.hidden = false;
      });
    }
  }
  var categoryColors = {
    home: '#a94f2f',
    church: '#7651a8',
    school: '#176b9b',
    park: '#287a45',
    trail: '#a55a0b',
    amenity: '#006c73',
    bus: '#9b2861',
    crosswalk: '#b04a15',
    schoolCrossing: '#7f4b9e',
    schoolFlasher: '#b06100',
    beacon: '#a43f25',
    sidewalk: '#235e9d',
    safeRoute: '#c53481',
    speed: '#534fa1',
    schoolZone: '#ba7600',
    utility: '#4b5070',
    other: '#68727d'
  };

  function showError(message, error) {
    if (map) {
      map.remove();
      map = null;
    }
    mapElement.textContent = message;
    console.error('Neighborhood map could not be loaded.', error);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }[character];
    });
  }

  function featuresOfKind(features, kind) {
    return {
      type: 'FeatureCollection',
      features: features.filter(function (feature) {
        return feature.properties && feature.properties.kind === kind;
      })
    };
  }

  function heartSvg(color) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<path d="M12 21 C10 19 2 14 2 8.5 C2 3.5 8 -0.5 12 5 ' +
      'C16 -0.5 22 3.5 22 8.5 C22 14 14 19 12 21 Z" fill="' + color +
      '" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>';
  }

  function heartMarker(latlng, category, className, size, symbol) {
    return L.marker(latlng, {
      icon: L.divIcon({
        className: className,
        html: heartSvg(categoryColors[category] || categoryColors.other) +
          (symbol ? '<span class="map-marker-letter" aria-hidden="true">' + escapeHtml(symbol) + '</span>' : ''),
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2]
      }),
      keyboard: false
    });
  }

  function bindPublicSite(feature, layer) {
    var siteId = feature.properties && feature.properties.publicSite;
    if (!siteId) return;
    var site = document.getElementById(siteId);
    var siteList = document.getElementById('public-site-addresses');
    if (!site || !siteList || !siteList.contains(site)) {
      throw new Error('Public site details are missing for ' + siteId);
    }
    var name = site.querySelector('strong');
    var address = site.querySelector('span');
    if (!name || !address) throw new Error('Public site name or address is missing for ' + siteId);
    layer.bindPopup('<strong>' + escapeHtml(name.textContent) + '</strong><br>' +
      escapeHtml(address.textContent), { autoPan: false });
    return name.textContent;
  }

  function clearHug() {
    if (hugTimer !== null) window.clearTimeout(hugTimer);
    hugTimer = null;
    if (activeHug) activeHug.remove();
    activeHug = null;
  }

  function hugHome(layer) {
    clearHug();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var animals = document.querySelectorAll('.neighbor-peek .neighbor-illustration');
    var cardAnimal = document.querySelector('#boundaries .neighbor-illustration');
    if (!animals.length || !cardAnimal) return;

    var mapRect = mapElement.getBoundingClientRect();
    var animalRect = cardAnimal.getBoundingClientRect();
    var point = map.latLngToContainerPoint(layer.getLatLng());
    var originVisible = animalRect.bottom > 0 && animalRect.top < window.innerHeight;
    var startX = originVisible ? animalRect.left + animalRect.width / 2 : mapRect.right - 45;
    var startY = originVisible ? animalRect.top + animalRect.height / 2 : mapRect.top + 10;
    var endX = mapRect.left + point.x;
    var endY = mapRect.top + point.y;
    var overlay = document.createElement('div');
    var animal = document.createElement('div');
    var house = document.createElement('div');
    overlay.className = 'home-hug-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    animal.className = 'home-hug-animal';
    animal.style.left = startX + 'px';
    animal.style.top = startY + 'px';
    animal.style.setProperty('--hug-dx', (endX - startX - 18) + 'px');
    animal.style.setProperty('--hug-dy', (endY - startY) + 'px');
    animal.appendChild(animals[nextAnimal].cloneNode(true));
    nextAnimal = (nextAnimal + 1) % animals.length;
    house.className = 'home-hug-house';
    house.style.left = endX + 'px';
    house.style.top = endY + 'px';
    house.innerHTML = '<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">' +
      '<path d="M7 29 32 8l25 21" fill="#b85d4d" stroke="#573d32" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M14 27v27h36V27L32 12Z" fill="#fff2cb" stroke="#573d32" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M27 54V38h10v16" fill="#af7453" stroke="#573d32" stroke-width="2"/>' +
      '<path d="M5 38c2 12 10 15 18 11m36-11c-2 12-10 15-18 11" fill="none" stroke="#a06f57" stroke-width="5" stroke-linecap="round"/>' +
      '</svg>';
    overlay.appendChild(house);
    overlay.appendChild(animal);
    document.body.appendChild(overlay);
    activeHug = overlay;
    hugTimer = window.setTimeout(clearHug, 2400);
  }

  function enableMarkerZoom(layer, name, onZoom) {
    function zoomToMarker() {
      if (!layer.getPopup()) map.closePopup();
      map.setView(layer.getLatLng(), Math.max(map.getZoom(), 18), { animate: false });
      if (onZoom) onZoom(layer);
    }

    layer.on('click', zoomToMarker);
    layer.on('add', function () {
      var element = layer.getElement();
      element.setAttribute('tabindex', '0');
      element.setAttribute('role', 'button');
      element.setAttribute('aria-label', name ?
        'Zoom in on ' + name + (layer.getPopup() ? ' and show details' : '') :
        'Zoom in on map point');
      element.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          zoomToMarker();
          if (layer.getPopup()) layer.openPopup();
        }
      });
    });
  }

  function addStreetLabels(features) {
    streetLabels = L.layerGroup();
    features.forEach(function (feature) {
      var name = feature.properties && feature.properties.name;
      var coordinates = feature.geometry && feature.geometry.coordinates;
      if (!name || !coordinates || coordinates.length < 2) return;

      var icon = L.divIcon({
        className: 'street-name-label',
        html: escapeHtml(name),
        iconSize: [160, 16],
        iconAnchor: [80, 8]
      });
      L.marker([coordinates[1], coordinates[0]], {
        icon: icon,
        interactive: false,
        keyboard: false
      }).addTo(streetLabels);
    });
  }

  function updateStreetLabels() {
    if (!map || !streetLabels) return;
    if (map.getZoom() >= 15.5) {
      if (!map.hasLayer(streetLabels)) streetLabels.addTo(map);
    } else if (map.hasLayer(streetLabels)) {
      map.removeLayer(streetLabels);
    }
  }

  function addMapKey(categoryLayers, boundaryOutlines) {
    var entries = [
      { id: 'home', category: 'home', label: 'Homes / residential points' },
      { id: 'church', category: 'church', label: 'Churches' },
      { id: 'school', category: 'school', label: 'Schools' },
      { id: 'park', category: 'park', label: 'Parks' },
      { id: 'trail', category: 'trail', label: 'Trails', line: true },
      { id: 'loop', category: 'trail', label: 'Lawrence Loop access', href: lawrenceLoopUrl },
      { id: 'amenity', category: 'amenity', label: 'Park / school amenities' },
      { id: 'utility', category: 'utility', label: 'City utility' },
      { id: 'busStops', category: 'bus', label: 'Bus stops' },
      { id: 'busRoutes', category: 'bus', label: 'Bus routes 5, 7, 11', line: true, bus: true, href: transitRoutesUrl },
      { id: 'crosswalk', category: 'crosswalk', label: 'Marked crosswalks', line: true },
      { id: 'schoolCrossing', category: 'schoolCrossing', label: 'Crossing guard locations', href: 'https://www.lawrenceks.gov/City/MPO/School-Area-Traffic-Control-Crossing-Guards' },
      { id: 'schoolFlasher', category: 'schoolFlasher', label: 'School warning flashers' },
      { id: 'beacon', category: 'beacon', label: 'Pedestrian beacons' },
      { id: 'sidewalk', category: 'sidewalk', label: 'Sidewalks and paths', line: true },
      { id: 'safeRoute', category: 'safeRoute', label: 'Suggested school routes', line: true, href: 'https://ldchealth.org/266/Be-Active-Safe-Routes' },
      { id: 'speed', category: 'speed', label: 'Street speed limits', line: true, href: 'https://www.keepkidsalivedrive25.org/' },
      { id: 'schoolZone', category: 'schoolZone', label: 'School zone (approx.)', line: true }
    ];
    var control = L.control({ position: 'topright' });

    control.onAdd = function () {
      var container = L.DomUtil.create('div', 'map-key leaflet-control');
      var heading = document.createElement('strong');
      var list = document.createElement('ul');
      container.setAttribute('role', 'group');
      container.setAttribute('aria-label', 'Map key');
      heading.className = 'map-key-title';
      heading.textContent = 'Map key (scroll for more)';
      list.className = 'map-key-list';
      container.appendChild(heading);

      function selectCategory(selected) {
        clearHug();
        map.closePopup();
        Object.keys(categoryLayers).forEach(function (category) {
          var layer = categoryLayers[category];
          var show = selected === 'all' || selected === category;
          if (show && !map.hasLayer(layer)) layer.addTo(map);
          if (!show && map.hasLayer(layer)) map.removeLayer(layer);
        });
        boundaryOutlines.forEach(function (outline) { outline.bringToFront(); });
      }

      [{ id: 'all', label: 'Show all' }].concat(entries).forEach(function (entry) {
        var item = document.createElement('li');
        var radio = document.createElement('input');
        var label = document.createElement('label');
        item.className = 'map-key-item';
        radio.type = 'radio';
        radio.name = 'map-category';
        radio.id = 'map-category-' + entry.id;
        radio.value = entry.id;
        radio.checked = entry.id === 'all';
        radio.addEventListener('change', function () { selectCategory(entry.id); });
        label.htmlFor = radio.id;
        label.textContent = entry.label;
        item.appendChild(radio);
        if (entry.category) {
          var swatch = document.createElement('span');
          swatch.className = 'map-key-swatch';
          swatch.setAttribute('aria-hidden', 'true');
          if (entry.line) {
            swatch.className += ' map-key-line-swatch';
            swatch.style.borderTopColor = categoryColors[entry.category];
          } else {
            swatch.innerHTML = heartSvg(categoryColors[entry.category]);
          }
          item.appendChild(swatch);
        }
        item.appendChild(label);
        if (entry.href) {
          var link = document.createElement('a');
          link.href = entry.href;
          link.textContent = 'info';
          link.setAttribute('aria-label', entry.label + ' information');
          item.appendChild(link);
        }
        list.appendChild(item);
      });

      container.appendChild(list);
      var letters = document.createElement('div');
      letters.className = 'map-key-letters';
      ['P Playground; W Swings', 'G Garden; B Baseball', 'S Shelter; F Field / track',
        'T Tennis; V Volleyball', 'L Little Free Library', 'U Utility'].forEach(function (line) {
        var row = document.createElement('div');
        row.textContent = line;
        letters.appendChild(row);
      });
      container.appendChild(letters);
      L.DomEvent.disableClickPropagation(container);
      L.DomEvent.disableScrollPropagation(container);
      L.DomEvent.on(container, 'keydown', L.DomEvent.stopPropagation);
      return container;
    };

    control.addTo(map);
  }

  function initializeMap() {
    if (map) {
      map.invalidateSize();
      return;
    }
    if (!window.L) {
      showError(
        'The interactive map library did not load. Use the static map image below instead.',
        new Error('Leaflet is unavailable.')
      );
      return;
    }

    mapElement.textContent = '';
    map = L.map(mapElement, {
      zoomControl: true,
      zoomSnap: 0.5,
      minZoom: 13,
      maxZoom: 19
    });
    map.on('movestart', clearHug);

    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}', {
      maxNativeZoom: 16,
      maxZoom: 19,
      opacity: 0.42
    }).addTo(map);
    map.attributionControl.setPrefix(false);
    map.attributionControl.addAttribution('Sources: &copy; <a href="https://geoportal-lawrenceks.hub.arcgis.com/">City of Lawrence and Douglas County GIS</a>; <a href="https://lawrencetransit.org/data/">Lawrence Transit</a>; &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>; &copy; Esri, USGS, NOAA');
    fetch('data/indian-hills-map.geojson')
      .then(function (response) {
        if (!response.ok) throw new Error('Map data request failed with status ' + response.status);
        return response.json();
      })
      .then(function (data) {
        var features = Array.isArray(data.features) ? data.features : [];
        var boundaryData = featuresOfKind(features, 'boundary');
        var approvedBoundaryData = featuresOfKind(features, 'approved-boundary');
        var addedBoundaryData = featuresOfKind(features, 'added-boundary');
        var roadsData = featuresOfKind(features, 'street');
        var addressData = featuresOfKind(features, 'address-point');
        var labelsData = featuresOfKind(features, 'street-label');
        var facilityData = featuresOfKind(features, 'facility-point');
        var trailData = featuresOfKind(features, 'trail');
        var accessData = featuresOfKind(features, 'trail-access');
        var amenityData = featuresOfKind(features, 'amenity');
        var busRouteData = featuresOfKind(features, 'bus-route');
        var busStopData = featuresOfKind(features, 'bus-stop');
        var safetyKinds = ['crosswalk', 'schoolCrossing', 'schoolFlasher', 'beacon', 'sidewalk', 'safeRoute', 'speed', 'schoolZone'];

        if (!boundaryData.features.length || !approvedBoundaryData.features.length ||
            !addedBoundaryData.features.length || !roadsData.features.length ||
            !addressData.features.length || !labelsData.features.length ||
            !facilityData.features.length || !trailData.features.length || !accessData.features.length ||
            !amenityData.features.length || !busRouteData.features.length || !busStopData.features.length ||
            safetyKinds.some(function (kind) { return !featuresOfKind(features, kind).features.length; })) {
          throw new Error('Map data is missing boundary, street, address-point, facility, trail, amenity, transit, or safety features.');
        }

        var categoryLayers = {};
        ['home', 'church', 'school', 'park', 'trail', 'loop', 'amenity', 'utility', 'busStops', 'busRoutes']
          .concat(safetyKinds)
          .forEach(function (category) {
            categoryLayers[category] = L.featureGroup().addTo(map);
          });

        var boundaryLayer = L.geoJSON(boundaryData, {
          style: {
            stroke: false,
            fillColor: '#c8ddc4',
            fillOpacity: 0.36
          }
        }).addTo(map);

        L.geoJSON(roadsData, {
          style: {
            color: '#fffdf8',
            weight: 6,
            opacity: 0.92,
            lineCap: 'round',
            lineJoin: 'round'
          }
        }).addTo(map);
        L.geoJSON(roadsData, {
          style: {
            color: '#738875',
            weight: 2,
            opacity: 0.95,
            lineCap: 'round',
            lineJoin: 'round'
          }
        }).addTo(map);

        function bindSafetyDetails(feature, layer) {
          var properties = feature.properties;
          layer.bindPopup('<strong>' + escapeHtml(properties.name) + '</strong>' +
            (properties.details ? '<br>' + escapeHtml(properties.details) : ''), { autoPan: false });
        }

        ['speed', 'sidewalk', 'safeRoute', 'crosswalk', 'schoolZone'].forEach(function (kind) {
          L.geoJSON(featuresOfKind(features, kind), {
            style: {
              className: 'safety-' + kind,
              color: categoryColors[kind],
              weight: kind === 'safeRoute' || kind === 'schoolZone' ? 5 : 3,
              opacity: 0.85,
              fillOpacity: 0.45,
              dashArray: kind === 'speed' ? '3 6' : (kind === 'safeRoute' || kind === 'schoolZone' ? '8 5' : null)
            },
            onEachFeature: function (feature, layer) {
              bindSafetyDetails(feature, layer);
              if (kind === 'speed') layer.bindTooltip(escapeHtml(feature.properties.name));
            }
          }).addTo(categoryLayers[kind]);
        });

        var trailLayer = L.geoJSON(trailData, {
          style: {
            className: 'park-trail',
            color: categoryColors.trail,
            weight: 3,
            dashArray: '8 5',
            lineCap: 'round',
            interactive: false
          }
        }).addTo(categoryLayers.trail);

        L.geoJSON(busRouteData, {
          style: {
            className: 'bus-route',
            color: categoryColors.bus,
            weight: 4,
            dashArray: '10 5',
            lineCap: 'round',
            interactive: false
          }
        }).addTo(categoryLayers.busRoutes);

        var approvedBoundaryLayer = L.geoJSON(approvedBoundaryData, {
          style: {
            className: 'boundary-outline approved-boundary',
            color: '#1f4d2f',
            weight: 4,
            opacity: 1,
            fill: false
          }
        }).addTo(map);

        var addedBoundaryLayer = L.geoJSON(addedBoundaryData, {
          style: {
            className: 'boundary-outline added-boundary',
            color: '#1f4d2f',
            weight: 4,
            opacity: 1,
            dashArray: '2 8',
            lineCap: 'round'
          }
        }).addTo(map);

        L.geoJSON(addressData, {
          filter: function (feature) {
            return feature.properties.category !== 'other' && !feature.properties.duplicateFacility;
          },
          pointToLayer: function (feature, latlng) {
            var category = feature.properties && feature.properties.category;
            return heartMarker(latlng, category, 'address-point-marker', 10);
          },
          onEachFeature: function (feature, layer) {
            var siteName = bindPublicSite(feature, layer);
            enableMarkerZoom(layer, siteName, feature.properties.category === 'home' ? hugHome : null);
            categoryLayers[feature.properties.category].addLayer(layer);
          }
        });

        var facilityLayer = L.geoJSON(facilityData, {
          pointToLayer: function (feature, latlng) {
            var category = feature.properties && feature.properties.category;
            var name = feature.properties && feature.properties.name;
            if (name === 'Naismith Valley Park') {
              latlng = L.latLng(latlng.lat, -95.25278);
            }
            return heartMarker(latlng, category, 'facility-point-marker', 18, feature.properties.symbol);
          },
          onEachFeature: function (feature, layer) {
            var name = feature.properties && feature.properties.name;
            bindPublicSite(feature, layer);
            if (!feature.properties.publicSite && feature.properties.details) {
              layer.bindPopup('<strong>' + escapeHtml(name) + '</strong><br>' +
                escapeHtml(feature.properties.details), { autoPan: false });
            }
            enableMarkerZoom(layer, name);
            categoryLayers[feature.properties.category].addLayer(layer);
            if (name) {
              var direction = 'top';
              var offset = [0, -5];
              if (name === 'Native American Student Services') {
                direction = 'left';
                offset = [-10, 0];
              } else if (name === 'Billy Mills Middle School') {
                direction = 'bottom';
                offset = [0, 5];
              } else if (name === 'Broken Arrow Park') {
                direction = 'left';
                offset = [-10, 0];
              } else if (name === 'Naismith Valley Park') {
                direction = 'bottom';
                offset = [0, 5];
              }
              layer.bindTooltip(escapeHtml(name), {
                permanent: feature.properties.category !== 'utility',
                direction: direction,
                className: 'facility-name-label',
                offset: offset
              });
            }
          }
        });

        var accessLayer = L.geoJSON(accessData, {
          pointToLayer: function (feature, latlng) {
            return heartMarker(latlng, 'trail', 'facility-point-marker', 18);
          },
          onEachFeature: function (feature, layer) {
            var name = feature.properties.name;
            layer.bindPopup('<strong><a href="' + lawrenceLoopUrl + '">' + escapeHtml(name) +
              '</a></strong><br>Broken Arrow Park', { autoPan: false });
            enableMarkerZoom(layer, name);
            layer.bindTooltip(escapeHtml(name), {
              direction: 'bottom',
              className: 'facility-name-label',
              offset: [0, 5]
            });
          }
        }).addTo(categoryLayers.loop);

        L.geoJSON(amenityData, {
          pointToLayer: function (feature, latlng) {
            return heartMarker(latlng, 'amenity', 'amenity-point-marker', 18, feature.properties.symbol);
          },
          onEachFeature: function (feature, layer) {
            var name = feature.properties.name;
            var details = feature.properties.details;
            layer.bindPopup('<strong>' + escapeHtml(name) + '</strong>' +
              (details ? '<br>' + escapeHtml(details) : ''), { autoPan: false });
            enableMarkerZoom(layer, name);
            layer.bindTooltip(escapeHtml(name), {
              direction: 'top',
              className: 'facility-name-label',
              offset: [0, -5]
            });
          }
        }).addTo(categoryLayers.amenity);

        L.geoJSON(busStopData, {
          pointToLayer: function (feature, latlng) {
            return heartMarker(latlng, 'bus', 'bus-stop-marker', 18, 'B');
          },
          onEachFeature: function (feature, layer) {
            var name = feature.properties.name;
            layer.bindPopup('<strong>' + escapeHtml(name) + '</strong><br>Routes: ' +
              escapeHtml(feature.properties.routes.join(', ')) + '<br><a href="' +
              transitRoutesUrl + '">Routes and schedules</a>', { autoPan: false });
            enableMarkerZoom(layer, name);
            layer.bindTooltip(escapeHtml(name), {
              direction: 'top',
              className: 'facility-name-label',
              offset: [0, -5]
            });
          }
        }).addTo(categoryLayers.busStops);

        ['schoolCrossing', 'schoolFlasher', 'beacon'].forEach(function (kind) {
          L.geoJSON(featuresOfKind(features, kind), {
            pointToLayer: function (feature, latlng) {
              return heartMarker(latlng, kind, 'safety-point-marker', 18, feature.properties.symbol);
            },
            onEachFeature: function (feature, layer) {
              bindSafetyDetails(feature, layer);
              enableMarkerZoom(layer, feature.properties.name);
              layer.bindTooltip(escapeHtml(feature.properties.name), {
                direction: 'top',
                className: 'facility-name-label',
                offset: [0, -5]
              });
            }
          }).addTo(categoryLayers[kind]);
        });

        addMapKey(categoryLayers, [approvedBoundaryLayer, addedBoundaryLayer]);
        addStreetLabels(labelsData.features);
        map.fitBounds(
          L.featureGroup([boundaryLayer, facilityLayer, trailLayer, accessLayer]).getBounds(),
          { padding: [32, 32], maxZoom: 16 }
        );
        map.on('zoomend', updateStreetLabels);
        updateStreetLabels();
        map.invalidateSize();
      })
      .catch(function (error) {
        showError('The map could not be loaded. Please try the static map image below.', error);
      });
  }

  if (details && !details.open) {
    details.addEventListener('toggle', function () {
      if (details.open) window.requestAnimationFrame(initializeMap);
    });
  } else {
    initializeMap();
  }
})();
