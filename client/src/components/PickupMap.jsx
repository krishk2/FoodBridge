import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Navigation, ExternalLink, MapPin } from 'lucide-react';
import { resolveMediaUrl } from '../api/client.js';

const DEFAULT_CENTER = [17.4455, 78.3498]; // Hyderabad campus area

const CAMPUS_ORIGINS = [
  { label: 'Gachibowli Circle', lat: 17.4401, lng: 78.3489 },
  { label: 'Madhapur Metro', lat: 17.4483, lng: 78.3915 },
  { label: 'Kondapur Junction', lat: 17.4699, lng: 78.3578 },
  { label: 'Miyapur Depot', lat: 17.4969, lng: 78.3548 },
  { label: 'Secunderabad Station', lat: 17.4399, lng: 78.4983 },
];

function makePin(color = '#c4531a', label = '') {
  return L.divIcon({
    className: 'fb-pin-wrap',
    html: `<span class="fb-pin" style="background:${color}">${label}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -26],
  });
}

export function PickupMap({ lat, lng, title, address, city }) {
  const mapEl = useRef(null);
  const mapRef = useRef(null);
  const routeRef = useRef(null);
  const originMarkerRef = useRef(null);

  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
  const destLat = hasCoords ? lat : DEFAULT_CENTER[0];
  const destLng = hasCoords ? lng : DEFAULT_CENTER[1];

  const [originKey, setOriginKey] = useState('gps');
  const [routeInfo, setRouteInfo] = useState(null);
  const [routeError, setRouteError] = useState('');
  const [loadingRoute, setLoadingRoute] = useState(false);

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return undefined;

    const map = L.map(mapEl.current, { scrollWheelZoom: false }).setView([destLat, destLng], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    L.marker([destLat, destLng], { icon: makePin('#c4531a', 'M') })
      .addTo(map)
      .bindPopup(`<strong>${title || 'Mess pickup'}</strong><br/>${address || ''}${city ? `, ${city}` : ''}`)
      .openPopup();

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [destLat, destLng, title, address, city]);

  async function drawRoute(originLat, originLng, originLabel) {
    setLoadingRoute(true);
    setRouteError('');
    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson&steps=true`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Routing service unavailable right now.');
      const data = await res.json();
      const route = data.routes?.[0];
      if (!route) throw new Error('No driving route found between these points.');

      const map = mapRef.current;
      if (routeRef.current) map.removeLayer(routeRef.current);
      if (originMarkerRef.current) map.removeLayer(originMarkerRef.current);

      const latLngs = route.geometry.coordinates.map(([x, y]) => [y, x]);
      routeRef.current = L.polyline(latLngs, { color: '#c4531a', weight: 5, opacity: 0.88 }).addTo(map);
      originMarkerRef.current = L.marker([originLat, originLng], { icon: makePin('#1d5e3b', 'A') })
        .addTo(map)
        .bindPopup(`<strong>Start:</strong> ${originLabel}`);

      map.fitBounds(routeRef.current.getBounds(), { padding: [36, 36] });

      const steps = (route.legs?.[0]?.steps || [])
        .map((s) => s.maneuver?.instruction || (s.name ? `Continue on ${s.name}` : ''))
        .filter(Boolean)
        .slice(0, 6);

      setRouteInfo({
        originLabel,
        originLat,
        originLng,
        distanceKm: (route.distance / 1000).toFixed(1),
        durationMin: Math.max(1, Math.round(route.duration / 60)),
        steps,
      });
    } catch (err) {
      setRouteError(err.message);
    } finally {
      setLoadingRoute(false);
    }
  }

  function handleDirections() {
    setRouteError('');
    if (originKey === 'gps') {
      if (!navigator.geolocation) {
        setRouteError('Browser GPS unavailable — choose a landmark from the dropdown.');
        return;
      }
      setLoadingRoute(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => drawRoute(pos.coords.latitude, pos.coords.longitude, 'Your location'),
        () => {
          setLoadingRoute(false);
          setRouteError('Location permission denied — pick a nearby landmark instead.');
        },
        { timeout: 6000 },
      );
    } else {
      const lm = CAMPUS_ORIGINS[Number(originKey)];
      if (lm) drawRoute(lm.lat, lm.lng, lm.label);
    }
  }

  const gmapsUrl = routeInfo
    ? `https://www.google.com/maps/dir/?api=1&origin=${routeInfo.originLat},${routeInfo.originLng}&destination=${destLat},${destLng}&travelmode=driving`
    : `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}&travelmode=driving`;

  return (
    <div className="card info map-card">
      <div className="chat-head">
        <strong>
          <MapPin size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
          Pickup location & directions
        </strong>
        <a href={gmapsUrl} target="_blank" rel="noreferrer" className="textlink">
          Google Maps <ExternalLink size={14} />
        </a>
      </div>

      <div ref={mapEl} className="leaflet-box" aria-label="Pickup location map" />

      <div className="map-controls">
        <select
          aria-label="Choose starting point"
          value={originKey}
          onChange={(e) => setOriginKey(e.target.value)}
        >
          <option value="gps">From my current GPS location</option>
          {CAMPUS_ORIGINS.map((lm, i) => (
            <option key={lm.label} value={String(i)}>
              From {lm.label}
            </option>
          ))}
        </select>
        <button type="button" className="btn small" disabled={loadingRoute} onClick={handleDirections}>
          <Navigation size={15} /> {loadingRoute ? 'Routing…' : 'Show route'}
        </button>
      </div>

      {routeError && <p className="error">{routeError}</p>}

      {routeInfo && (
        <div className="route-summary">
          <div className="route-metrics">
            <span>
              <b>{routeInfo.distanceKm} km</b> driving distance
            </span>
            <span>
              <b>~{routeInfo.durationMin} min</b> ETA from {routeInfo.originLabel}
            </span>
          </div>
          {routeInfo.steps.length > 0 && (
            <ol className="route-steps">
              {routeInfo.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

export function LocationPickerMap({ value, onChange }) {
  const mapEl = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return undefined;
    const start = value?.lat && value?.lng ? [value.lat, value.lng] : DEFAULT_CENTER;
    const map = L.map(mapEl.current, { scrollWheelZoom: false }).setView(start, 13);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    if (value?.lat && value?.lng) {
      markerRef.current = L.marker(start, { icon: makePin('#c4531a', 'M') }).addTo(map);
    }

    map.on('click', (e) => {
      const { lat, lng } = e.latlng;
      const next = { lat: +lat.toFixed(5), lng: +lng.toFixed(5) };
      if (markerRef.current) {
        markerRef.current.setLatLng([next.lat, next.lng]);
      } else {
        markerRef.current = L.marker([next.lat, next.lng], { icon: makePin('#c4531a', 'M') }).addTo(
          map,
        );
      }
      onChange?.(next);
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  return (
    <div>
      <small className="field-hint">
        Click on the map to pin the mess pickup gate{' '}
        {value?.lat && value?.lng ? `(${value.lat}, ${value.lng})` : '(optional)'}
      </small>
      <div ref={mapEl} className="leaflet-box compact" aria-label="Pin pickup location map" />
    </div>
  );
}

export function AllListingsMap({ listings }) {
  const mapEl = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return undefined;
    const map = L.map(mapEl.current).setView(DEFAULT_CENTER, 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const pts = [];

    listings.forEach((item, idx) => {
      const hasCoords = Number.isFinite(item.location?.lat) && Number.isFinite(item.location?.lng);
      const lat = hasCoords ? item.location.lat : DEFAULT_CENTER[0] + (idx % 4) * 0.006;
      const lng = hasCoords ? item.location.lng : DEFAULT_CENTER[1] + Math.floor(idx / 4) * 0.006;
      pts.push([lat, lng]);

      const color = item.foodType === 'non_veg' ? '#b42318' : '#1d5e3b';
      const photo = resolveMediaUrl(item.imageUrl);
      L.marker([lat, lng], { icon: makePin(color, item.foodType === 'non_veg' ? 'N' : 'V') })
        .bindPopup(
          `<div class="map-popup">
            <img src="${photo}" alt="${item.title}"/>
            <strong>${item.title}</strong>
            <span>${item.donor?.orgName || item.city} · ${item.estimatedMeals} meals</span>
            <a href="/listings/${item._id}">View &amp; directions →</a>
          </div>`,
        )
        .addTo(layer);
    });

    if (pts.length > 0) {
      map.fitBounds(pts, { padding: [40, 40], maxZoom: 14 });
    }
  }, [listings]);

  return <div ref={mapEl} className="leaflet-box tall" aria-label="Campus surplus meals map" />;
}
