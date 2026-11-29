'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

// Leaflet can only run in the client browser (requires window)
const MapContainer = dynamic(
  () => import('react-leaflet').then((mod) => mod.MapContainer),
  { ssr: false }
);
const TileLayer = dynamic(
  () => import('react-leaflet').then((mod) => mod.TileLayer),
  { ssr: false }
);
const Marker = dynamic(
  () => import('react-leaflet').then((mod) => mod.Marker),
  { ssr: false }
);
const Popup = dynamic(
  () => import('react-leaflet').then((mod) => mod.Popup),
  { ssr: false }
);
const GeoJSON = dynamic(
  () => import('react-leaflet').then((mod) => mod.GeoJSON),
  { ssr: false }
);
const Polyline = dynamic(
  () => import('react-leaflet').then((mod) => mod.Polyline),
  { ssr: false }
);

interface DeliveryTrackingMapProps {
  branchLat: number;
  branchLng: number;
  branchName: string;
  customerLat: number;
  customerLng: number;
  customerAddress?: string;
  isNextStop: boolean;
  routeGeometry?: any;
}

export default function DeliveryTrackingMap({
  branchLat,
  branchLng,
  branchName,
  customerLat,
  customerLng,
  customerAddress,
  isNextStop,
  routeGeometry,
}: DeliveryTrackingMapProps) {
  const [leafletReady, setLeafletReady] = useState(false);
  const [L, setL] = useState<any>(null);

  useEffect(() => {
    import('leaflet').then((leaflet) => {
      setL(leaflet.default || leaflet);
      setLeafletReady(true);
    });
  }, []);

  if (!leafletReady || !L) {
    return (
      <div className="w-full h-72 md:h-96 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 animate-pulse">
        Cargando mapa en tiempo real...
      </div>
    );
  }

  // Custom HTML-based Dark Mode Icons
  const restaurantIcon = L.divIcon({
    className: 'custom-restaurant-icon',
    html: `
      <div style="background-color: #FACC15; width: 36px; height: 36px; border-radius: 9999px; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 15px rgba(250, 204, 21, 0.6); border: 2px solid #000;">
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/></svg>
      </div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });

  const customerIcon = L.divIcon({
    className: 'custom-customer-icon',
    html: `
      <div style="background-color: ${isNextStop ? '#10B981' : '#3B82F6'}; width: 36px; height: 36px; border-radius: 9999px; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 15px ${isNextStop ? 'rgba(16, 185, 129, 0.6)' : 'rgba(59, 130, 246, 0.6)'}; border: 2px solid #000;">
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
      </div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });

  const centerLat = (branchLat + customerLat) / 2;
  const centerLng = (branchLng + customerLng) / 2;

  // Fallback straight line polyline if no GeoJSON geometry
  const straightLinePositions: [number, number][] = [
    [branchLat, branchLng],
    [customerLat, customerLng],
  ];

  return (
    <div className="w-full h-72 md:h-96 rounded-2xl overflow-hidden border border-zinc-800 shadow-xl relative z-0">
      <MapContainer
        center={[centerLat, centerLng]}
        zoom={13}
        scrollWheelZoom={false}
        style={{ width: '100%', height: '100%' }}
      >
        {/* OpenStreetMap Dark Mode TileLayer (100% Free, Zero Watermark, No API Key Required) */}
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          maxZoom={19}
          className="dark-map-tiles"
        />

        {/* Restaurant Marker */}
        <Marker position={[branchLat, branchLng]} icon={restaurantIcon}>
          <Popup>
            <div className="text-xs font-semibold text-zinc-100">
              <p className="text-accent">{branchName}</p>
              <p className="text-zinc-400 font-normal">Punto de salida</p>
            </div>
          </Popup>
        </Marker>

        {/* Customer Marker */}
        <Marker position={[customerLat, customerLng]} icon={customerIcon}>
          <Popup>
            <div className="text-xs font-semibold text-zinc-100">
              <p className="text-emerald-400">Tu Ubicación de Entrega</p>
              {customerAddress && (
                <p className="text-zinc-400 font-normal">{customerAddress}</p>
              )}
            </div>
          </Popup>
        </Marker>

        {/* Polyline: render OSRM geometry or straight line */}
        {routeGeometry ? (
          <GeoJSON
            key={JSON.stringify(routeGeometry)}
            data={routeGeometry}
            style={{
              color: isNextStop ? '#FACC15' : '#6B7280',
              weight: isNextStop ? 5 : 3,
              opacity: 0.9,
              dashArray: isNextStop ? undefined : '6, 6',
            }}
          />
        ) : (
          <Polyline
            positions={straightLinePositions}
            pathOptions={{
              color: isNextStop ? '#FACC15' : '#6B7280',
              weight: 4,
              dashArray: isNextStop ? undefined : '6, 6',
            }}
          />
        )}
      </MapContainer>
    </div>
  );
}
