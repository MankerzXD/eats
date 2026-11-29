/**
 * Calculates straight line distance (Haversine formula in km) between two coordinates
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Radius of the Earth in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export interface GeocodeResult {
  lat: number;
  lng: number;
  display_name: string;
  road?: string;
  house_number?: string;
  city?: string;
}

/**
 * Geocodes an address string to lat/lng using OpenStreetMap Nominatim (Free, Cost $0)
 */
export async function geocodeAddress(query: string): Promise<GeocodeResult[]> {
  if (!query || query.trim().length < 3) return [];

  try {
    const encoded = encodeURIComponent(query.trim());
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encoded}&addressdetails=1&limit=5`,
      {
        headers: {
          'Accept-Language': 'es',
          'User-Agent': 'MankerzEats/1.0 (info@mankerz.xyz)',
        },
      }
    );

    if (!res.ok) {
      return [];
    }

    const data = await res.json();
    return data.map((item: any) => {
      const road =
        item.address?.road ||
        item.address?.pedestrian ||
        item.address?.street ||
        item.display_name.split(',')[0].trim();
      const city =
        item.address?.city ||
        item.address?.town ||
        item.address?.suburb ||
        item.address?.village ||
        item.address?.municipality ||
        item.address?.county ||
        '';
      return {
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
        display_name: item.display_name,
        road: road || '',
        house_number: item.address?.house_number || '',
        city: city || '',
      };
    });
  } catch (err) {
    console.error('Nominatim geocoding error:', err);
    return [];
  }
}

/**
 * Builds a direct Google Maps link for an address and/or coordinates
 */
export function getGoogleMapsUrl(
  address?: string | null,
  lat?: number | null,
  lng?: number | null
): string {
  if (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    !isNaN(lat) &&
    !isNaN(lng) &&
    lat !== 0 &&
    lng !== 0
  ) {
    if (address && address.trim()) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;
    }
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  if (address && address.trim()) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;
  }
  return 'https://www.google.com/maps';
}

