import type { Celebration } from '@oneohm/api-contracts';
import { Card, Text, unwrap, useTheme } from '@oneohm/mobile-ui';
import { useQuery } from '@tanstack/react-query';
import { PartyPopper } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { api } from '@/api/api';
import { InitialsBadge } from '@/components/initials';
import { CELEBRATIONS } from '@/copy/celebrations';
import { shortDate } from '@/lib/dates';
import { useCurrentUser } from '@/session/session-provider';

const keyOf = (item: Celebration) => `${item.kind}-${item.user.id}`;

/**
 * Birthdays and work anniversaries for the team: today's first, then the next 7 days.
 * Staff only; nothing shows when there is nothing (or it cannot load).
 */
export function CelebrationsCard() {
  const theme = useTheme();
  const staff = useCurrentUser().kind === 'staff';
  const query = useQuery({
    queryKey: ['people', 'celebrations'],
    queryFn: () => unwrap(api.people.listCelebrations()),
    enabled: staff,
    staleTime: 60 * 60_000,
  });
  const items = query.data?.items ?? [];
  if (!staff || items.length === 0) return null;
  const today = items.filter((item) => item.daysAway === 0);
  const soon = items.filter((item) => item.daysAway > 0);

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: theme.colors.accentSoft }]}>
          <PartyPopper size={16} color={theme.colors.onAccentSoft} />
        </View>
        <Text variant="overline" tone="tertiary">
          {CELEBRATIONS.overline}
        </Text>
      </View>
      {today.map((item) => (
        <View key={keyOf(item)} style={styles.row}>
          <InitialsBadge name={item.user.fullName} photoUrl={item.user.photoUrl} size={40} />
          <Text variant="titleMd" style={styles.grow}>
            {item.kind === 'birthday'
              ? CELEBRATIONS.birthdayToday(item.user.fullName)
              : CELEBRATIONS.anniversaryToday(item.user.fullName, item.years ?? 1)}
          </Text>
        </View>
      ))}
      {soon.length > 0 ? (
        <View style={styles.soon}>
          <Text variant="label" tone="tertiary">
            {CELEBRATIONS.soon}
          </Text>
          {soon.map((item) => (
            <View key={keyOf(item)} style={styles.row}>
              <InitialsBadge name={item.user.fullName} photoUrl={item.user.photoUrl} size={28} />
              <View style={styles.grow}>
                <Text variant="body" numberOfLines={1}>
                  {item.user.fullName}
                </Text>
                <Text variant="label" tone="secondary">
                  {item.kind === 'birthday'
                    ? CELEBRATIONS.birthday
                    : CELEBRATIONS.anniversary(item.years ?? 1)}
                </Text>
              </View>
              <Text variant="label" tone="tertiary">
                {shortDate(item.date)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  soon: { gap: 10 },
  grow: { flex: 1 },
});
