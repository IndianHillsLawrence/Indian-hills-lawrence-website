(function () {
  'use strict';

  var mapElement = document.getElementById('neighborhood-boundary-map');
  if (!mapElement) return;

  var details = mapElement.closest('details');
  var map = null;
  var streetLabels = null;
  var categoryColors = {
    home: '#a94f2f',
    church: '#7651a8',
    school: '#176b9b',
    park: '#287a45',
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

  function addMapKey() {
    var entries = [
      { category: 'home', label: 'Homes / residential points' },
      { category: 'church', label: 'Churches' },
      { category: 'school', label: 'Schools' },
      { category: 'park', label: 'Parks' },
      { category: 'other', label: 'Other / non-residential' }
    ];
    var control = L.control({ position: 'topright' });

    control.onAdd = function () {
      var container = L.DomUtil.create('div', 'map-key leaflet-control');
      var heading = document.createElement('strong');
      var list = document.createElement('ul');
      container.setAttribute('role', 'group');
      container.setAttribute('aria-label', 'Map key');
      heading.className = 'map-key-title';
      heading.textContent = 'Map key';
      list.className = 'map-key-list';
      container.appendChild(heading);

      entries.forEach(function (entry) {
        var item = document.createElement('li');
        var swatch = document.createElement('span');
        var label = document.createElement('span');
        item.className = 'map-key-item';
        swatch.className = 'map-key-swatch';
        swatch.setAttribute('aria-hidden', 'true');
        swatch.style.backgroundColor = categoryColors[entry.category];
        label.textContent = entry.label;
        item.appendChild(swatch);
        item.appendChild(label);
        list.appendChild(item);
      });

      container.appendChild(list);
      L.DomEvent.disableClickPropagation(container);
      L.DomEvent.disableScrollPropagation(container);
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

    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}', {
      maxNativeZoom: 16,
      maxZoom: 19,
      opacity: 0.42,
      attribution: 'Hillshade &copy; Esri, USGS, NOAA'
    }).addTo(map);
    map.attributionControl.addAttribution('Roads, boundary, and address points &copy; City of Lawrence and Douglas County GIS');
    map.attributionControl.addAttribution('Facility locations geocoded with &copy; OpenStreetMap contributors');
    L.control.scale({ imperial: true, metric: true }).addTo(map);
    addMapKey();

    fetch('data/indian-hills-map.geojson')
      .then(function (response) {
        if (!response.ok) throw new Error('Map data request failed with status ' + response.status);
        return response.json();
      })
      .then(function (data) {
        var features = Array.isArray(data.features) ? data.features : [];
        var boundaryData = featuresOfKind(features, 'boundary');
        var roadsData = featuresOfKind(features, 'street');
        var addressData = featuresOfKind(features, 'address-point');
        var labelsData = featuresOfKind(features, 'street-label');
        var facilityData = featuresOfKind(features, 'facility-point');

        if (!boundaryData.features.length || !roadsData.features.length ||
            !addressData.features.length || !labelsData.features.length ||
            !facilityData.features.length) {
          throw new Error('Map data is missing boundary, street, street-label, address-point, or facility features.');
        }

        var boundaryLayer = L.geoJSON(boundaryData, {
          style: {
            className: 'boundary-outline',
            color: '#1f4d2f',
            weight: 4,
            opacity: 1,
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

        L.geoJSON(addressData, {
          pointToLayer: function (feature, latlng) {
            var category = feature.properties && feature.properties.category;
            return L.circleMarker(latlng, {
              radius: 3.5,
              color: '#ffffff',
              weight: 1,
              fillColor: categoryColors[category] || categoryColors.other,
              fillOpacity: 0.94,
              className: 'address-point-marker'
            });
          }
        }).addTo(map);

        var facilityLayer = L.geoJSON(facilityData, {
          pointToLayer: function (feature, latlng) {
            var category = feature.properties && feature.properties.category;
            var name = feature.properties && feature.properties.name;
            return L.circleMarker(latlng, {
              radius: 6,
              color: '#ffffff',
              weight: 2,
              fillColor: categoryColors[category] || categoryColors.other,
              fillOpacity: 1,
              className: 'facility-point-marker',
              title: name || ''
            });
          },
          onEachFeature: function (feature, layer) {
            var name = feature.properties && feature.properties.name;
            if (name) {
              var direction = 'top';
              var offset = [0, -5];
              if (name === 'Native American Student Services') {
                direction = 'left';
                offset = [-10, -44];
              } else if (name === 'Broken Arrow Park') {
                direction = 'left';
                offset = [-10, 0];
              } else if (name === 'Naismith Valley Park') {
                direction = 'right';
                offset = [10, 6];
              }
              layer.bindTooltip(escapeHtml(name), {
                permanent: true,
                direction: direction,
                className: 'facility-name-label',
                offset: offset
              });
            }
          }
        }).addTo(map);

        addStreetLabels(labelsData.features);
        map.fitBounds(
          L.featureGroup([boundaryLayer, facilityLayer]).getBounds(),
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
