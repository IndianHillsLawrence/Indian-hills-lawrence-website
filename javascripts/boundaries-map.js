(function () {
  'use strict';

  var mapElement = document.getElementById('neighborhood-boundary-map');
  if (!mapElement) return;

  var details = mapElement.closest('details');
  var map = null;
  var streetLabels = null;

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
    L.control.scale({ imperial: true, metric: true }).addTo(map);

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

        if (!boundaryData.features.length || !roadsData.features.length ||
            !addressData.features.length || !labelsData.features.length) {
          throw new Error('Map data is missing boundary, street, street-label, or address-point features.');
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
            return L.circleMarker(latlng, {
              radius: 3.5,
              color: '#ffffff',
              weight: 1,
              fillColor: '#a94f2f',
              fillOpacity: 0.94,
              className: 'address-point-marker'
            });
          }
        }).addTo(map);

        addStreetLabels(labelsData.features);
        map.fitBounds(boundaryLayer.getBounds(), { padding: [24, 24], maxZoom: 16 });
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
