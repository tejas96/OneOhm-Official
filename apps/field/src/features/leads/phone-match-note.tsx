import { Button, Text, unwrap, useTheme } from '@oneohm/mobile-ui';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { api } from '@/api/api';
import { NEW_LEAD } from '@/copy/sales';
import { isIndianMobile } from '@/lib/form';

/**
 * Once the number is complete: it already belongs to a customer, or has an open lead. Said
 * before the rest of the form is filled, as on the web.
 */
export function PhoneMatchNote({ phone }: { readonly phone: string }) {
  const theme = useTheme();
  const typed = phone.replace(/[\s-]/g, '');
  const match = useQuery({
    queryKey: ['leads', 'match', typed],
    queryFn: () => unwrap(api.leadIntake.matchPhone({ query: { phone: typed } })),
    enabled: isIndianMobile(typed),
  });
  const { customer, openLead } = match.data ?? {};
  if (!customer && !openLead) return null;
  return (
    <View
      style={[styles.note, { backgroundColor: theme.colors.accentSoft }]}
      accessibilityRole="alert"
    >
      {customer ? <Text variant="bodySm">{NEW_LEAD.matchCustomer(customer.name)}</Text> : null}
      {openLead ? (
        <>
          <Text variant="bodySm">{NEW_LEAD.matchLead(openLead.name)}</Text>
          <Button
            label={NEW_LEAD.openExisting}
            variant="secondary"
            size="sm"
            onPress={() => router.push(`/leads/${openLead.id}`)}
          />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  note: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, gap: 10 },
});
