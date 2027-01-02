import { Card, Text, useTheme } from '@oneohm/mobile-ui';
import { MapPin } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { QUOTE } from '@/copy/quote';
import type { QuoteSite } from './quote-options';

/** Who the quote is for; a tap picks another site. */
export function SiteCard({
  site,
  onPress,
}: {
  readonly site: QuoteSite | null;
  readonly onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Card onPress={onPress} accessibilityLabel={QUOTE.pickSite} style={styles.site}>
      <View style={[styles.pin, { backgroundColor: theme.colors.accentSoft }]}>
        <MapPin size={18} color={theme.colors.onAccentSoft} />
      </View>
      <View style={styles.flex}>
        <Text variant="label" tone="tertiary">
          {QUOTE.site}
        </Text>
        <Text variant="titleMd" numberOfLines={1}>
          {site?.title ?? QUOTE.pickSite}
        </Text>
        {site ? (
          <Text variant="bodySm" tone="secondary" numberOfLines={1}>
            {site.subtitle}
          </Text>
        ) : null}
      </View>
      {site ? (
        <Text variant="label" tone="accent">
          {QUOTE.changeSite}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  site: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  pin: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
