import type { CurrentUser } from '@oneohm/api-contracts';
import { Button, describeError, shrinkPhoto, unwrap, uploadFile } from '@oneohm/mobile-ui';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { API_BASE_URL, api, currentToken } from '@/api/api';
import { InitialsBadge } from '@/components/initials';
import { useToast } from '@/components/toast';
import { PROFILE } from '@/copy/common';
import { confirmAction } from '@/lib/confirm';

/**
 * Your own photo (initials until there is one): pick one from the gallery, square-cropped,
 * or remove it. Shown everywhere you appear once saved.
 */
export function ProfilePhoto({ user }: { readonly user: CurrentUser }) {
  const toast = useToast();
  const [photoUrl, setPhotoUrl] = useState(user.photoUrl ?? null);
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<{ photoUrl: string | null }>, done: string) => {
    setBusy(true);
    try {
      setPhotoUrl((await work()).photoUrl);
      toast(done);
    } catch (error) {
      toast(describeError(error));
    } finally {
      setBusy(false);
    }
  };

  const change = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      toast(PROFILE.photo.denied);
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;
    const file = await shrinkPhoto(
      {
        uri: asset.uri,
        name: asset.fileName ?? `profile-photo-${Date.now()}.jpg`,
        type: asset.mimeType ?? 'image/jpeg',
        ...(asset.file ? { file: asset.file } : {}),
      },
      asset,
    );
    await run(
      () =>
        uploadFile<{ photoUrl: string | null }>({
          url: `${API_BASE_URL.replace(/\/+$/, '')}/v1/people/${user.id}/photo`,
          token: currentToken(),
          file,
          fields: {},
        }),
      PROFILE.photo.saved,
    );
  };

  const remove = () =>
    confirmAction({
      title: PROFILE.photo.removeTitle,
      message: PROFILE.photo.removeMessage,
      confirm: PROFILE.photo.remove,
      cancel: PROFILE.photo.keep,
      onConfirm: () =>
        void run(
          () => unwrap(api.people.removePersonPhoto({ params: { id: user.id } })),
          PROFILE.photo.removed,
        ),
    });

  return (
    <View style={styles.wrap}>
      <InitialsBadge name={user.fullName} size={84} photoUrl={photoUrl} />
      <View style={styles.actions}>
        <Button
          size="sm"
          variant="secondary"
          label={photoUrl ? PROFILE.photo.change : PROFILE.photo.add}
          pending={busy}
          onPress={() => void change()}
        />
        {photoUrl ? (
          <Button
            size="sm"
            variant="quiet"
            label={PROFILE.photo.remove}
            disabled={busy}
            onPress={remove}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 10 },
  actions: { flexDirection: 'row', gap: 8 },
});
