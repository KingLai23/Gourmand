import * as Location from 'expo-location';

import type { LatLng } from '@/utils/geo';

export type LocationResult = { ok: true; point: LatLng } | { ok: false; message: string };

/**
 * Where the phone is. Asks for permission the first time (only while the app is open), then uses
 * a recent fix when there is one, since a fresh one can take a few seconds.
 */
export async function getCurrentPoint(): Promise<LocationResult> {
  try {
    let permission = await Location.getForegroundPermissionsAsync();
    if (permission.status !== 'granted' && permission.canAskAgain) {
      permission = await Location.requestForegroundPermissionsAsync();
    }
    if (permission.status !== 'granted') {
      return {
        ok: false,
        message: permission.canAskAgain
          ? 'Gourmand needs your location to show places near you.'
          : 'Location is off for Gourmand. Turn it on in Settings, or search for an address.',
      };
    }
    const recent = await Location.getLastKnownPositionAsync({
      maxAge: 5 * 60_000,
      requiredAccuracy: 500,
    });
    const fix =
      recent ??
      (await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }));
    return {
      ok: true,
      point: { lat: fix.coords.latitude, lng: fix.coords.longitude },
    };
  } catch {
    return {
      ok: false,
      message: 'Couldn’t find your location. Check that location is on, or search for an address.',
    };
  }
}

/** Whether location was already allowed, without asking. */
export async function hasLocationPermission(): Promise<boolean> {
  try {
    return (await Location.getForegroundPermissionsAsync()).status === 'granted';
  } catch {
    return false;
  }
}
