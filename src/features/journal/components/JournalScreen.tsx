import { useAuth } from '@clerk/expo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppTabHeader } from '@/components/AppTabHeader';
import { KnotBottomSheet } from '@/components/KnotBottomSheet';
import { KnotIcon, type KnotIconName } from '@/components/KnotIcon';
import { KnotSkeletonCard } from '@/components/KnotSkeleton';
import { BiometricVaultGate } from '@/features/auth/components/BiometricVaultGate';
import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import { PartnerLinkingCard } from '@/features/couple/components/PartnerLinkingCard';
import { decodeBase64Bytes } from '@/lib/base64';
import { useSupabaseClient } from '@/lib/supabase';
import { knotTheme } from '@/lib/theme';
import { useJournalEntries } from '../api/useJournalEntries';

const MOODS = ['Grateful', 'Calm', 'Happy', 'Missed you', 'Stressed', 'Reflective'];
const MILESTONE_ICONS: KnotIconName[] = ['heart', 'sparkles', 'plane', 'home', 'gift'];

/**
 * Journal screen (KNOT-016..020) with Private/Shared journals, Memory photo scrapbook, and Milestones.
 */
export function JournalScreen() {
  const { userId } = useAuth();
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();
  const { data: coupleState } = useCoupleConnection();
  const coupleId = coupleState?.couple?.id ?? null;
  const partnerName = coupleState?.partner?.display_name ?? 'Partner';

  const { listQuery, createEntry, publishEntry, deleteEntry } = useJournalEntries(coupleId);

  const [mode, setMode] = useState<'private' | 'shared' | 'memories'>('private');
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [isPrivate, setIsPrivate] = useState(true);
  const [composeError, setComposeError] = useState<string | null>(null);
  const [memoryCaption, setMemoryCaption] = useState('');
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneDate, setMilestoneDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [milestoneIcon, setMilestoneIcon] = useState<KnotIconName>('heart');
  const [memoryError, setMemoryError] = useState<string | null>(null);

  const memoriesQuery = useQuery({
    queryKey: ['journal-memories', coupleId],
    enabled: Boolean(coupleId && mode === 'memories'),
    queryFn: async () => {
      if (!coupleId) return { media: [], milestones: [] };
      const [{ data: mediaRows, error: mErr }, { data: milestoneRows, error: msErr }] =
        await Promise.all([
          supabase
            .from('journal_media')
            .select('*')
            .eq('couple_id', coupleId)
            .order('created_at', { ascending: false }),
          supabase
            .from('milestones')
            .select('*')
            .eq('couple_id', coupleId)
            .order('milestone_date', { ascending: false }),
        ]);
      if (mErr) throw mErr;
      if (msErr) throw msErr;

      const paths = (mediaRows ?? []).map((row) => row.storage_path);
      const signedMap = new Map<string, string>();
      if (paths.length > 0) {
        const { data: signedList } = await supabase.storage
          .from('journal-media')
          .createSignedUrls(paths, 3600);
        for (const item of signedList ?? []) {
          if (item.path && item.signedUrl) signedMap.set(item.path, item.signedUrl);
        }
      }

      return {
        media: (mediaRows ?? []).map((row) => ({
          ...row,
          signedUrl: signedMap.get(row.storage_path) ?? null,
        })),
        milestones: milestoneRows ?? [],
      };
    },
  });

  const uploadMemoryPhoto = useMutation({
    mutationFn: async () => {
      if (!coupleId || !userId) throw new Error('Pair account first');
      const pick = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.75,
        base64: true,
      });
      if (pick.canceled || !pick.assets?.[0]) return;
      const asset = pick.assets[0];
      if (!asset.base64) throw new Error('Image data unavailable. Try a different photo.');
      const ext = (asset.mimeType?.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
      const path = `${coupleId}/${userId}-${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from('journal-media')
        .upload(path, decodeBase64Bytes(asset.base64), {
          contentType: asset.mimeType ?? 'image/jpeg',
          upsert: false,
        });
      if (uploadErr) throw uploadErr;

      const { error: insertErr } = await supabase.from('journal_media').insert({
        couple_id: coupleId,
        uploaded_by: userId,
        storage_path: path,
        caption: memoryCaption.trim() || null,
      });
      if (insertErr) throw insertErr;
    },
    onSuccess: () => {
      setMemoryCaption('');
      setMemoryError(null);
      void queryClient.invalidateQueries({ queryKey: ['journal-memories', coupleId] });
    },
    onError: (err) => setMemoryError(formatSupabaseError(err, 'Could not upload photo memory.')),
  });

  const addMilestone = useMutation({
    mutationFn: async () => {
      if (!coupleId) throw new Error('Pair account first');
      if (!milestoneTitle.trim()) throw new Error('Enter a milestone title.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(milestoneDate.trim())) {
        throw new Error('Use YYYY-MM-DD date format.');
      }
      const { error } = await supabase.from('milestones').insert({
        couple_id: coupleId,
        title: milestoneTitle.trim(),
        milestone_date: milestoneDate.trim(),
        icon_name: milestoneIcon,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setMilestoneTitle('');
      setMemoryError(null);
      void queryClient.invalidateQueries({ queryKey: ['journal-memories', coupleId] });
    },
    onError: (err) => setMemoryError(formatSupabaseError(err, 'Could not save milestone.')),
  });

  const deleteMilestone = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('milestones').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['journal-memories', coupleId] }),
  });

  if (!coupleId) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'left']}>
        <AppTabHeader title="Journal" subtitle="Pair first" />
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <PartnerLinkingCard />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const entries = (listQuery.data ?? []).filter((entry) =>
    mode === 'private' ? entry.is_private : !entry.is_private,
  );

  const handleCreate = async () => {
    if (!selectedMood) {
      setComposeError('Select a mood before saving.');
      return;
    }
    if (!body.trim()) {
      setComposeError('Write a journal note first.');
      return;
    }
    setComposeError(null);
    try {
      await createEntry.mutateAsync({
        title,
        body,
        mood: selectedMood,
        isPrivate,
      });
      setTitle('');
      setBody('');
      setSelectedMood(null);
      setIsPrivate(true);
      setIsComposeOpen(false);
    } catch (err) {
      setComposeError(formatSupabaseError(err, 'Could not save entry.'));
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'right', 'left']}>
      <AppTabHeader
        title="Journal"
        subtitle={
          mode === 'private'
            ? 'Private to you'
            : mode === 'shared'
              ? `Shared with ${partnerName}`
              : 'Scrapbook & milestones'
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.controlsRow}>
          <View style={styles.segmentWrap}>
            <Pressable
              style={[styles.segmentButton, mode === 'private' && styles.segmentActive]}
              onPress={() => setMode('private')}>
              <View style={styles.segmentInner}>
                <KnotIcon
                  name="lock"
                  size={13}
                  color={mode === 'private' ? knotTheme.surface : knotTheme.textSecondary}
                />
                <Text style={[styles.segmentText, mode === 'private' && styles.segmentTextActive]}>
                  Private
                </Text>
              </View>
            </Pressable>
            <Pressable
              style={[styles.segmentButton, mode === 'shared' && styles.segmentActive]}
              onPress={() => setMode('shared')}>
              <View style={styles.segmentInner}>
                <KnotIcon
                  name="heart"
                  size={13}
                  color={mode === 'shared' ? knotTheme.surface : knotTheme.textSecondary}
                  filled={mode === 'shared'}
                />
                <Text style={[styles.segmentText, mode === 'shared' && styles.segmentTextActive]}>
                  Shared
                </Text>
              </View>
            </Pressable>
            <Pressable
              style={[styles.segmentButton, mode === 'memories' && styles.segmentActive]}
              onPress={() => setMode('memories')}>
              <View style={styles.segmentInner}>
                <KnotIcon
                  name="sparkles"
                  size={13}
                  color={mode === 'memories' ? knotTheme.surface : knotTheme.textSecondary}
                />
                <Text style={[styles.segmentText, mode === 'memories' && styles.segmentTextActive]}>
                  Memories
                </Text>
              </View>
            </Pressable>
          </View>

          <Pressable style={styles.newButton} onPress={() => setIsComposeOpen(true)}>
            <Text style={styles.newButtonText}>+ New</Text>
          </Pressable>
        </View>

        {mode === 'memories' ? (
          <>
            <View style={styles.card}>
              <Text style={styles.entryTitle}>Memory scrapbook photos (KNOT-019)</Text>
              <TextInput
                style={styles.input}
                placeholder="Caption for photo (optional)"
                placeholderTextColor={knotTheme.textMuted}
                value={memoryCaption}
                onChangeText={setMemoryCaption}
              />
              <Pressable
                style={[styles.primaryButton, uploadMemoryPhoto.isPending && styles.disabledButton]}
                disabled={uploadMemoryPhoto.isPending}
                onPress={() => void uploadMemoryPhoto.mutate()}>
                <View style={styles.segmentInner}>
                  <KnotIcon name="camera" size={16} color={knotTheme.surface} />
                  <Text style={styles.primaryButtonText}>
                    {uploadMemoryPhoto.isPending ? 'Uploading photo...' : 'Add photo memory'}
                  </Text>
                </View>
              </Pressable>

              {(memoriesQuery.data?.media ?? []).length === 0 ? (
                <Text style={styles.mutedText}>No shared memory photos uploaded yet.</Text>
              ) : (
                <View style={styles.mediaGrid}>
                  {(memoriesQuery.data?.media ?? []).map((item) => (
                    <View key={item.id} style={styles.mediaCard}>
                      {item.signedUrl ? (
                        <Image
                          source={{ uri: item.signedUrl }}
                          style={styles.mediaImage}
                          contentFit="cover"
                        />
                      ) : null}
                      {item.caption ? <Text style={styles.mediaCaption}>{item.caption}</Text> : null}
                    </View>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.entryTitle}>Relationship milestones (KNOT-020)</Text>
              <TextInput
                style={styles.input}
                placeholder="Milestone (e.g., First trip together)"
                placeholderTextColor={knotTheme.textMuted}
                value={milestoneTitle}
                onChangeText={setMilestoneTitle}
              />
              <TextInput
                style={styles.input}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={knotTheme.textMuted}
                value={milestoneDate}
                onChangeText={setMilestoneDate}
              />
              <View style={styles.moodWrap}>
                {MILESTONE_ICONS.map((icon) => {
                  const active = milestoneIcon === icon;
                  return (
                    <Pressable
                      key={icon}
                      style={[styles.moodChip, active && styles.moodChipActive]}
                      onPress={() => setMilestoneIcon(icon)}>
                      <KnotIcon
                        name={icon}
                        size={15}
                        color={active ? knotTheme.surface : knotTheme.plum}
                        filled={active}
                      />
                    </Pressable>
                  );
                })}
              </View>
              <Pressable
                style={[styles.primaryButton, addMilestone.isPending && styles.disabledButton]}
                disabled={addMilestone.isPending}
                onPress={() => void addMilestone.mutate()}>
                <Text style={styles.primaryButtonText}>
                  {addMilestone.isPending ? 'Saving...' : 'Save milestone'}
                </Text>
              </Pressable>
              {memoryError ? <Text style={styles.errorText}>{memoryError}</Text> : null}

              {(memoriesQuery.data?.milestones ?? []).map((ms) => (
                <View key={ms.id} style={styles.milestoneRow}>
                  <KnotIcon name={ms.icon_name || 'heart'} size={18} color={knotTheme.coral} filled />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.milestoneTitle}>{ms.title}</Text>
                    <Text style={styles.dateText}>{ms.milestone_date}</Text>
                  </View>
                  <Pressable
                    style={styles.chipDanger}
                    onPress={() => void deleteMilestone.mutateAsync(ms.id)}>
                    <Text style={styles.chipDangerText}>Delete</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          </>
        ) : (
          <BiometricVaultGate vaultTitle={mode === 'private' ? 'Private Journal' : 'Shared Journal'}>
            {listQuery.isLoading ? (
              <KnotSkeletonCard lines={3} />
            ) : entries.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>
                  {mode === 'private' ? 'No private entries yet' : 'No shared entries yet'}
                </Text>
                <Text style={styles.mutedText}>
                  {mode === 'private'
                    ? 'Private notes stay invisible to your partner (enforced by Postgres RLS).'
                    : `Publish a note whenever you want ${partnerName} to read it.`}
                </Text>
              </View>
            ) : (
              entries.map((entry) => {
                const isMine = entry.author_id === userId;
                return (
                  <View key={entry.id} style={styles.card}>
                    <View style={styles.cardHeader}>
                      <Text style={styles.moodPill}>{entry.mood}</Text>
                      <Text style={styles.dateText}>
                        {isMine ? 'You' : partnerName} · {entry.created_at.slice(0, 10)}
                      </Text>
                    </View>

                    {entry.title ? <Text style={styles.entryTitle}>{entry.title}</Text> : null}
                    <Text style={styles.entryBody}>{entry.body}</Text>

                    {isMine ? (
                      <View style={styles.entryActions}>
                        {entry.is_private ? (
                          <Pressable
                            style={styles.chipButton}
                            onPress={() => void publishEntry.mutateAsync(entry.id)}>
                            <Text style={styles.chipText}>Share with {partnerName}</Text>
                          </Pressable>
                        ) : null}
                        <Pressable
                          style={styles.chipDanger}
                          onPress={() => void deleteEntry.mutateAsync(entry.id)}>
                          <Text style={styles.chipDangerText}>Delete</Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </BiometricVaultGate>
        )}
      </ScrollView>

      <KnotBottomSheet
        visible={isComposeOpen}
        title="New journal entry"
        onDismiss={() => setIsComposeOpen(false)}>
        <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
          <TextInput
            style={styles.input}
            placeholder="Title (optional)"
            placeholderTextColor={knotTheme.textMuted}
            value={title}
            onChangeText={setTitle}
          />

          <Text style={styles.label}>Mood (required)</Text>
          <View style={styles.moodWrap}>
            {MOODS.map((mood) => {
              const active = selectedMood === mood;
              return (
                <Pressable
                  key={mood}
                  style={[styles.moodChip, active && styles.moodChipActive]}
                  onPress={() => setSelectedMood(mood)}>
                  <Text style={[styles.moodChipText, active && styles.moodChipTextActive]}>
                    {mood}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            style={styles.textarea}
            multiline
            numberOfLines={5}
            placeholder="Write what is on your mind..."
            placeholderTextColor={knotTheme.textMuted}
            value={body}
            onChangeText={setBody}
          />

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Keep private</Text>
              <Text style={styles.mutedText}>
                {isPrivate ? 'Hidden from partner' : `Visible to ${partnerName}`}
              </Text>
            </View>
            <Switch
              value={isPrivate}
              onValueChange={setIsPrivate}
              trackColor={{ true: knotTheme.plum, false: knotTheme.borderStrong }}
            />
          </View>

          {composeError ? <Text style={styles.errorText}>{composeError}</Text> : null}

          <Pressable
            style={[styles.primaryButton, createEntry.isPending && styles.disabledButton]}
            disabled={createEntry.isPending}
            onPress={handleCreate}>
            <Text style={styles.primaryButtonText}>
              {createEntry.isPending ? 'Saving...' : isPrivate ? 'Save privately' : 'Publish to shared'}
            </Text>
          </Pressable>
        </ScrollView>
      </KnotBottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: knotTheme.background,
  },
  modalArea: {
    flex: 1,
    backgroundColor: knotTheme.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: knotTheme.border,
    backgroundColor: knotTheme.surface,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: knotTheme.plum,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  scrollContent: {
    padding: 20,
    gap: 14,
  },
  sheetBody: {
    gap: 12,
    paddingBottom: 20,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  segmentWrap: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: knotTheme.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: knotTheme.border,
    padding: 3,
    gap: 4,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  mediaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  mediaCard: {
    width: '47%',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: knotTheme.border,
    backgroundColor: knotTheme.surfaceMuted,
  },
  mediaImage: {
    width: '100%',
    height: 120,
  },
  mediaCaption: {
    padding: 8,
    fontSize: 12,
    color: knotTheme.textPrimary,
  },
  milestoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: knotTheme.border,
  },
  milestoneTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  segmentActive: {
    backgroundColor: knotTheme.plum,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
    color: knotTheme.textSecondary,
  },
  segmentTextActive: {
    color: knotTheme.surface,
  },
  newButton: {
    backgroundColor: knotTheme.coral,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  newButtonText: {
    color: knotTheme.surface,
    fontSize: 14,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: knotTheme.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  mutedText: {
    fontSize: 13,
    lineHeight: 19,
    color: knotTheme.textSecondary,
  },
  card: {
    backgroundColor: knotTheme.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: knotTheme.border,
    gap: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  moodPill: {
    fontSize: 11,
    fontWeight: '700',
    color: knotTheme.plum,
    backgroundColor: knotTheme.coralTint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  dateText: {
    fontSize: 12,
    color: knotTheme.textMuted,
  },
  entryTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  entryBody: {
    fontSize: 14,
    lineHeight: 21,
    color: knotTheme.textPrimary,
  },
  entryActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  chipButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    backgroundColor: knotTheme.surfaceMuted,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: knotTheme.plumDeep,
  },
  chipDanger: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: knotTheme.dangerBorder,
    backgroundColor: knotTheme.dangerBg,
  },
  chipDangerText: {
    fontSize: 12,
    fontWeight: '600',
    color: knotTheme.danger,
  },
  input: {
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: knotTheme.textPrimary,
    backgroundColor: knotTheme.surface,
  },
  textarea: {
    minHeight: 140,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: knotTheme.textPrimary,
    backgroundColor: knotTheme.surface,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  moodWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  moodChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: knotTheme.borderStrong,
    backgroundColor: knotTheme.surface,
  },
  moodChipActive: {
    backgroundColor: knotTheme.plum,
    borderColor: knotTheme.plum,
  },
  moodChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: knotTheme.textSecondary,
  },
  moodChipTextActive: {
    color: knotTheme.surface,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: knotTheme.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: knotTheme.border,
  },
  primaryButton: {
    backgroundColor: knotTheme.plum,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: knotTheme.surface,
    fontSize: 15,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.6,
  },
  errorText: {
    fontSize: 13,
    color: knotTheme.danger,
  },
});
