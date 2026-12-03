import * as Location from 'expo-location';
import { type DeviceState, readDeviceState } from './device-state';

export interface Reading extends DeviceState {
  readonly latitude: number;
  readonly longitude: number;
  readonly accuracyM: number | null;
}

/** How old the phone's last fix may be when a fresh one does not come (QA F53). */
export const RECENT_FIX_MS = 120_000;
/** And how rough: a fix wider than this says too little about where the person is. */
export const RECENT_FIX_ACCURACY_M = 500;

/**
 * The phone's last fix when it is recent and close enough, else null. Used when a fresh
 * fix does not come in time (QA F53: phones in buildings or emulators), so a check-out
 * does not pay the last leg as 0 km for want of a reading.
 */
export async function recentFix(): Promise<Location.LocationObject | null> {
  try {
    return await Location.getLastKnownPositionAsync({
      maxAge: RECENT_FIX_MS,
      requiredAccuracy: RECENT_FIX_ACCURACY_M,
    });
  } catch {
    return null;
  }
}

/**
 * One reading of where the phone is, only at the moment of check-in or check-out
 * (PRD 4.3: no tracking in between), with the battery and connection where the phone
 * tells us. A fresh fix if it comes within a few seconds, else a recent one (under 2
 * minutes); null when permission is refused or there is neither. Attendance is still
 * recorded without it.
 */
export async function readLocation(): Promise<Reading | 'denied' | null> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return 'denied';
  try {
    const [fresh, device] = await Promise.all([
      Promise.race([
        Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
          // Android: never show Google's accuracy prompt; declining it failed the read.
          mayShowUserSettingsDialog: false,
        }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 8_000)),
      ]),
      readDeviceState(),
    ]);
    const fix = fresh ?? (await recentFix());
    if (!fix) return null;
    return {
      latitude: fix.coords.latitude,
      longitude: fix.coords.longitude,
      accuracyM: fix.coords.accuracy ?? null,
      ...device,
    };
  } catch {
    return null;
  }
}
