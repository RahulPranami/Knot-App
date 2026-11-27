import { useAuth } from '@clerk/expo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { KnotBottomSheet } from '@/components/KnotBottomSheet';
import { KnotIcon } from '@/components/KnotIcon';
import { QrCodeSvg } from '@/components/QrCodeSvg';
import { BiometricVaultGate } from '@/features/auth/components/BiometricVaultGate';
import { ProfileShell } from '@/features/auth/components/profile/ProfileShell';
import { profileStyles } from '@/features/auth/components/profile/profileStyles';
import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import {
  evaluateHealthGaps,
  evaluateVitalRuleAlert,
  HEALTH_SECTIONS,
  PERMISSION_LEVEL_LABELS,
  type PermissionLevel,
  resolveSectionVisibility,
} from '@/lib/healthPermissions';
import { useSupabaseClient } from '@/lib/supabase';
import { knotHitSlop, knotTheme } from '@/lib/theme';

type HealthTab = 'mine' | 'permissions' | 'partner' | 'emergency';
type VitalMetric = 'bp' | 'heart_rate' | 'temperature' | 'spo2' | 'glucose' | 'weight';

const VITAL_LABELS: Record<VitalMetric, string> = {
  bp: 'Blood pressure',
  heart_rate: 'Heart rate',
  temperature: 'Temperature',
  spo2: 'SpO2',
  glucose: 'Glucose',
  weight: 'Weight',
};

/**
 * Health Vault: rule-based vitals, 17-section permission picker sheet, Edit & Approve review, and Emergency QR.
 */
export function HealthScreen() {
  const { userId } = useAuth();
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();
  const { data: coupleState } = useCoupleConnection();
  const coupleId = coupleState?.couple?.id ?? null;
  const partnerId = coupleState?.partner?.id ?? null;
  const partnerName = coupleState?.partner?.display_name ?? 'Partner';

  const [activeTab, setActiveTab] = useState<HealthTab>('mine');
  const [sectionKey, setSectionKey] = useState('allergies');
  const [itemTitle, setItemTitle] = useState('');
  const [itemDetails, setItemDetails] = useState('');
  const [vitalMetric, setVitalMetric] = useState<VitalMetric>('bp');
  const [vitalPrimary, setVitalPrimary] = useState('');
  const [vitalSecondary, setVitalSecondary] = useState('');
  const [medName, setMedName] = useState('');
  const [medDose, setMedDose] = useState('');
  const [medFreq, setMedFreq] = useState('Daily');
  const [vaxName, setVaxName] = useState('');
  const [vaxDate, setVaxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [vaxDose, setVaxDose] = useState('');
  const [apptProvider, setApptProvider] = useState('');
  const [apptDate, setApptDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [apptLocation, setApptLocation] = useState('');
  const [apptNotes, setApptNotes] = useState('');
  const [suggestSection, setSuggestSection] = useState('emergency');
  const [suggestTitle, setSuggestTitle] = useState('');
  const [suggestDetails, setSuggestDetails] = useState('');
  const [suggestNote, setSuggestNote] = useState('');
  const [editingPermSection, setEditingPermSection] = useState<{
    key: string;
    label: string;
    tier: 'open' | 'sensitive' | 'tier_a';
    current: PermissionLevel;
  } | null>(null);
  const [editingSuggestion, setEditingSuggestion] = useState<{
    id: string;
    sectionKey: string;
    title: string;
    details: string;
    rejectNote: string;
  } | null>(null);
  const [bloodType, setBloodType] = useState('');
  const [allergiesSummary, setAllergiesSummary] = useState('');
  const [medsSummary, setMedsSummary] = useState('');
  const [iceContact, setIceContact] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const mineQuery = useQuery({
    queryKey: ['health', 'mine', userId],
    enabled: Boolean(userId && activeTab === 'mine'),
    queryFn: async () => {
      if (!userId) {
        return {
          myItems: [],
          vitals: [],
          medications: [],
          vaccinations: [],
          appointments: [],
          itemPermissions: [],
          emergencyCard: null,
        };
      }

      const [
        { data: myItems, error: miErr },
        { data: vitals, error: vErr },
        { data: medications, error: medErr },
        { data: vaccinations, error: vaxErr },
        { data: appointments, error: apptErr },
        { data: itemPermissions, error: ipErr },
        { data: emergencyCard, error: ecErr },
      ] = await Promise.all([
        supabase
          .from('health_items')
          .select('*')
          .eq('owner_id', userId)
          .order('created_at', { ascending: false }),
        supabase
          .from('vital_logs')
          .select('*')
          .eq('owner_id', userId)
          .order('logged_at', { ascending: false })
          .limit(12),
        supabase
          .from('medications')
          .select('*')
          .eq('owner_id', userId)
          .order('created_at', { ascending: false }),
        supabase
          .from('vaccinations')
          .select('*')
          .eq('owner_id', userId)
          .order('administered_date', { ascending: false }),
        supabase
          .from('appointments')
          .select('*')
          .eq('owner_id', userId)
          .order('appointment_at', { ascending: true }),
        supabase.from('health_item_permissions').select('*').eq('owner_id', userId),
        supabase.from('emergency_cards').select('*').eq('owner_id', userId).maybeSingle(),
      ]);

      if (miErr) throw miErr;
      if (vErr) throw vErr;
      if (medErr) throw medErr;
      if (vaxErr) throw vaxErr;
      if (apptErr) throw apptErr;
      if (ipErr) throw ipErr;
      if (ecErr) throw ecErr;

      return {
        myItems: myItems ?? [],
        vitals: vitals ?? [],
        medications: medications ?? [],
        vaccinations: vaccinations ?? [],
        appointments: appointments ?? [],
        itemPermissions: itemPermissions ?? [],
        emergencyCard,
      };
    },
  });

  const permsQuery = useQuery({
    queryKey: ['health', 'perms', userId],
    enabled: Boolean(userId && activeTab === 'permissions'),
    queryFn: async () => {
      if (!userId) return [];
      const { data, error } = await supabase
        .from('health_section_permissions')
        .select('*')
        .eq('owner_id', userId);
      if (error) throw error;
      return data ?? [];
    },
  });

  const partnerQuery = useQuery({
    queryKey: ['health', 'partner', userId, partnerId],
    enabled: Boolean(userId && activeTab === 'partner'),
    queryFn: async () => {
      if (!userId) return { suggestions: [], partnerItems: [], partnerSections: [] };
      const [{ data: suggestions, error: sErr }, partnerItemsRes, partnerSecRes] = await Promise.all([
        supabase
          .from('health_suggestions')
          .select('*')
          .order('created_at', { ascending: false }),
        partnerId
          ? supabase
              .from('health_items')
              .select('*')
              .eq('owner_id', partnerId)
              .order('created_at', { ascending: false })
          : Promise.resolve({ data: [], error: null }),
        partnerId
          ? supabase
              .from('health_section_permissions')
              .select('section_key, level')
              .eq('owner_id', partnerId)
              .eq('partner_id', userId)
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (sErr) throw sErr;
      if (partnerItemsRes.error) throw partnerItemsRes.error;
      return {
        suggestions: suggestions ?? [],
        partnerItems: partnerItemsRes.data ?? [],
        partnerSections: partnerSecRes.data ?? [],
      };
    },
  });

  const emergencyQuery = useQuery({
    queryKey: ['health', 'emergency', userId],
    enabled: Boolean(userId && activeTab === 'emergency'),
    queryFn: async () => {
      if (!userId) return { card: null, token: null };
      const [{ data: card, error: cErr }, { data: tok, error: tErr }] = await Promise.all([
        supabase.from('emergency_cards').select('*').eq('owner_id', userId).maybeSingle(),
        supabase.from('emergency_card_tokens').select('token').eq('owner_id', userId).maybeSingle(),
      ]);
      if (cErr) throw cErr;
      if (tErr) throw tErr;
      return { card, token: tok?.token ?? null };
    },
  });

  const rotateEmergencyToken = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('rotate_emergency_token');
      if (error) throw error;
    },
    onSuccess: () => {
      setFeedback('Emergency QR token rotated; older printed QR codes are now revoked.');
      void queryClient.invalidateQueries({ queryKey: ['health', 'emergency', userId] });
    },
  });

  const addHealthItem = useMutation({
    mutationFn: async () => {
      if (!userId || !itemTitle.trim()) throw new Error('Enter an item title');
      const { error } = await supabase.from('health_items').insert({
        owner_id: userId,
        section_key: sectionKey,
        title: itemTitle.trim(),
        details: itemDetails.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setItemTitle('');
      setItemDetails('');
      void queryClient.invalidateQueries({ queryKey: ['health'] });
    },
  });

  const logVital = useMutation({
    mutationFn: async () => {
      if (!userId) throw new Error('Not signed in');
      const val1 = Number(vitalPrimary);
      if (!Number.isFinite(val1) || val1 <= 0) throw new Error('Enter a valid measurement');
      const val2 = vitalSecondary.trim() ? Number(vitalSecondary) : null;
      const unit =
        vitalMetric === 'bp'
          ? 'mmHg'
          : vitalMetric === 'heart_rate'
            ? 'bpm'
            : vitalMetric === 'temperature'
              ? 'C'
              : vitalMetric === 'glucose'
                ? 'mg/dL'
                : vitalMetric === 'weight'
                  ? 'kg'
                  : '%';

      const { error } = await supabase.from('vital_logs').insert({
        owner_id: userId,
        metric_type: vitalMetric,
        value_primary: val1,
        value_secondary: val2,
        unit,
      });
      if (error) throw error;
      const evaluation = evaluateVitalRuleAlert(vitalMetric, val1, val2);
      setFeedback(evaluation.message);
    },
    onSuccess: () => {
      setVitalPrimary('');
      setVitalSecondary('');
      void queryClient.invalidateQueries({ queryKey: ['health'] });
    },
  });

  const updatePermissionLevel = useMutation({
    mutationFn: async ({ key, nextLevel }: { key: string; nextLevel: PermissionLevel }) => {
      if (!userId || !partnerId) throw new Error('Partner required');
      const safeLevel = resolveSectionVisibility(key, nextLevel);
      const { error } = await supabase.from('health_section_permissions').upsert(
        {
          owner_id: userId,
          partner_id: partnerId,
          section_key: key,
          level: safeLevel,
          suggestions_enabled: safeLevel === 3,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'owner_id,partner_id,section_key' },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      setEditingPermSection(null);
      void queryClient.invalidateQueries({ queryKey: ['health'] });
    },
  });

  const restoreDefaultPermissions = useMutation({
    mutationFn: async () => {
      if (!userId || !partnerId) throw new Error('Partner required');
      const { error } = await supabase.rpc('seed_health_permissions', {
        target_owner_id: userId,
        target_partner_id: partnerId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setFeedback('17 health section permissions restored to defaults.');
      void queryClient.invalidateQueries({ queryKey: ['health'] });
    },
  });

  const submitSuggestion = useMutation({
    mutationFn: async () => {
      if (!partnerId || !suggestTitle.trim()) throw new Error('Enter a suggested item title');
      const { error } = await supabase.rpc('submit_health_suggestion', {
        target_owner_id: partnerId,
        target_section: suggestSection,
        payload: {
          title: suggestTitle.trim(),
          details: suggestDetails.trim() || undefined,
        },
        note_text: suggestNote.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setSuggestTitle('');
      setSuggestDetails('');
      setSuggestNote('');
      setFeedback(`Suggestion sent to ${partnerName} for review.`);
      void queryClient.invalidateQueries({ queryKey: ['health'] });
      void queryClient.invalidateQueries({ queryKey: ['tabs-unread-badges'] });
    },
  });

  const reviewSuggestion = useMutation({
    mutationFn: async ({
      id,
      decision,
      editedTitle = '',
      editedDetails = '',
      noteText = '',
    }: {
      id: string;
      decision: 'approved' | 'edited_approved' | 'rejected';
      editedTitle?: string;
      editedDetails?: string;
      noteText?: string;
    }) => {
      const { error } = await supabase.rpc('review_health_suggestion', {
        suggestion_id: id,
        decision,
        edited_title: editedTitle,
        edited_details: editedDetails,
        note_text: noteText,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setEditingSuggestion(null);
      void queryClient.invalidateQueries({ queryKey: ['health'] });
      void queryClient.invalidateQueries({ queryKey: ['tabs-unread-badges'] });
    },
  });

  const saveEmergencyCard = useMutation({
    mutationFn: async () => {
      if (!userId) throw new Error('Not signed in');
      const { error } = await supabase.from('emergency_cards').upsert({
        owner_id: userId,
        blood_type: bloodType.trim() || null,
        allergies_summary: allergiesSummary.trim() || null,
        meds_summary: medsSummary.trim() || null,
        emergency_contact: iceContact.trim() || null,
        pin_code: pinCode.trim() || null,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      if (!emergencyQuery.data?.token) {
        await supabase.rpc('rotate_emergency_token');
      }
      setFeedback('Emergency card & QR updated.');
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['health'] }),
  });

  const cycleItemOverride = useMutation({
    mutationFn: async ({
      itemId,
      secKey,
      currentOverride,
    }: {
      itemId: string;
      secKey: string;
      currentOverride: PermissionLevel | undefined;
    }) => {
      if (!userId || !partnerId) throw new Error('Partner required');
      if (currentOverride === 3) {
        const { error } = await supabase
          .from('health_item_permissions')
          .delete()
          .eq('owner_id', userId)
          .eq('partner_id', partnerId)
          .eq('item_id', itemId);
        if (error) throw error;
        return;
      }
      const nextLevel = (currentOverride === undefined ? 0 : currentOverride + 1) as PermissionLevel;
      const safeLevel = resolveSectionVisibility(secKey, nextLevel);
      const { error } = await supabase.from('health_item_permissions').upsert(
        {
          owner_id: userId,
          partner_id: partnerId,
          item_table: 'health_items',
          item_id: itemId,
          section_key: secKey,
          level: safeLevel,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'owner_id,partner_id,item_table,item_id' },
      );
      if (error) throw error;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['health'] }),
  });

  const addMedication = useMutation({
    mutationFn: async () => {
      if (!userId || !medName.trim() || !medDose.trim()) throw new Error('Enter medication name & dose.');
      const { error } = await supabase.from('medications').insert({
        owner_id: userId,
        name: medName.trim(),
        dose: medDose.trim(),
        frequency: medFreq.trim() || 'Daily',
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setMedName('');
      setMedDose('');
      void queryClient.invalidateQueries({ queryKey: ['health'] });
    },
  });

  const markMedicationTaken = useMutation({
    mutationFn: async (medId: string) => {
      const { error } = await supabase
        .from('medications')
        .update({ last_taken_at: new Date().toISOString() })
        .eq('id', medId);
      if (error) throw error;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['health'] }),
  });

  const addVaccination = useMutation({
    mutationFn: async () => {
      if (!userId || !vaxName.trim()) throw new Error('Enter vaccine name.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(vaxDate.trim())) throw new Error('Use YYYY-MM-DD date.');
      const { error } = await supabase.from('vaccinations').insert({
        owner_id: userId,
        name: vaxName.trim(),
        administered_date: vaxDate.trim(),
        dose_number: vaxDose.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setVaxName('');
      setVaxDose('');
      void queryClient.invalidateQueries({ queryKey: ['health'] });
    },
  });

  const addAppointment = useMutation({
    mutationFn: async () => {
      if (!userId || !apptProvider.trim()) throw new Error('Enter doctor or clinic name.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(apptDate.trim())) throw new Error('Use YYYY-MM-DD date.');
      const { error } = await supabase.from('appointments').insert({
        owner_id: userId,
        provider_name: apptProvider.trim(),
        appointment_at: `${apptDate.trim()}T10:00:00Z`,
        location: apptLocation.trim() || null,
        notes: apptNotes.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setApptProvider('');
      setApptLocation('');
      setApptNotes('');
      void queryClient.invalidateQueries({ queryKey: ['health'] });
    },
  });

  const syncApptToCalendar = useMutation({
    mutationFn: async (appt: { provider_name: string; appointment_at: string; location: string | null }) => {
      if (!coupleId || !userId) throw new Error('Couple required');
      const { error } = await supabase.from('events').insert({
        couple_id: coupleId,
        created_by: userId,
        title: `Appointment: ${appt.provider_name}`,
        event_date: appt.appointment_at.slice(0, 10),
        event_type: 'reminder',
        location: appt.location,
        all_day: false,
        start_time: '10:00',
        color: knotTheme.plum,
      });
      if (error) throw error;
      setFeedback(`Added "${appt.provider_name}" to shared Calendar.`);
    },
  });

  const myItems = mineQuery.data?.myItems ?? [];
  const gaps = evaluateHealthGaps({
    hasAllergies: myItems.some((item) => item.section_key === 'allergies'),
    hasVaccinations:
      myItems.some((item) => item.section_key === 'vaccinations') ||
      (mineQuery.data?.vaccinations ?? []).length > 0,
    hasEmergencyCard: Boolean(mineQuery.data?.emergencyCard?.emergency_contact),
    hasRecentVitals: (mineQuery.data?.vitals ?? []).length > 0,
  });

  const permMap = new Map((permsQuery.data ?? []).map((row) => [row.section_key, row.level]));
  const partnerSecMap = new Map(
    (partnerQuery.data?.partnerSections ?? []).map((row) => [row.section_key, row.level]),
  );
  const itemPermMap = new Map(
    (mineQuery.data?.itemPermissions ?? []).map((row) => [row.item_id, row.level as PermissionLevel]),
  );
  const incomingPending = (partnerQuery.data?.suggestions ?? []).filter(
    (s) => s.owner_id === userId && s.status === 'pending',
  );
  const mySubmittedSuggestions = (partnerQuery.data?.suggestions ?? []).filter(
    (s) => s.partner_id === userId,
  );
  const emergencyQrUrl = emergencyQuery.data?.token
    ? `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/emergency-card?token=${emergencyQuery.data.token}`
    : null;

  return (
    <ProfileShell title="Health & Privacy">
      <BiometricVaultGate vaultTitle="Health Vault">
        <View style={profileStyles.inlineActions}>
          {(['mine', 'permissions', 'partner', 'emergency'] as const).map((tab) => (
            <Pressable
              key={tab}
              style={[profileStyles.chipButton, activeTab === tab && styles.activeChip]}
              onPress={() => setActiveTab(tab)}>
              <Text style={[profileStyles.chipButtonText, activeTab === tab && styles.activeChipText]}>
                {tab === 'mine'
                  ? 'My Vault'
                  : tab === 'permissions'
                    ? '17 Permissions'
                    : tab === 'partner'
                      ? partnerName
                      : 'Emergency'}
              </Text>
            </Pressable>
          ))}
        </View>

        {feedback ? <Text style={profileStyles.statusText}>{feedback}</Text> : null}

        {activeTab === 'mine' ? (
          <>
            <View style={profileStyles.card}>
              <Text style={profileStyles.sectionTitle}>Preventive check-in (rule-based)</Text>
              {gaps.length === 0 ? (
                <Text style={profileStyles.statusText}>All baseline health sections have records.</Text>
              ) : (
                gaps.map((gap) => (
                  <Text key={gap} style={profileStyles.mutedText}>
                    • {gap}
                  </Text>
                ))
              )}
            </View>

            <View style={profileStyles.card}>
              <Text style={profileStyles.sectionTitle}>Add health record</Text>
              <View style={profileStyles.inlineActions}>
                {['allergies', 'vaccinations', 'medications', 'appointments', 'mental_health'].map((sec) => (
                  <Pressable
                    key={sec}
                    style={[profileStyles.chipButton, sectionKey === sec && styles.activeChip]}
                    onPress={() => setSectionKey(sec)}>
                    <Text
                      style={[
                        profileStyles.chipButtonText,
                        sectionKey === sec && styles.activeChipText,
                      ]}>
                      {sec.replace('_', ' ')}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                style={profileStyles.input}
                placeholder="Item title (e.g., Peanuts allergy)"
                placeholderTextColor={knotTheme.textMuted}
                value={itemTitle}
                onChangeText={setItemTitle}
              />
              <TextInput
                style={profileStyles.input}
                placeholder="Notes / dose (optional)"
                placeholderTextColor={knotTheme.textMuted}
                value={itemDetails}
                onChangeText={setItemDetails}
              />
              <Pressable
                style={profileStyles.primaryButton}
                onPress={() =>
                  void addHealthItem
                    .mutateAsync()
                    .catch((err) => setFeedback(formatSupabaseError(err, 'Failed')))
                }>
                <Text style={profileStyles.primaryButtonText}>Save health item</Text>
              </Pressable>

              {myItems.map((item) => {
                const override = itemPermMap.get(item.id);
                return (
                  <View key={item.id} style={profileStyles.itemCard}>
                    <Text style={{ fontWeight: '700', color: knotTheme.plumDeep }}>
                      [{item.section_key.replace('_', ' ')}] {item.title}
                    </Text>
                    {item.suggested_by ? (
                      <Text style={profileStyles.statusText}>
                        Suggested by {partnerName} · Approved by you
                      </Text>
                    ) : null}
                    {item.details ? <Text style={profileStyles.mutedText}>{item.details}</Text> : null}
                    {partnerId ? (
                      <Pressable
                        hitSlop={knotHitSlop}
                        style={profileStyles.chipButton}
                        onPress={() =>
                          void cycleItemOverride
                            .mutateAsync({
                              itemId: item.id,
                              secKey: item.section_key,
                              currentOverride: override,
                            })
                            .catch((err) => setFeedback(formatSupabaseError(err, 'Override failed')))
                        }>
                        <Text style={profileStyles.chipButtonText}>
                          Access:{' '}
                          {override === undefined
                            ? 'Inherit section'
                            : PERMISSION_LEVEL_LABELS[override]}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                );
              })}
            </View>

            <View style={profileStyles.card}>
              <Text style={profileStyles.sectionTitle}>Medications</Text>
              <TextInput
                style={profileStyles.input}
                placeholder="Medication name (e.g., Vitamin D3)"
                placeholderTextColor={knotTheme.textMuted}
                value={medName}
                onChangeText={setMedName}
              />
              <TextInput
                style={profileStyles.input}
                placeholder="Dose (e.g., 1000 IU)"
                placeholderTextColor={knotTheme.textMuted}
                value={medDose}
                onChangeText={setMedDose}
              />
              <TextInput
                style={profileStyles.input}
                placeholder="Frequency (e.g., Daily after breakfast)"
                placeholderTextColor={knotTheme.textMuted}
                value={medFreq}
                onChangeText={setMedFreq}
              />
              <Pressable
                style={profileStyles.secondaryButton}
                onPress={() =>
                  void addMedication
                    .mutateAsync()
                    .catch((err) => setFeedback(formatSupabaseError(err, 'Failed')))
                }>
                <Text style={profileStyles.secondaryButtonText}>Add medication</Text>
              </Pressable>
              {(mineQuery.data?.medications ?? []).map((med) => (
                <View key={med.id} style={profileStyles.itemCard}>
                  <View style={profileStyles.itemRow}>
                    <Text style={{ fontWeight: '700', color: knotTheme.plumDeep, flex: 1 }}>
                      {med.name} · {med.dose}
                    </Text>
                    <Pressable
                      hitSlop={knotHitSlop}
                      style={profileStyles.chipButton}
                      onPress={() => void markMedicationTaken.mutateAsync(med.id)}>
                      <Text style={profileStyles.chipButtonText}>Mark taken</Text>
                    </Pressable>
                  </View>
                  <Text style={profileStyles.mutedText}>
                    {med.frequency} ·{' '}
                    {med.last_taken_at ? `Last taken ${med.last_taken_at.slice(0, 10)}` : 'Not logged today'}
                  </Text>
                </View>
              ))}
            </View>

            <View style={profileStyles.card}>
              <Text style={profileStyles.sectionTitle}>Vaccinations &amp; Appointments</Text>
              <TextInput
                style={profileStyles.input}
                placeholder="Vaccine name (e.g., Annual Flu Shot)"
                placeholderTextColor={knotTheme.textMuted}
                value={vaxName}
                onChangeText={setVaxName}
              />
              <TextInput
                style={profileStyles.input}
                placeholder="Date YYYY-MM-DD"
                placeholderTextColor={knotTheme.textMuted}
                value={vaxDate}
                onChangeText={setVaxDate}
              />
              <TextInput
                style={profileStyles.input}
                placeholder="Dose # / Lot # (optional)"
                placeholderTextColor={knotTheme.textMuted}
                value={vaxDose}
                onChangeText={setVaxDose}
              />
              <Pressable
                style={profileStyles.secondaryButton}
                onPress={() =>
                  void addVaccination
                    .mutateAsync()
                    .catch((err) => setFeedback(formatSupabaseError(err, 'Failed')))
                }>
                <Text style={profileStyles.secondaryButtonText}>Log vaccination</Text>
              </Pressable>
              {(mineQuery.data?.vaccinations ?? []).map((vax) => (
                <View key={vax.id} style={profileStyles.itemCard}>
                  <Text style={{ fontWeight: '700', color: knotTheme.plumDeep }}>
                    {vax.name} · {vax.administered_date}
                    {vax.dose_number ? ` · Dose ${vax.dose_number}` : ''}
                  </Text>
                </View>
              ))}

              <TextInput
                style={profileStyles.input}
                placeholder="Clinic / doctor name"
                placeholderTextColor={knotTheme.textMuted}
                value={apptProvider}
                onChangeText={setApptProvider}
              />
              <TextInput
                style={profileStyles.input}
                placeholder="Appointment date YYYY-MM-DD"
                placeholderTextColor={knotTheme.textMuted}
                value={apptDate}
                onChangeText={setApptDate}
              />
              <TextInput
                style={profileStyles.input}
                placeholder="Clinic location (optional)"
                placeholderTextColor={knotTheme.textMuted}
                value={apptLocation}
                onChangeText={setApptLocation}
              />
              <TextInput
                style={profileStyles.input}
                placeholder="Prep / visit outcome notes (optional)"
                placeholderTextColor={knotTheme.textMuted}
                value={apptNotes}
                onChangeText={setApptNotes}
              />
              <Pressable
                style={profileStyles.secondaryButton}
                onPress={() =>
                  void addAppointment
                    .mutateAsync()
                    .catch((err) => setFeedback(formatSupabaseError(err, 'Failed')))
                }>
                <Text style={profileStyles.secondaryButtonText}>Add appointment</Text>
              </Pressable>
              {(mineQuery.data?.appointments ?? []).map((appt) => (
                <View key={appt.id} style={profileStyles.itemCard}>
                  <Text style={{ fontWeight: '700', color: knotTheme.plumDeep }}>
                    {appt.provider_name} · {appt.appointment_at.slice(0, 10)}
                  </Text>
                  {appt.location ? <Text style={profileStyles.mutedText}>{appt.location}</Text> : null}
                  {appt.notes ? <Text style={profileStyles.mutedText}>{appt.notes}</Text> : null}
                  {coupleId ? (
                    <Pressable
                      hitSlop={knotHitSlop}
                      style={profileStyles.chipButton}
                      onPress={() =>
                        void syncApptToCalendar
                          .mutateAsync(appt)
                          .catch((err) => setFeedback(formatSupabaseError(err, 'Failed')))
                      }>
                      <Text style={profileStyles.chipButtonText}>Add to Couple Calendar</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </View>

            <View style={profileStyles.card}>
              <Text style={profileStyles.sectionTitle}>Vital signs tracker</Text>
              <View style={profileStyles.inlineActions}>
                {(['bp', 'heart_rate', 'temperature', 'spo2', 'glucose', 'weight'] as const).map((metric) => (
                  <Pressable
                    key={metric}
                    style={[profileStyles.chipButton, vitalMetric === metric && styles.activeChip]}
                    onPress={() => setVitalMetric(metric)}>
                    <Text
                      style={[
                        profileStyles.chipButtonText,
                        vitalMetric === metric && styles.activeChipText,
                      ]}>
                      {VITAL_LABELS[metric]}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                style={profileStyles.input}
                keyboardType="numeric"
                placeholder={vitalMetric === 'bp' ? 'Systolic (e.g., 120)' : `Value (${VITAL_LABELS[vitalMetric]})`}
                placeholderTextColor={knotTheme.textMuted}
                value={vitalPrimary}
                onChangeText={setVitalPrimary}
              />
              {vitalMetric === 'bp' ? (
                <TextInput
                  style={profileStyles.input}
                  keyboardType="numeric"
                  placeholder="Diastolic (e.g., 80)"
                  placeholderTextColor={knotTheme.textMuted}
                  value={vitalSecondary}
                  onChangeText={setVitalSecondary}
                />
              ) : null}
              <Pressable
                style={profileStyles.secondaryButton}
                onPress={() =>
                  void logVital
                    .mutateAsync()
                    .catch((err) => setFeedback(formatSupabaseError(err, 'Failed')))
                }>
                <Text style={profileStyles.secondaryButtonText}>Log vital</Text>
              </Pressable>
              {(mineQuery.data?.vitals ?? []).slice(0, 4).map((v) => (
                <Text key={v.id} style={profileStyles.mutedText}>
                  • {VITAL_LABELS[(v.metric_type as VitalMetric) || 'bp'] ?? v.metric_type}:{' '}
                  {v.value_primary}
                  {v.value_secondary ? `/${v.value_secondary}` : ''} {v.unit} ({v.logged_at.slice(0, 10)})
                </Text>
              ))}
            </View>
          </>
        ) : null}

        {activeTab === 'permissions' ? (
          <View style={profileStyles.card}>
            <View style={profileStyles.itemRow}>
              <Text style={profileStyles.sectionTitle}>17-Section Access</Text>
              {partnerId ? (
                <Pressable
                  hitSlop={knotHitSlop}
                  style={profileStyles.chipButton}
                  disabled={restoreDefaultPermissions.isPending}
                  onPress={() =>
                    void restoreDefaultPermissions
                      .mutateAsync()
                      .catch((err) => setFeedback(formatSupabaseError(err, 'Failed')))
                  }>
                  <Text style={profileStyles.chipButtonText}>Restore defaults</Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={profileStyles.mutedText}>
              Tier A sections stay permanently Hidden (0). Sensitive clinical records cap at View-Only (2).
            </Text>
            {HEALTH_SECTIONS.map((section) => {
              const level = resolveSectionVisibility(section.key, permMap.get(section.key));
              return (
                <View key={section.key} style={profileStyles.itemCard}>
                  <View style={profileStyles.itemRow}>
                    <Text style={{ fontWeight: '700', color: knotTheme.plumDeep, flex: 1 }}>
                      {section.label}
                    </Text>
                    {section.tier === 'tier_a' ? (
                      <Text style={profileStyles.mutedText}>Always hidden</Text>
                    ) : (
                      <Pressable
                        hitSlop={knotHitSlop}
                        style={[profileStyles.chipButton, { flexDirection: 'row', alignItems: 'center', gap: 5 }]}
                        onPress={() =>
                          setEditingPermSection({
                            key: section.key,
                            label: section.label,
                            tier: section.tier,
                            current: level,
                          })
                        }>
                        <Text style={profileStyles.chipButtonText}>
                          {PERMISSION_LEVEL_LABELS[level]}
                        </Text>
                        <KnotIcon name="refresh" size={12} color={knotTheme.plumDeep} />
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        {activeTab === 'partner' ? (
          <>
            {incomingPending.length > 0 ? (
              <View style={profileStyles.card}>
                <Text style={profileStyles.sectionTitle}>
                  Review Queue ({incomingPending.length} pending)
                </Text>
                {incomingPending.map((sug) => {
                  const payload = sug.suggestion_data as { title?: string; details?: string };
                  return (
                    <View key={sug.id} style={profileStyles.itemCard}>
                      <Text style={{ fontWeight: '700', color: knotTheme.plumDeep }}>
                        [{sug.section_key.replace('_', ' ')}] {payload?.title ?? 'Suggested item'}
                      </Text>
                      {payload?.details ? <Text style={profileStyles.mutedText}>{payload.details}</Text> : null}
                      {sug.note ? <Text style={profileStyles.mutedText}>Note: {sug.note}</Text> : null}
                      <View style={profileStyles.inlineActions}>
                        <Pressable
                          style={profileStyles.chipButton}
                          onPress={() =>
                            void reviewSuggestion.mutateAsync({ id: sug.id, decision: 'approved' })
                          }>
                          <Text style={profileStyles.chipButtonText}>Approve</Text>
                        </Pressable>
                        <Pressable
                          style={profileStyles.chipButton}
                          onPress={() =>
                            setEditingSuggestion({
                              id: sug.id,
                              sectionKey: sug.section_key,
                              title: payload?.title ?? '',
                              details: payload?.details ?? '',
                              rejectNote: '',
                            })
                          }>
                          <Text style={profileStyles.chipButtonText}>Edit / Note</Text>
                        </Pressable>
                        <Pressable
                          style={profileStyles.chipDangerButton}
                          onPress={() =>
                            void reviewSuggestion.mutateAsync({ id: sug.id, decision: 'rejected' })
                          }>
                          <Text style={profileStyles.chipDangerText}>Reject</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : null}

            <View style={profileStyles.card}>
              <Text style={profileStyles.sectionTitle}>{partnerName}&apos;s shared health sections</Text>
              {HEALTH_SECTIONS.filter((sec) => sec.tier !== 'tier_a').map((sec) => {
                const eff = resolveSectionVisibility(sec.key, partnerSecMap.get(sec.key));
                if (eff === 0) return null;
                const itemsInSec = (partnerQuery.data?.partnerItems ?? []).filter(
                  (item) => item.section_key === sec.key,
                );
                return (
                  <View key={sec.key} style={profileStyles.itemCard}>
                    <View style={profileStyles.itemRow}>
                      <Text style={{ fontWeight: '700', color: knotTheme.plumDeep, flex: 1 }}>
                        {sec.label}
                      </Text>
                      <Text style={profileStyles.mutedText}>{PERMISSION_LEVEL_LABELS[eff]}</Text>
                    </View>
                    {eff === 1 ? (
                      <Text style={profileStyles.mutedText}>
                        Locked section — details hidden ({itemsInSec.length} shared items visible)
                      </Text>
                    ) : itemsInSec.length === 0 ? (
                      <Text style={profileStyles.mutedText}>No items added yet.</Text>
                    ) : (
                      itemsInSec.map((item) => (
                        <View key={item.id} style={{ paddingTop: 4 }}>
                          <Text style={{ fontWeight: '600', color: knotTheme.textPrimary }}>• {item.title}</Text>
                          {item.details ? <Text style={profileStyles.mutedText}>{item.details}</Text> : null}
                        </View>
                      ))
                    )}
                    {eff === 3 ? (
                      <Pressable
                        hitSlop={knotHitSlop}
                        style={profileStyles.chipButton}
                        onPress={() => setSuggestSection(sec.key)}>
                        <Text style={profileStyles.chipButtonText}>+ Suggest in {sec.label}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                );
              })}
            </View>

            <View style={profileStyles.card}>
              <Text style={profileStyles.sectionTitle}>Suggest an item to {partnerName}</Text>
              <View style={profileStyles.inlineActions}>
                {HEALTH_SECTIONS.filter((sec) => sec.tier === 'open').slice(0, 6).map((sec) => (
                  <Pressable
                    key={sec.key}
                    style={[profileStyles.chipButton, suggestSection === sec.key && styles.activeChip]}
                    onPress={() => setSuggestSection(sec.key)}>
                    <Text
                      style={[
                        profileStyles.chipButtonText,
                        suggestSection === sec.key && styles.activeChipText,
                      ]}>
                      {sec.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                style={profileStyles.input}
                placeholder={`Suggested ${suggestSection.replace('_', ' ')} title`}
                placeholderTextColor={knotTheme.textMuted}
                value={suggestTitle}
                onChangeText={setSuggestTitle}
              />
              <TextInput
                style={profileStyles.input}
                placeholder="Dose / reaction / provider details (optional)"
                placeholderTextColor={knotTheme.textMuted}
                value={suggestDetails}
                onChangeText={setSuggestDetails}
              />
              <TextInput
                style={profileStyles.input}
                placeholder={`Note for ${partnerName} (optional)`}
                placeholderTextColor={knotTheme.textMuted}
                value={suggestNote}
                onChangeText={setSuggestNote}
              />
              <Pressable
                style={profileStyles.primaryButton}
                onPress={() =>
                  void submitSuggestion
                    .mutateAsync()
                    .catch((err) => setFeedback(formatSupabaseError(err, 'Failed')))
                }>
                <Text style={profileStyles.primaryButtonText}>Submit suggestion</Text>
              </Pressable>
            </View>

            {mySubmittedSuggestions.length > 0 ? (
              <View style={profileStyles.card}>
                <Text style={profileStyles.sectionTitle}>Your submitted suggestions</Text>
                {mySubmittedSuggestions.map((sug) => {
                  const payload = sug.suggestion_data as { title?: string };
                  return (
                    <View key={sug.id} style={profileStyles.itemCard}>
                      <Text style={{ fontWeight: '700', color: knotTheme.plumDeep }}>
                        [{sug.section_key.replace('_', ' ')}] {payload?.title ?? 'Item'} · {sug.status}
                      </Text>
                      {sug.owner_note ? (
                        <Text style={profileStyles.mutedText}>Owner note: {sug.owner_note}</Text>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            ) : null}
          </>
        ) : null}

        {activeTab === 'emergency' ? (
          <View style={profileStyles.card}>
            <Text style={profileStyles.sectionTitle}>Emergency Health QR</Text>
            {emergencyQuery.data?.card ? (
              <View style={profileStyles.itemCard}>
                <Text style={profileStyles.mutedText}>
                  Blood: {emergencyQuery.data.card.blood_type ?? '—'} · ICE:{' '}
                  {emergencyQuery.data.card.emergency_contact ?? '—'}
                </Text>
                <Text style={profileStyles.mutedText}>
                  Allergies: {emergencyQuery.data.card.allergies_summary ?? '—'}
                </Text>
              </View>
            ) : null}
            {emergencyQrUrl ? (
              <View style={{ alignItems: 'center', gap: 8, paddingVertical: 6 }}>
                <QrCodeSvg value={emergencyQrUrl} size={148} />
                <Text style={profileStyles.mutedText} selectable>
                  PIN-gated responder link active
                </Text>
                <Pressable
                  style={profileStyles.chipButton}
                  disabled={rotateEmergencyToken.isPending}
                  onPress={() => void rotateEmergencyToken.mutateAsync()}>
                  <Text style={profileStyles.chipButtonText}>
                    {rotateEmergencyToken.isPending ? 'Rotating...' : 'Rotate / Revoke QR Token'}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <Text style={profileStyles.mutedText}>
                Save your 4-digit PIN below to generate your revocable Emergency QR code.
              </Text>
            )}
            <TextInput
              style={profileStyles.input}
              placeholder="Blood type (e.g., O+)"
              placeholderTextColor={knotTheme.textMuted}
              value={bloodType}
              onChangeText={setBloodType}
            />
            <TextInput
              style={profileStyles.input}
              placeholder="Critical allergies summary"
              placeholderTextColor={knotTheme.textMuted}
              value={allergiesSummary}
              onChangeText={setAllergiesSummary}
            />
            <TextInput
              style={profileStyles.input}
              placeholder="Active critical medications"
              placeholderTextColor={knotTheme.textMuted}
              value={medsSummary}
              onChangeText={setMedsSummary}
            />
            <TextInput
              style={profileStyles.input}
              placeholder="Emergency contact name & phone"
              placeholderTextColor={knotTheme.textMuted}
              value={iceContact}
              onChangeText={setIceContact}
            />
            <TextInput
              style={profileStyles.input}
              keyboardType="numeric"
              maxLength={4}
              placeholder="4-digit PIN"
              placeholderTextColor={knotTheme.textMuted}
              value={pinCode}
              onChangeText={setPinCode}
            />
            <Pressable
              style={profileStyles.primaryButton}
              onPress={() =>
                void saveEmergencyCard
                  .mutateAsync()
                  .catch((err) => setFeedback(formatSupabaseError(err, 'Failed')))
              }>
              <Text style={profileStyles.primaryButtonText}>Save emergency card</Text>
            </Pressable>
          </View>
        ) : null}

        <KnotBottomSheet
          visible={Boolean(editingPermSection)}
          title={editingPermSection?.label ?? 'Section access'}
          onDismiss={() => setEditingPermSection(null)}>
          {editingPermSection ? (
            <View style={{ gap: 10 }}>
              {([0, 1, 2, 3] as PermissionLevel[])
                .filter((lvl) => (editingPermSection.tier === 'sensitive' ? lvl <= 2 : true))
                .map((lvl) => {
                  const active = editingPermSection.current === lvl;
                  return (
                    <Pressable
                      key={lvl}
                      style={[profileStyles.chipButton, active && styles.activeChip]}
                      onPress={() =>
                        void updatePermissionLevel
                          .mutateAsync({ key: editingPermSection.key, nextLevel: lvl })
                          .catch((err) => setFeedback(formatSupabaseError(err, 'Failed')))
                      }>
                      <Text style={[profileStyles.chipButtonText, active && styles.activeChipText]}>
                        {PERMISSION_LEVEL_LABELS[lvl]}
                      </Text>
                    </Pressable>
                  );
                })}
            </View>
          ) : null}
        </KnotBottomSheet>

        <KnotBottomSheet
          visible={Boolean(editingSuggestion)}
          title="Edit or reject suggestion"
          onDismiss={() => setEditingSuggestion(null)}>
          {editingSuggestion ? (
            <View style={{ gap: 10 }}>
              <TextInput
                style={profileStyles.input}
                placeholder="Edited title"
                placeholderTextColor={knotTheme.textMuted}
                value={editingSuggestion.title}
                onChangeText={(text) =>
                  setEditingSuggestion((prev) => (prev ? { ...prev, title: text } : null))
                }
              />
              <TextInput
                style={profileStyles.input}
                placeholder="Edited details"
                placeholderTextColor={knotTheme.textMuted}
                value={editingSuggestion.details}
                onChangeText={(text) =>
                  setEditingSuggestion((prev) => (prev ? { ...prev, details: text } : null))
                }
              />
              <TextInput
                style={profileStyles.input}
                placeholder="Optional note to partner"
                placeholderTextColor={knotTheme.textMuted}
                value={editingSuggestion.rejectNote}
                onChangeText={(text) =>
                  setEditingSuggestion((prev) => (prev ? { ...prev, rejectNote: text } : null))
                }
              />
              <Pressable
                style={profileStyles.primaryButton}
                onPress={() =>
                  void reviewSuggestion.mutateAsync({
                    id: editingSuggestion.id,
                    decision: 'edited_approved',
                    editedTitle: editingSuggestion.title,
                    editedDetails: editingSuggestion.details,
                    noteText: editingSuggestion.rejectNote,
                  })
                }>
                <Text style={profileStyles.primaryButtonText}>Edit &amp; Approve</Text>
              </Pressable>
              <Pressable
                style={profileStyles.dangerButton}
                onPress={() =>
                  void reviewSuggestion.mutateAsync({
                    id: editingSuggestion.id,
                    decision: 'rejected',
                    noteText: editingSuggestion.rejectNote,
                  })
                }>
                <Text style={profileStyles.dangerButtonText}>Reject with note</Text>
              </Pressable>
            </View>
          ) : null}
        </KnotBottomSheet>
      </BiometricVaultGate>
    </ProfileShell>
  );
}

const styles = StyleSheet.create({
  activeChip: {
    backgroundColor: knotTheme.plum,
    borderColor: knotTheme.plum,
  },
  activeChipText: {
    color: knotTheme.surface,
  },
});
