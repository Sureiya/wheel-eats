import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { Place } from '../types';
import { sliceColor } from '../lib/wheel';
import { formatDistance, formatRadius, mapsSearchUrl, type DistanceUnit } from '../lib/format';

interface MapPanelProps {
  center: { lat: number; lon: number; label: string };
  radiusKm: number;
  places: Place[];
  winnerIndex: number | null;
  hoveredIndex: number | null;
  onHoverIndex: (index: number | null) => void;
  unit: DistanceUnit;
  loading: boolean;
}

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

export function MapPanel({
  center,
  radiusKm,
  places,
  winnerIndex,
  hoveredIndex,
  onHoverIndex,
  unit,
  loading,
}: MapPanelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const circleLayerRef = useRef<L.LayerGroup | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const centerDotRef = useRef<L.CircleMarker | null>(null);
  const boundsRef = useRef<L.LatLngBounds | null>(null);
  const onHoverRef = useRef(onHoverIndex);
  const unitRef = useRef(unit);
  onHoverRef.current = onHoverIndex;
  unitRef.current = unit;

  const fitArea = () => {
    const map = mapRef.current;
    const bounds = boundsRef.current;
    if (!map || !bounds) return;
    map.fitBounds(bounds, { padding: [22, 22], animate: false });
  };

  // Create the Leaflet map once.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const map = L.map(container, {
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: false,
      minZoom: 3,
      maxZoom: 19,
      zoomSnap: 0.25,
      worldCopyJump: true,
    });
    L.tileLayer(TILE_URL, {
      maxZoom: 19,
      attribution: TILE_ATTRIBUTION,
    }).addTo(map);
    map.attributionControl.setPrefix(false);
    // Leaflet queues layer additions until the map has a view; set a provisional
    // one so layers (and circle.getBounds()) are ready immediately.
    map.setView([center.lat, center.lon], 13, { animate: false });
    circleLayerRef.current = L.layerGroup().addTo(map);
    markerLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const observer = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
      fitArea();
    });
    observer.observe(container);

    // Let the container finish its first layout, then fit the search circle.
    requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
      fitArea();
    });

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      circleLayerRef.current = null;
      markerLayerRef.current = null;
      circleRef.current = null;
      centerDotRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Search radius + centre dot.
  useEffect(() => {
    const map = mapRef.current;
    const layer = circleLayerRef.current;
    if (!map || !layer) return;
    if (circleRef.current) layer.removeLayer(circleRef.current);
    if (centerDotRef.current) layer.removeLayer(centerDotRef.current);

    const circle = L.circle([center.lat, center.lon], {
      radius: radiusKm * 1000,
      color: '#D94426',
      weight: 2,
      opacity: 0.9,
      dashArray: '7 7',
      fillColor: '#F25A38',
      fillOpacity: 0.07,
      interactive: false,
    }).addTo(layer);
    const dot = L.circleMarker([center.lat, center.lon], {
      radius: 5,
      color: '#171612',
      weight: 3,
      fillColor: '#FFF8EA',
      fillOpacity: 1,
      interactive: false,
    }).addTo(layer);
    circleRef.current = circle;
    centerDotRef.current = dot;
    boundsRef.current = circle.getBounds();
    map.invalidateSize({ animate: false });
    fitArea();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.lat, center.lon, radiusKm]);

  // Numbered, colour-coded pins matching the wheel slices.
  useEffect(() => {
    const map = mapRef.current;
    const layer = markerLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    places.forEach((place, index) => {
      const color = sliceColor(index);
      const isWinner = winnerIndex === index;
      const isHovered = hoveredIndex === index && !isWinner;
      const dimension = isWinner ? 34 : 26;
      const icon = L.divIcon({
        className: 'wheel-marker',
        html: `<div class="map-pin${isWinner ? ' is-winner' : ''}${isHovered ? ' is-hovered' : ''}" style="--pin:${color.bg};--pin-fg:${color.fg};width:${dimension}px;height:${dimension}px;font-size:${
          isWinner ? 13 : 11
        }px"><span>${index + 1}</span></div>`,
        iconSize: [dimension, dimension + 7],
        iconAnchor: [dimension / 2, dimension + 6],
        popupAnchor: [0, -(dimension + 4)],
      });

      const marker = L.marker([place.lat, place.lon], {
        icon,
        title: place.name,
        zIndexOffset: isWinner ? 1000 : isHovered ? 500 : 0,
        keyboard: true,
      });

      const tooltip = document.createElement('div');
      tooltip.className = 'map-tip';
      const tipName = document.createElement('strong');
      tipName.textContent = place.name;
      const tipMeta = document.createElement('span');
      tipMeta.textContent = `${place.categoryLabel} · ${formatDistance(place.distanceKm, unitRef.current)}`;
      tooltip.append(tipName, tipMeta);
      marker.bindTooltip(tooltip, {
        direction: 'top',
        offset: [0, -(dimension + 8)],
        opacity: 1,
        className: 'map-tooltip',
      });

      const popup = document.createElement('div');
      popup.className = 'map-popup';
      const popupName = document.createElement('strong');
      popupName.textContent = place.name;
      const popupMeta = document.createElement('span');
      const tags = place.cuisineTags.slice(0, 2).join(' · ');
      popupMeta.textContent = `${tags || place.categoryLabel} · ${formatDistance(place.distanceKm, unitRef.current)} · ${place.hours.label}`;
      const link = document.createElement('a');
      link.href = mapsSearchUrl(place.name, place.lat, place.lon);
      link.target = '_blank';
      link.rel = 'noreferrer';
      link.textContent = 'Open in Google Maps ↗';
      popup.append(popupName, popupMeta, link);
      marker.bindPopup(popup, {
        closeButton: false,
        offset: [0, -2],
        className: 'map-popup-shell',
        maxWidth: 260,
      });

      marker.on('mouseover', () => onHoverRef.current(index));
      marker.on('mouseout', () => onHoverRef.current(null));
      marker.addTo(layer);
    });
  }, [places, winnerIndex, hoveredIndex, center.lat, center.lon, radiusKm]);

  return (
    <section className="map-card" aria-label="Map of matching restaurants">
      <div className="panel-heading">
        <div>
          <p className="panel-kicker">The lay of the land</p>
          <h2 className="panel-title">Spot the spots</h2>
        </div>
        <span className="map-legend">
          <span className="legend-ring" aria-hidden="true" /> {formatRadius(radiusKm, unit)} zone
        </span>
      </div>
      <div className="map-frame">
        <div ref={containerRef} className="map-canvas" />
        {loading && (
          <div className="map-overlay" aria-hidden="true">
            <span className="map-overlay-pill">Scouting the neighborhood…</span>
          </div>
        )}
        {!loading && places.length === 0 && (
          <div className="map-overlay map-overlay-soft">
            <span className="map-overlay-pill">No pins to plot yet</span>
          </div>
        )}
      </div>
    </section>
  );
}
