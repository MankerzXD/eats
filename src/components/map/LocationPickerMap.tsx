'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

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

interface LocationPickerMapProps {
  lat: number;
  lng: number;
  onLocationChange: (lat: number, lng: number) => void;
  heightClass?: string;
}

export default function LocationPickerMap({
  lat,
  lng,
  onLocationChange,
  heightClass = 'h-56',
}: LocationPickerMapProps) {
  const [leafletReady, setLeafletReady] = useState(false);
  const [L, setL] = useState<any>(null);
  const [markerPos, setMarkerPos] = useState<[number, number]>([lat, lng]);
  const [mapInstance, setMapInstance] = useState<any>(null);

  useEffect(() => {
    import('leaflet').then((leaf) => {
      setL(leaf.default || leaf);
      setLeafletReady(true);
    });
  }, []);

  useEffect(() => {
    if (lat && lng) {
      setMarkerPos([lat, lng]);
      if (mapInstance) {
        mapInstance.flyTo([lat, lng], 15, { duration: 0.8 });
      }
    }
  }, [lat, lng, mapInstance]);

  if (!leafletReady || !L) {
    return (
      <div
        className={`w-full ${heightClass} rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 animate-pulse text-xs`}
      >
        Cargando mapa...
      </div>
    );
  }

  const pinIcon = L.divIcon({
    className: 'custom-pin-icon',
    html: `
      <div style="background-color: #FACC15; width: 34px; height: 34px; border-radius: 9999px; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 12px rgba(250, 204, 21, 0.7); border: 2px solid #000;">
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="#000" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3" fill="#FACC15"/></svg>
      </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
  });

  return (
    <div
      className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-zinc-800 shadow-lg relative z-0`}
    >
      <MapContainer
        ref={setMapInstance}
        center={markerPos}
        zoom={15}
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
        <Marker
          position={markerPos}
          icon={pinIcon}
          draggable={true}
          eventHandlers={{
            dragend(e: any) {
              const marker = e.target;
              const position = marker.getLatLng();
              setMarkerPos([position.lat, position.lng]);
              onLocationChange(position.lat, position.lng);
            },
          }}
        />
      </MapContainer>
      <div className="absolute bottom-2 right-2 z-[400] bg-black/80 backdrop-blur-md px-2.5 py-1 rounded-full text-[10px] text-zinc-300 border border-zinc-700/60 pointer-events-none flex items-center gap-1.5 shadow-md">
        <span className="w-1.5 h-1.5 rounded-full bg-accent animate-ping" />
        <span>Arrastrá el pin para marcar la puerta exacta de tu casa</span>
      </div>
    </div>
  );
}
