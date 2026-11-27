import { useAuth } from '@clerk/expo';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { KnotBottomSheet } from '@/components/KnotBottomSheet';
import { KnotIcon, type KnotIconName } from '@/components/KnotIcon';
import { KnotSkeletonCard } from '@/components/KnotSkeleton';
import { ProfileShell } from '@/features/auth/components/profile/ProfileShell';
import { profileStyles } from '@/features/auth/components/profile/profileStyles';
import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import { decodeBase64Bytes } from '@/lib/base64';
import { useSupabaseClient } from '@/lib/supabase';
import { knotTabularNumbers, knotTheme } from '@/lib/theme';

const VALID_FINANCE_ICONS = new Set<KnotIconName>([
  'cart',
  'utensils',
  'home',
  'bolt',
  'sparkles',
  'plane',
  'gift',
  'heart',
  'box',
  'target',
]);

function resolveFinanceIcon(rawIcon: string | null | undefined, fallback: KnotIconName): KnotIconName {
  if (rawIcon && VALID_FINANCE_ICONS.has(rawIcon as KnotIconName)) {
    return rawIcon as KnotIconName;
  }
  return fallback;
}

/**
 * Shared Finance dashboard, quick expense logger, category budgets, and savings goals (KNOT-026..029).
 */
export function FinanceScreen() {
  const { userId } = useAuth();
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();
  const { data: coupleState } = useCoupleConnection();
  const coupleId = coupleState?.couple?.id ?? null;
  const partnerId = coupleState?.partner?.id ?? null;
  const partnerName = coupleState?.partner?.display_name ?? 'Partner';
  const currency = coupleState?.couple?.currency_code ?? 'INR';

  const [isExpenseOpen, setIsExpenseOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [amountText, setAmountText] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [splitType, setSplitType] = useState<'equal' | 'one_person'>('equal');
  const [receiptBase64, setReceiptBase64] = useState<string | null>(null);
  const [receiptMime, setReceiptMime] = useState<string>('image/jpeg');
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const financeQuery = useQuery({
    queryKey: ['finance', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      if (!coupleId) return { categories: [], expenses: [], goals: [], settlements: [], receiptUrls: new Map<string, string>() };
      const [
        { data: categories, error: catErr },
        { data: expenses, error: expErr },
        { data: goals, error: goalErr },
        { data: settlements, error: setErr },
      ] = await Promise.all([
        supabase.from('finance_categories').select('*').eq('couple_id', coupleId),
        supabase
          .from('expenses')
          .select('*')
          .eq('couple_id', coupleId)
          .order('expense_date', { ascending: false })
          .limit(40),
        supabase.from('savings_goals').select('*').eq('couple_id', coupleId),
        supabase
          .from('settlements')
          .select('*')
          .eq('couple_id', coupleId)
          .order('created_at', { ascending: false }),
      ]);
      if (catErr) throw catErr;
      if (expErr) throw expErr;
      if (goalErr) throw goalErr;
      if (setErr) throw setErr;

      const receiptPaths = (expenses ?? [])
        .map((e) => e.receipt_path)
        .filter((p): p is string => Boolean(p));
      const receiptUrls = new Map<string, string>();
      if (receiptPaths.length > 0) {
        const { data: signed } = await supabase.storage
          .from('receipts')
          .createSignedUrls(receiptPaths, 3600);
        for (const item of signed ?? []) {
          if (item.path && item.signedUrl) receiptUrls.set(item.path, item.signedUrl);
        }
      }

      return {
        categories: categories ?? [],
        expenses: expenses ?? [],
        goals: goals ?? [],
        settlements: settlements ?? [],
        receiptUrls,
      };
    },
  });

  const pickReceipt = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      base64: true,
    });
    if (!res.canceled && res.assets?.[0]?.base64) {
      setReceiptBase64(res.assets[0].base64);
      setReceiptMime(res.assets[0].mimeType ?? 'image/jpeg');
    }
  };

  const addExpense = useMutation({
    mutationFn: async () => {
      if (!coupleId || !userId) throw new Error('Pair account first');
      const amount = Number(amountText);
      if (!title.trim() || !Number.isFinite(amount) || amount <= 0) {
        throw new Error('Enter a valid description and positive amount.');
      }

      let uploadedPath: string | null = null;
      if (receiptBase64) {
        const ext = (receiptMime.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
        uploadedPath = `${coupleId}/${userId}-${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from('receipts')
          .upload(uploadedPath, decodeBase64Bytes(receiptBase64), {
            contentType: receiptMime,
            upsert: false,
          });
        if (upErr) throw upErr;
      }

      const { error } = await supabase.from('expenses').insert({
        couple_id: coupleId,
        paid_by: userId,
        category_id: selectedCategoryId,
        title: title.trim(),
        amount,
        currency,
        split_type: splitType,
        receipt_path: uploadedPath,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setTitle('');
      setAmountText('');
      setReceiptBase64(null);
      setIsExpenseOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['finance', coupleId] });
    },
  });

  const settleBalance = useMutation({
    mutationFn: async (amountDue: number) => {
      if (!coupleId || !userId || !partnerId || amountDue <= 0) return;
      const { error } = await supabase.from('settlements').insert({
        couple_id: coupleId,
        paid_by: userId,
        received_by: partnerId,
        amount: amountDue,
        note: 'Settled in Knot Finance',
      });
      if (error) throw error;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['finance', coupleId] }),
  });

  const addGoal = useMutation({
    mutationFn: async () => {
      if (!coupleId) throw new Error('Pair account first');
      const target = Number(goalTarget);
      if (!goalTitle.trim() || !Number.isFinite(target) || target <= 0) {
        throw new Error('Enter a goal title and positive target.');
      }
      const { error } = await supabase.from('savings_goals').insert({
        couple_id: coupleId,
        title: goalTitle.trim(),
        target_amount: target,
        currency,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setGoalTitle('');
      setGoalTarget('');
      void queryClient.invalidateQueries({ queryKey: ['finance', coupleId] });
    },
  });

  const contributeGoal = useMutation({
    mutationFn: async ({ goalId, delta }: { goalId: string; delta: number }) => {
      const { error } = await supabase.rpc('contribute_savings_goal', {
        goal_id: goalId,
        delta_amount: delta,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['finance', coupleId] });
    },
  });

  const categories = financeQuery.data?.categories ?? [];
  const expenses = financeQuery.data?.expenses ?? [];
  const goals = financeQuery.data?.goals ?? [];
  const settlements = financeQuery.data?.settlements ?? [];
  const receiptUrls = financeQuery.data?.receiptUrls ?? new Map<string, string>();

  let totalSpent = 0;
  let myNetBalance = 0;
  for (const exp of expenses) {
    totalSpent += Number(exp.amount);
    if (exp.split_type === 'equal') {
      const half = Number(exp.amount) * 0.5;
      myNetBalance += exp.paid_by === userId ? half : -half;
    }
  }
  for (const st of settlements) {
    const amt = Number(st.amount);
    myNetBalance += st.paid_by === userId ? amt : -amt;
  }

  return (
    <ProfileShell title="Shared Finance">
      {!coupleId ? (
        <View style={profileStyles.card}>
          <Text style={profileStyles.mutedText}>Link with your partner first to track shared expenses.</Text>
        </View>
      ) : financeQuery.isLoading ? (
        <KnotSkeletonCard lines={3} />
      ) : (
        <>
          <View style={profileStyles.card}>
            <Text style={profileStyles.sectionTitle}>Monthly summary ({currency})</Text>
            <Text style={styles.totalAmount}>
              {currency} {totalSpent.toFixed(0)}
            </Text>
            <Text style={profileStyles.mutedText}>
              {myNetBalance > 0.5
                ? `${partnerName} owes you ${currency} ${myNetBalance.toFixed(0)}`
                : myNetBalance < -0.5
                  ? `You owe ${partnerName} ${currency} ${Math.abs(myNetBalance).toFixed(0)}`
                  : 'Settled up'}
            </Text>
            <View style={profileStyles.inlineActions}>
              <Pressable style={[profileStyles.primaryButton, { flex: 1 }]} onPress={() => setIsExpenseOpen(true)}>
                <Text style={profileStyles.primaryButtonText}>+ Quick log expense</Text>
              </Pressable>
              {myNetBalance < -0.5 ? (
                <Pressable
                  style={profileStyles.secondaryButton}
                  disabled={settleBalance.isPending}
                  onPress={() => void settleBalance.mutateAsync(Math.round(Math.abs(myNetBalance)))}>
                  <Text style={profileStyles.secondaryButtonText}>Settle up</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <View style={profileStyles.card}>
            <Text style={profileStyles.sectionTitle}>Recent expenses</Text>
            {expenses.length === 0 ? (
              <Text style={profileStyles.mutedText}>No expenses logged yet.</Text>
            ) : (
              expenses.slice(0, 10).map((exp) => {
                const receiptUrl = exp.receipt_path ? receiptUrls.get(exp.receipt_path) : null;
                return (
                  <View key={exp.id} style={profileStyles.itemCard}>
                    <View style={profileStyles.itemRow}>
                      <Text style={styles.itemTitle}>{exp.title}</Text>
                      <Text style={styles.amountBadge}>
                        {currency} {Number(exp.amount).toFixed(0)}
                      </Text>
                    </View>
                    <Text style={profileStyles.mutedText}>
                      {exp.expense_date} · Paid by {exp.paid_by === userId ? 'You' : partnerName} ·{' '}
                      {exp.split_type === 'equal' ? 'Split 50/50' : 'Personal'}
                    </Text>
                    {receiptUrl ? (
                      <Image
                        source={{ uri: receiptUrl }}
                        style={{ width: '100%', height: 110, borderRadius: 10, marginTop: 6 }}
                        contentFit="cover"
                      />
                    ) : null}
                  </View>
                );
              })
            )}
          </View>

          <View style={profileStyles.card}>
            <Text style={profileStyles.sectionTitle}>Shared savings goals</Text>
            {goals.map((goal) => {
              const pct = Math.min(
                100,
                Math.round((Number(goal.current_amount) / Math.max(1, Number(goal.target_amount))) * 100),
              );
              return (
                <View key={goal.id} style={profileStyles.itemCard}>
                  <View style={profileStyles.itemRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                      <KnotIcon
                        name={resolveFinanceIcon(goal.icon, 'target')}
                        size={16}
                        color={knotTheme.plum}
                      />
                      <Text style={styles.itemTitle}>{goal.title}</Text>
                    </View>
                    <Text style={profileStyles.mutedText}>{pct}%</Text>
                  </View>
                  <Text style={profileStyles.mutedText}>
                    {currency} {Number(goal.current_amount).toFixed(0)} / {Number(goal.target_amount).toFixed(0)}
                  </Text>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${pct}%` }]} />
                  </View>
                  <Pressable
                    style={profileStyles.chipButton}
                    onPress={() => void contributeGoal.mutateAsync({ goalId: goal.id, delta: 500 })}>
                    <Text style={profileStyles.chipButtonText}>+ Add {currency} 500</Text>
                  </Pressable>
                </View>
              );
            })}

            <TextInput
              style={profileStyles.input}
              placeholder="New goal (e.g., Goa trip)"
              placeholderTextColor={knotTheme.textMuted}
              value={goalTitle}
              onChangeText={setGoalTitle}
            />
            <TextInput
              style={profileStyles.input}
              keyboardType="numeric"
              placeholder={`Target amount (${currency})`}
              placeholderTextColor={knotTheme.textMuted}
              value={goalTarget}
              onChangeText={setGoalTarget}
            />
            <Pressable
              style={profileStyles.secondaryButton}
              disabled={addGoal.isPending}
              onPress={() =>
                void addGoal.mutateAsync().catch((err) => setFormError(formatSupabaseError(err, 'Failed')))
              }>
              <Text style={profileStyles.secondaryButtonText}>Create savings goal</Text>
            </Pressable>
            {formError ? <Text style={profileStyles.errorText}>{formError}</Text> : null}
          </View>
        </>
      )}

      <KnotBottomSheet
        visible={isExpenseOpen}
        title="Log expense"
        onDismiss={() => setIsExpenseOpen(false)}>
        <ScrollView contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled">
          <TextInput
            style={profileStyles.input}
            keyboardType="numeric"
            placeholder={`Amount (${currency})`}
            placeholderTextColor={knotTheme.textMuted}
            value={amountText}
            onChangeText={setAmountText}
          />
          <TextInput
            style={profileStyles.input}
            placeholder="What was this for?"
            placeholderTextColor={knotTheme.textMuted}
            value={title}
            onChangeText={setTitle}
          />
          <Text style={profileStyles.sectionLabel}>Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {categories.map((cat) => {
              const active = selectedCategoryId === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  style={[
                    profileStyles.chipButton,
                    { flexDirection: 'row', alignItems: 'center', gap: 6 },
                    active && styles.activeChip,
                  ]}
                  onPress={() => setSelectedCategoryId(cat.id)}>
                  <KnotIcon
                    name={resolveFinanceIcon(cat.icon, 'box')}
                    size={14}
                    color={active ? knotTheme.surface : knotTheme.plumDeep}
                  />
                  <Text style={[profileStyles.chipButtonText, active && styles.activeChipText]}>
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={profileStyles.inlineActions}>
            <Pressable
              style={[profileStyles.chipButton, splitType === 'equal' && styles.activeChip]}
              onPress={() => setSplitType('equal')}>
              <Text style={[profileStyles.chipButtonText, splitType === 'equal' && styles.activeChipText]}>
                Split 50/50
              </Text>
            </Pressable>
            <Pressable
              style={[profileStyles.chipButton, splitType === 'one_person' && styles.activeChip]}
              onPress={() => setSplitType('one_person')}>
              <Text style={[profileStyles.chipButtonText, splitType === 'one_person' && styles.activeChipText]}>
                No split
              </Text>
            </Pressable>
            <Pressable
              style={[profileStyles.chipButton, { flexDirection: 'row', alignItems: 'center', gap: 5 }]}
              onPress={() => void pickReceipt()}>
              <KnotIcon name="camera" size={13} color={knotTheme.plumDeep} />
              <Text style={profileStyles.chipButtonText}>
                {receiptBase64 ? 'Receipt ready' : 'Add receipt'}
              </Text>
            </Pressable>
          </View>

          {formError ? <Text style={profileStyles.errorText}>{formError}</Text> : null}

          <Pressable
            style={profileStyles.primaryButton}
            disabled={addExpense.isPending}
            onPress={() =>
              void addExpense.mutateAsync().catch((err) => setFormError(formatSupabaseError(err, 'Failed')))
            }>
            <Text style={profileStyles.primaryButtonText}>
              {addExpense.isPending ? 'Saving...' : 'Save expense'}
            </Text>
          </Pressable>
        </ScrollView>
      </KnotBottomSheet>
    </ProfileShell>
  );
}

const styles = StyleSheet.create({
  totalAmount: {
    ...knotTabularNumbers,
    fontSize: 28,
    fontWeight: '800',
    color: knotTheme.plumDeep,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: knotTheme.textPrimary,
  },
  amountBadge: {
    ...knotTabularNumbers,
    fontSize: 14,
    fontWeight: '700',
    color: knotTheme.coralInk,
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: knotTheme.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: knotTheme.coral,
  },
  chipRow: {
    gap: 8,
  },
  activeChip: {
    backgroundColor: knotTheme.plum,
    borderColor: knotTheme.plum,
  },
  activeChipText: {
    color: knotTheme.surface,
  },
});
