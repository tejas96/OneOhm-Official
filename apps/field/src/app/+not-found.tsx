import { EmptyState, Screen, useTheme } from '@oneohm/mobile-ui';
import { router } from 'expo-router';
import { SearchX } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { COMMON } from '@/copy/common';

/** An address the app does not know (an old or cut link), in place of the router's own page. */
export default function NotFoundScreen() {
  const theme = useTheme();
  return (
    <Screen scroll={false}>
      <View style={styles.centre}>
        <EmptyState
          icon={<SearchX size={22} color={theme.colors.accent} />}
          title={COMMON.notFound.title}
          description={COMMON.notFound.body}
          action={{ label: COMMON.notFound.home, onPress: () => router.replace('/') }}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ centre: { flex: 1, justifyContent: 'center' } });
