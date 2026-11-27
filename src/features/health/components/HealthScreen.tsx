import { useAuth } from '@clerk/expo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { KnotIcon } from '@/components/KnotIcon';
import { QrCodeSvg } from '@/components/QrCodeSvg';
import { BiometricVaultGate } from '@/features/auth/components/BiometricVaultGate';
import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import { ProfileShell } from '@/features/auth/components/profile/ProfileShell';
import { profileStyles } from '@/features/auth/components/profile/profileStyles';
import {
  evaluateHealthGaps,
  evaluateVitalRuleAlert,
  HEALTH_SECTIONS,
  PERMISSION_LEVEL_LABELS,
  type PermissionLevel,
  resolveSectionVisibility,
} from '@/lib/healthPermissions';
import { useSupabaseClient } from '@/lib/supabase';
import { knotTheme } from '@/lib/theme';

type HealthTab = 'mine' | 'permissions' | 'partner' | 'emergency';

/**
 * Health Vault, rule-based vitals & preventive checks, 17-section 4-level permissions, suggestions, and Emergency Card.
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
  const [vitalMetric, setVitalMetric] = useState<'bp' | 'heart_rate' | 'temperature' | 'spo2'>('bp');
  const [vitalPrimary, setVitalPrimary] = useState('');
  const [vitalSecondary, setVitalSecondary] = useState('');
  const [medName, setMedName] = useState('');
  const [medDose, setMedDose] = useState('');
  const [medFreq, setMedFreq] = useState('Daily');
  const [vaxName, setVaxName] = useState('');
  const [vaxDate, setVaxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [apptProvider, setApptProvider] = useState('');
  const [apptDate, setApptDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [apptLocation, setApptLocation] = useState('');
  const [suggestSection, setSuggestSection] = useState('emergency');
  const [suggestTitle, setSuggestTitle] = useState('');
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
      if (!userId) return { suggestions: [], partnerItems: [] };
      const [{ data: suggestions, error: sErr }, partnerItemsRes] = await Promise.all([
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
      ]);
      if (sErr) throw sErr;
      if (partnerItemsRes.error) throw partnerItemsRes.error;
      return {
        suggestions: suggestions ?? [],
        partnerItems: partnerItemsRes.data ?? [],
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
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['health'] }),
  });

  const submitSuggestion = useMutation({
    mutationFn: async () => {
      if (!partnerId || !suggestTitle.trim()) throw new Error('Enter a suggested item title');
      const { error } = await supabase.rpc('submit_health_suggestion', {
        target_owner_id: partnerId,
        target_section: suggestSection,
        payload: { title: suggestTitle.trim() },
        note_text: '',
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setSuggestTitle('');
      setFeedback(`Suggestion sent to ${partnerName} for review.`);
      void queryClient.invalidateQueries({ queryKey: ['health'] });
    },
  });

  const reviewSuggestion = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: 'approved' | 'rejected' }) => {
      const { error } = await supabase.rpc('review_health_suggestion', {
        suggestion_id: id,
        decision,
        edited_title: '',
        edited_details: '',
        note_text: '',
      });
      if (error) throw error;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['health'] }),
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
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setVaxName('');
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
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setApptProvider('');
      setApptLocation('');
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
        color: '#79354C',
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

  const permMap = new Map(
    (permsQuery.data ?? []).map((row) => [row.section_key, row.level]),
  );
  const itemPermMap = new Map(
    (mineQuery.data?.itemPermissions ?? []).map((row) => [row.item_id, row.level as PermissionLevel]),
  );
  const incomingPending = (partnerQuery.data?.suggestions ?? []).filter(
    (s) => s.owner_id === userId && s.status === 'pending',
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
                    [{item.section_key}] {item.title}
                  </Text>
                  {item.suggested_by ? (
                    <Text style={profileStyles.statusText}>
                      Suggested by {partnerName} · Approved by you
                    </Text>
                  ) : null}
                  {item.details ? <Text style={profileStyles.mutedText}>{item.details}</Text> : null}
                  {partnerId ? (
                    <Pressable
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
            <Text style={profileStyles.sectionTitle}>Medications (KNOT-046)</Text>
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
            <Text style={profileStyles.sectionTitle}>Vaccinations &amp; Appointments (KNOT-047/048)</Text>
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
                {coupleId ? (
                  <Pressable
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
            <Text style={profileStyles.sectionTitle}>Vital signs tracker (KNOT-051b)</Text>
            <View style={profileStyles.inlineActions}>
              {(['bp', 'heart_rate', 'temperature', 'spo2'] as const).map((metric) => (
                <Pressable
                  key={metric}
                  style={[profileStyles.chipButton, vitalMetric === metric && styles.activeChip]}
                  onPress={() => setVitalMetric(metric)}>
                  <Text
                    style={[
                      profileStyles.chipButtonText,
                      vitalMetric === metric && styles.activeChipText,
                    ]}>
                    {metric.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              style={profileStyles.input}
              keyboardType="numeric"
              placeholder={vitalMetric === 'bp' ? 'Systolic (e.g., 120)' : 'Value'}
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
          </View>
        </>
      ) : null}

      {activeTab === 'permissions' ? (
        <View style={profileStyles.card}>
          <Text style={profileStyles.sectionTitle}>17-Section Partner Access (KNOT-083)</Text>
          <Text style={profileStyles.mutedText}>
            Tier A sections remain permanently Hidden (0). Sensitive clinical records cap at
            View-Only (2).
          </Text>
          {HEALTH_SECTIONS.map((section) => {
            const level = resolveSectionVisibility(section.key, permMap.get(section.key));
            const maxLevel: PermissionLevel =
              section.tier === 'tier_a' ? 0 : section.tier === 'sensitive' ? 2 : 3;
            const nextLevel = ((level + 1) % (maxLevel + 1)) as PermissionLevel;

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
                      style={[profileStyles.chipButton, { flexDirection: 'row', alignItems: 'center', gap: 5 }]}
                      onPress={() =>
                        void updatePermissionLevel
                          .mutateAsync({ key: section.key, nextLevel })
                          .catch((err) => setFeedback(formatSupabaseError(err, 'Failed')))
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
                const payload = sug.suggestion_data as { title?: string };
                return (
                  <View key={sug.id} style={profileStyles.itemCard}>
                    <Text style={{ fontWeight: '700', color: knotTheme.plumDeep }}>
                      [{sug.section_key}] {payload?.title ?? 'Suggested item'}
                    </Text>
                    <View style={profileStyles.inlineActions}>
                      <Pressable
                        style={profileStyles.chipButton}
                        onPress={() =>
                          void reviewSuggestion.mutateAsync({ id: sug.id, decision: 'approved' })
                        }>
                        <Text style={profileStyles.chipButtonText}>Approve</Text>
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
            <Text style={profileStyles.sectionTitle}>Visible items shared by {partnerName}</Text>
            {(partnerQuery.data?.partnerItems ?? []).length === 0 ? (
              <Text style={profileStyles.mutedText}>
                No partner health items are currently shared at View/Contributor level.
              </Text>
            ) : (
              (partnerQuery.data?.partnerItems ?? []).map((item) => (
                <View key={item.id} style={profileStyles.itemCard}>
                  <Text style={{ fontWeight: '700', color: knotTheme.plumDeep }}>
                    [{item.section_key}] {item.title}
                  </Text>
                  {item.details ? <Text style={profileStyles.mutedText}>{item.details}</Text> : null}
                </View>
              ))
            )}
          </View>

          <View style={profileStyles.card}>
            <Text style={profileStyles.sectionTitle}>Suggest an item to {partnerName}</Text>
            <TextInput
              style={profileStyles.input}
              placeholder="Section (e.g., emergency)"
              placeholderTextColor={knotTheme.textMuted}
              value={suggestSection}
              onChangeText={setSuggestSection}
            />
            <TextInput
              style={profileStyles.input}
              placeholder="Suggested entry title"
              placeholderTextColor={knotTheme.textMuted}
              value={suggestTitle}
              onChangeText={setSuggestTitle}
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
        </>
      ) : null}

      {activeTab === 'emergency' ? (
        <View style={profileStyles.card}>
          <Text style={profileStyles.sectionTitle}>Emergency Health QR (KNOT-049)</Text>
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
