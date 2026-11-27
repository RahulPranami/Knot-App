import { useUser } from '@clerk/expo';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { UserAvatar } from '../UserAvatar';
import { extractThrownClerkError } from '../authShared';
import { knotTheme } from '@/lib/theme';
import { ProfileShell } from './ProfileShell';
import { profileStyles } from './profileStyles';

/**
 * Personal details editor (first name, last name, username, and Clerk profile photo).
 */
export function PersonalInfoSection() {
  const { user } = useUser();

  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [username, setUsername] = useState(user?.username ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() ||
    user?.username ||
    user?.primaryEmailAddress?.emailAddress ||
    'User';

  const handleSave = async () => {
    if (!user) return;
    setError(null);
    setStatus(null);
    setIsSaving(true);
    try {
      await user.update({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        ...(username.trim() !== (user.username ?? '') ? { username: username.trim() } : {}),
      });
      setStatus('Personal details saved.');
    } catch (err) {
      setError(extractThrownClerkError(err, 'Unable to update personal details.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handlePickPhoto = async () => {
    if (!user) return;
    setError(null);
    setStatus(null);
    setIsSaving(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true,
      });

      if (result.canceled || !result.assets?.[0]) {
        return;
      }

      const asset = result.assets[0];
      const mimeType = asset.mimeType ?? 'image/jpeg';
      const file = asset.base64
        ? `data:${mimeType};base64,${asset.base64}`
        : ({
            uri: asset.uri,
            name: asset.fileName ?? 'avatar.jpg',
            type: mimeType,
          } as unknown as File);

      await user.setProfileImage({ file });
      await user.reload();
      setStatus('Profile photo updated.');
    } catch (err) {
      setError(extractThrownClerkError(err, 'Unable to update profile photo.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!user) return;
    setError(null);
    setStatus(null);
    setIsSaving(true);
    try {
      await user.setProfileImage({ file: null });
      await user.reload();
      setStatus('Profile photo removed.');
    } catch (err) {
      setError(extractThrownClerkError(err, 'Unable to remove profile photo.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ProfileShell title="Personal info">
      <View style={profileStyles.card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <UserAvatar
            imageUrl={user?.imageUrl}
            hasImage={user?.hasImage}
            displayName={displayName}
            size={64}
          />
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={profileStyles.sectionTitle}>{displayName}</Text>
            <View style={profileStyles.inlineActions}>
              <Pressable
                style={[profileStyles.chipButton, isSaving && profileStyles.disabledButton]}
                disabled={isSaving}
                onPress={handlePickPhoto}>
                <Text style={profileStyles.chipButtonText}>
                  {user?.hasImage ? 'Change photo' : 'Upload photo'}
                </Text>
              </Pressable>
              {user?.hasImage ? (
                <Pressable
                  style={[profileStyles.chipDangerButton, isSaving && profileStyles.disabledButton]}
                  disabled={isSaving}
                  onPress={handleRemovePhoto}>
                  <Text style={profileStyles.chipDangerText}>Remove photo</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </View>

      <View style={profileStyles.card}>
        <Text style={profileStyles.sectionTitle}>Identity</Text>

        <TextInput
          style={profileStyles.input}
          placeholder="First name"
          placeholderTextColor={knotTheme.textMuted}
          value={firstName}
          onChangeText={setFirstName}
        />

        <TextInput
          style={profileStyles.input}
          placeholder="Last name"
          placeholderTextColor={knotTheme.textMuted}
          value={lastName}
          onChangeText={setLastName}
        />

        <TextInput
          style={profileStyles.input}
          autoCapitalize="none"
          placeholder="Username (if enabled in Clerk)"
          placeholderTextColor={knotTheme.textMuted}
          value={username}
          onChangeText={setUsername}
        />

        {error ? <Text style={profileStyles.errorText}>{error}</Text> : null}
        {status ? <Text style={profileStyles.statusText}>{status}</Text> : null}

        <Pressable
          style={[profileStyles.primaryButton, isSaving && profileStyles.disabledButton]}
          disabled={isSaving}
          onPress={handleSave}>
          <Text style={profileStyles.primaryButtonText}>{isSaving ? 'Saving...' : 'Save changes'}</Text>
        </Pressable>
      </View>
    </ProfileShell>
  );
}
