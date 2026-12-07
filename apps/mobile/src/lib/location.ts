import * as Location from 'expo-location';

import { arNum } from './format';

export type Coords = { lat: number; lng: number };
let cached: Coords | null = null;

/**
 * The phone's position, cached for the session. Null when the customer says no or it fails.
 * With `ask: false` it never shows the permission prompt (used to show distances quietly).
 */
export async function getMyLocation({ ask = true }: { ask?: boolean } = {}): Promise<Coords | null> {
  if (cached) return cached;
  try {
    const { status } = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    cached = { lat: p.coords.latitude, lng: p.coords.longitude };
    return cached;
  } catch {
    return null;
  }
}

/** Straight-line distance in km (haversine). */
export function distanceKm(a: Coords, b: Coords): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** 0.8 → "٨٠٠ م", 3.64 → "٣٫٦ كم" */
export function kmLabel(km: number): string {
  if (km < 1) return `${arNum(Math.max(100, Math.round(km * 10) * 100))} م`;
  return `${arNum(km < 10 ? km.toFixed(1) : Math.round(km))} كم`;
}

/** Directions in Google Maps (opens the app when installed). */
export function directionsUrl(lab: { lat?: number | null; lng?: number | null; name_ar: string; address_ar?: string | null }): string {
  if (lab.lat != null && lab.lng != null) return `https://www.google.com/maps/dir/?api=1&destination=${lab.lat},${lab.lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lab.name_ar} ${lab.address_ar ?? ''} الإسكندرية`)}`;
}
