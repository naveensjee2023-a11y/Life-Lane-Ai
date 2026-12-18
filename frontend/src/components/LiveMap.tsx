import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { Ambulance, Hospital, TripDetail, TripSummary } from '../types';
import { cn } from './ui';

interface LiveMapProps {
  trip?: TripSummary | TripDetail | null;
  ambulances?: Ambulance[];
  hospitals?: Hospital[];
  className?: string;
  height?: string;
}

function markerIcon(kind: 'ambulance' | 'hospital' | 'junction-cleared' | 'junction-urgent' | 'junction-advance' | 'junction-pending') {
  const content: Record<string, string> = {
    ambulance: '<div class="ll-marker ll-marker-ambulance"><span>+</span></div>',
    hospital: '<div class="ll-marker ll-marker-hospital"><span>H</span></div>',
    'junction-cleared': '<div class="ll-junction ll-junction-cleared"></div>',
    'junction-urgent': '<div class="ll-junction ll-junction-urgent"></div>',
    'junction-advance': '<div class="ll-junction ll-junction-advance"></div>',
    'junction-pending': '<div class="ll-junction ll-junction-pending"></div>',
  };
  return L.divIcon({
    className: 'll-div-icon',
    html: content[kind],
    iconSize: kind.startsWith('junction') ? [16, 16] : [34, 34],
    iconAnchor: kind.startsWith('junction') ? [8, 8] : [17, 17],
  });
}

export function LiveMap({ trip, ambulances = [], hospitals = [], className, height = '420px' }: LiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const timersRef = useRef<number[]>([]);

  const invalidateLater = (map: L.Map, delay: number) => {
    const timer = window.setTimeout(() => {
      if (mapRef.current !== map) return;
      map.invalidateSize();
    }, delay);
    timersRef.current.push(timer);
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      zoomControl: true,
      scrollWheelZoom: true,
      attributionControl: true,
    }).setView([13.044, 80.242], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);
    invalidateLater(map, 120);
    return () => {
      timersRef.current.forEach((timer) => window.clearTimeout(timer));
      timersRef.current = [];
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const bounds: [number, number][] = [];

    if (trip) {
      const tripRoutes = 'routes' in trip ? trip.routes : undefined;
      const route = tripRoutes?.find((item) => item.is_selected) || trip.selected_route;
      if (tripRoutes) {
        tripRoutes
          .filter((item) => !item.is_selected)
          .forEach((item) => {
            L.polyline(item.polyline, {
              color: '#cbd5e1',
              weight: 3,
              dashArray: '7 8',
              opacity: 0.9,
            }).addTo(layer);
          });
      }
      if (route) {
        L.polyline(route.polyline, { color: '#1d70e6', weight: 5, opacity: 0.9 }).addTo(layer);
        route.polyline.forEach((point) => bounds.push(point));
      }

      L.marker([trip.hospital.lat, trip.hospital.lng], { icon: markerIcon('hospital') })
        .addTo(layer)
        .bindPopup(`<strong>${trip.hospital.name}</strong><br/>Destination hospital`);
      bounds.push([trip.hospital.lat, trip.hospital.lng]);

      L.marker([trip.current_location.lat, trip.current_location.lng], { icon: markerIcon('ambulance') })
        .addTo(layer)
        .bindPopup(`<strong>${trip.ambulance.code}</strong><br/>ETA ${trip.eta_minutes} min`);
      bounds.push([trip.current_location.lat, trip.current_location.lng]);

      trip.junctions.forEach((junction) => {
        const iconKind =
          junction.clearance_status === 'cleared'
            ? 'junction-cleared'
            : junction.clearance_status === 'urgent_sent'
              ? 'junction-urgent'
              : junction.clearance_status === 'advance_sent'
                ? 'junction-advance'
                : 'junction-pending';
        L.marker([junction.lat, junction.lng], { icon: markerIcon(iconKind) })
          .addTo(layer)
          .bindPopup(`<strong>${junction.name}</strong><br/>ETA ${junction.eta_minutes} min · ${junction.clearance_status.replace(/_/g, ' ')}`);
        bounds.push([junction.lat, junction.lng]);
      });
    }

    ambulances.forEach((ambulance) => {
      L.marker([ambulance.lat, ambulance.lng], { icon: markerIcon('ambulance') })
        .addTo(layer)
        .bindPopup(`<strong>${ambulance.code}</strong><br/>${ambulance.status.replace(/_/g, ' ')}`);
      bounds.push([ambulance.lat, ambulance.lng]);
    });

    if (!trip && hospitals.length) {
      hospitals.forEach((hospital) => {
        L.marker([hospital.lat, hospital.lng], { icon: markerIcon('hospital') })
          .addTo(layer)
          .bindPopup(`<strong>${hospital.name}</strong><br/>${hospital.address}`);
        bounds.push([hospital.lat, hospital.lng]);
      });
    }

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 14 });
    }
    invalidateLater(map, 80);
  }, [trip, ambulances, hospitals]);

  return (
    <div className={cn('relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100', className)}>
      <div ref={containerRef} style={{ height }} className="z-0 w-full" />
      <div className="pointer-events-none absolute left-3 top-3 z-[400] flex flex-wrap gap-2 text-[10px] font-bold uppercase tracking-wide">
        <span className="rounded-full bg-white/95 px-2.5 py-1 text-slate-600 shadow-sm">OpenStreetMap</span>
        <span className="rounded-full bg-brand-600 px-2.5 py-1 text-white shadow-sm">AI route</span>
        <span className="rounded-full bg-white/95 px-2.5 py-1 text-slate-600 shadow-sm">Simulated clearance</span>
      </div>
    </div>
  );
}
