import { Text, useTheme } from '@oneohm/mobile-ui';
import { useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { API_BASE_URL, currentToken } from '@/api/api';

/** "Asha Kale" → "AK": the first letter of the first two words. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((part) => /^\p{L}/u.test(part))
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * A person's photo as an image source with the sign-in header, or null for initials.
 * The web preview cannot send headers with an image, so it keeps the initials.
 */
export function photoSourceOf(photoUrl: string | null | undefined) {
  const token = currentToken();
  if (!photoUrl || !token || Platform.OS === 'web') return null;
  const uri = /^https?:\/\//.test(photoUrl)
    ? photoUrl
    : `${API_BASE_URL.replace(/\/+$/, '')}${photoUrl}`;
  return { uri, headers: { authorization: `Bearer ${token}` } };
}

/** A soft circle with a person's photo, or their initials when there is none. */
export function InitialsBadge({
  name,
  size = 32,
  photoUrl,
}: {
  readonly name: string;
  readonly size?: number;
  /** The API path of their photo (`/v1/documents/…/thumbnail`); initials when it fails. */
  readonly photoUrl?: string | null | undefined;
}) {
  const theme = useTheme();
  const [failed, setFailed] = useState<string | null>(null);
  const source = photoUrl && photoUrl !== failed ? photoSourceOf(photoUrl) : null;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.accentSoft,
      }}
    >
      {source ? (
        <Image
          source={source}
          style={{ width: size, height: size }}
          resizeMode="cover"
          onError={() => setFailed(photoUrl ?? null)}
        />
      ) : (
        <Text variant={size >= 64 ? 'displayMd' : 'label'} color={theme.colors.onAccentSoft}>
          {initials(name)}
        </Text>
      )}
    </View>
  );
}
