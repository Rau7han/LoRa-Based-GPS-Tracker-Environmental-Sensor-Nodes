import { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { useTheme } from '@mui/material';
import { MyLocationOutlined, LayersOutlined } from '@mui/icons-material';
import { localStyle, useOfflineMaps } from '../map/core/useMapStyles';

const colors = ['#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6'];

export default function FieldMap({ nodes, selected, onSelect, route = [] }) {
  const { regions, active, select } = useOfflineMaps();
  const container = useRef();
  const mapRef = useRef();
  const markers = useRef(new Map());
  const firstFit = useRef(false);
  const lastCentered = useRef('');
  const theme = useTheme();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setReady(false);
    setError('');
    firstFit.current = false;
    markers.current.forEach(({ marker }) => marker.remove());
    markers.current.clear();

    const map = new maplibregl.Map({
      container: container.current,
      style: localStyle(theme.palette.mode === 'dark', active),
      center: active?.center || [0, 20],
      zoom: active ? 10 : 1.5,
      attributionControl: true,
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(container.current);
    map.on('load', () => setReady(true));
    map.on('error', (e) => setError(e.error?.message || 'Map failed to load'));

    return () => {
      observer.disconnect();
      markers.current.forEach(({ marker }) => marker.remove());
      markers.current.clear();
      map.remove();
      setReady(false);
    };
  }, [theme.palette.mode, active?.id]);

  function fit() {
    const positions = nodes.filter((n) => n.lastFix).map((n) => [n.lastFix.longitude, n.lastFix.latitude]);
    if (!positions.length || !mapRef.current) return;
    const b = new maplibregl.LngLatBounds();
    positions.forEach((p) => b.extend(p));
    mapRef.current.fitBounds(b, { padding: 90, maxZoom: 15, duration: 600 });
  }

  // Pan to newly selected node if it has a fix
  useEffect(() => {
    if (!ready || !mapRef.current || !selected || selected === lastCentered.current) return;
    lastCentered.current = selected;
    const target = nodes.find((n) => n.uniqueId === selected);
    if (target?.lastFix) {
      mapRef.current.easeTo({
        center: [target.lastFix.longitude, target.lastFix.latitude],
        zoom: Math.max(mapRef.current.getZoom(), 14),
        duration: 500,
      });
    }
  }, [selected, ready, nodes]);

  useEffect(() => {
    if (!ready || !mapRef.current) return;
    const activeIds = new Set();

    nodes.forEach((n, i) => {
      if (!n.lastFix) return;
      activeIds.add(n.uniqueId);
      const className = `node-marker ${selected === n.uniqueId ? 'selected' : ''} ${n.online ? '' : 'stale'}`;
      const title = `${n.name} · ${n.freshFix ? 'Live fix' : 'Last known location'}`;
      const lngLat = [n.lastFix.longitude, n.lastFix.latitude];
      const existing = markers.current.get(n.uniqueId);

      if (existing) {
        if (existing.el.className !== className) existing.el.className = className;
        if (existing.el.title !== title) {
          existing.el.title = title;
          existing.el.setAttribute('aria-label', title);
        }
        if (existing.lat !== n.lastFix.latitude || existing.lon !== n.lastFix.longitude) {
          existing.marker.setLngLat(lngLat);
          existing.lat = n.lastFix.latitude;
          existing.lon = n.lastFix.longitude;
        }
      } else {
        const el = document.createElement('button');
        el.className = className;
        el.style.setProperty('--marker', colors[i % colors.length]);
        el.title = title;
        el.setAttribute('aria-label', title);
        el.textContent = n.name.match(/\d+$/)?.[0] || String(i + 1);
        el.onclick = () => onSelect(n.uniqueId);
        const marker = new maplibregl.Marker({ element: el }).setLngLat(lngLat).addTo(mapRef.current);
        markers.current.set(n.uniqueId, { marker, el, lat: n.lastFix.latitude, lon: n.lastFix.longitude });
      }
    });

    for (const [uid, entry] of markers.current.entries()) {
      if (!activeIds.has(uid)) {
        entry.marker.remove();
        markers.current.delete(uid);
      }
    }

    if (!firstFit.current && activeIds.size > 0) {
      firstFit.current = true;
      fit();
    }
  }, [nodes, selected, ready]);

  const routeGeoJson = useMemo(() => {
    const coordinates = route.filter((r) => r.position).map((r) => [r.position.longitude, r.position.latitude]);
    return {
      type: 'FeatureCollection',
      features: coordinates.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } }] : [],
    };
  }, [route]);

  useEffect(() => {
    if (!ready || !mapRef.current?.isStyleLoaded()) return;
    const m = mapRef.current;
    if (m.getSource('history')) {
      m.getSource('history').setData(routeGeoJson);
    } else {
      m.addSource('history', { type: 'geojson', data: routeGeoJson });
      m.addLayer({
        id: 'history',
        type: 'line',
        source: 'history',
        paint: { 'line-color': '#0ea5e9', 'line-width': 3, 'line-opacity': 0.85 },
      });
    }
  }, [routeGeoJson, ready]);

  const hasFix = nodes.some((n) => n.lastFix);

  return (
    <div className="field-map">
      <div ref={container} className="map-canvas" />
      <div className="map-top">
        <div className="map-label">
          <LayersOutlined fontSize="small" />
          <select aria-label="Map region" value={active?.id || 'overview'} onChange={(e) => select(e.target.value)}>
            <option value="overview">World Map</option>
            {regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} (Offline)
              </option>
            ))}
          </select>
        </div>
        <button className="map-action" onClick={fit} disabled={!hasFix}>
          <MyLocationOutlined fontSize="small" />
          Center all
        </button>
      </div>
      {!hasFix && (
        <div className="map-empty">
          <span className="status-dot warn" />
          <span>Waiting for GPS fix</span>
        </div>
      )}
      {error && <div className="map-error">{error}</div>}
    </div>
  );
}
