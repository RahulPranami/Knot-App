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
import { KnotButton, KnotEmptyState, KnotFeedbackBanner } from '@/components/KnotPrimitives';
import { KnotSkeletonCard } from '@/components/KnotSkeleton';
import { ProfileShell } from '@/features/auth/components/profile/ProfileShell';
import { profileStyles } from '@/features/auth/components/profile/profileStyles';
import {
  formatSupabaseError,
  useCoupleConnection,
} from '@/features/couple/api/useCoupleConnection';
import { decodeBase64Bytes } from '@/lib/base64';
import { useSupabaseClient } from '@/lib/supabase';
import { knotHitSlop, knotTabularNumbers, knotTheme } from '@/lib/theme';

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

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Shared Finance dashboard with month switcher, category budgets, paid-by + custom splits, and savings goals (KNOT-026..030).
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

  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [isExpenseOpen, setIsExpenseOpen] = useState(false);
  const [editingBudgetCat, setEditingBudgetCat] = useState<{
    id: string;
    name: string;
    budget: string;
  } | null>(null);
  const [title, setTitle] = useState('');
  const [amountText, setAmountText] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [paidByPartner, setPaidByPartner] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [splitType, setSplitType] = useState<'equal' | 'custom' | 'one_person'>('equal');
  const [customRatioText, setCustomRatioText] = useState('50');
  const [receiptBase64, setReceiptBase64] = useState<string | null>(null);
  const [receiptMime, setReceiptMime] = useState<string>('image/jpeg');
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalContribution, setGoalContribution] = useState('500');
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
        supabase.from('finance_categories').select('*').eq('couple_id', coupleId).order('name'),
        supabase
          .from('expenses')
          .select('*')
          .eq('couple_id', coupleId)
          .order('expense_date', { ascending: false })
          .limit(200),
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
      if (!/^\d{4}-\d{2}-\d{2}$/.test(expenseDate.trim())) {
        throw new Error('Use YYYY-MM-DD expense date.');
      }

      const ratio =
        splitType === 'equal'
          ? 0.5
          : splitType === 'custom'
            ? Math.min(1, Math.max(0, (Number(customRatioText) || 50) / 100))
            : 1;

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

      const payerId = paidByPartner && partnerId ? partnerId : userId;
      const { error } = await supabase.from('expenses').insert({
        couple_id: coupleId,
        paid_by: payerId,
        category_id: selectedCategoryId,
        title: title.trim(),
        amount,
        currency,
        expense_date: expenseDate.trim(),
        split_type: splitType,
        split_ratio: ratio,
        receipt_path: uploadedPath,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setTitle('');
      setAmountText('');
      setPaidByPartner(false);
      setReceiptBase64(null);
      setIsExpenseOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['finance', coupleId] });
    },
  });

  const saveCategoryBudget = useMutation({
    mutationFn: async () => {
      if (!editingBudgetCat) return;
      const budget = Number(editingBudgetCat.budget);
      const { error } = await supabase
        .from('finance_categories')
        .update({ budget_amount: Number.isFinite(budget) && budget > 0 ? budget : null })
        .eq('id', editingBudgetCat.id);
      if (error) throw error;
    },
    onSuccess: () => {
      setEditingBudgetCat(null);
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
  const allExpenses = financeQuery.data?.expenses ?? [];
  const monthExpenses = allExpenses.filter((e) => e.expense_date.startsWith(selectedMonth));
  const goals = financeQuery.data?.goals ?? [];
  const settlements = financeQuery.data?.settlements ?? [];
  const receiptUrls = financeQuery.data?.receiptUrls ?? new Map<string, string>();

  let monthTotalSpent = 0;
  const spentByCategory = new Map<string, number>();
  for (const exp of monthExpenses) {
    const amt = Number(exp.amount);
    monthTotalSpent += amt;
    if (exp.category_id) {
      spentByCategory.set(exp.category_id, (spentByCategory.get(exp.category_id) ?? 0) + amt);
    }
  }

  let myNetBalance = 0;
  for (const exp of allExpenses) {
    const amt = Number(exp.amount);
    if (exp.split_type === 'equal' || exp.split_type === 'custom') {
      const share = amt * (Number(exp.split_ratio) || 0.5);
      myNetBalance += exp.paid_by === userId ? amt - share : -share;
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
            <View style={profileStyles.itemRow}>
              <Text style={profileStyles.sectionTitle}>Month ({selectedMonth})</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  hitSlop={knotHitSlop}
                  accessibilityRole="button"
                  accessibilityLabel="Previous month"
                  style={({ pressed }) => [profileStyles.chipButton, pressed && { opacity: 0.75 }]}
                  onPress={() => setSelectedMonth((prev) => shiftMonth(prev, -1))}>
                  <KnotIcon name="chevron-left" size={16} color={knotTheme.plumDeep} />
                </Pressable>
                <Pressable
                  hitSlop={knotHitSlop}
                  accessibilityRole="button"
                  accessibilityLabel="Next month"
                  style={({ pressed }) => [profileStyles.chipButton, pressed && { opacity: 0.75 }]}
                  onPress={() => setSelectedMonth((prev) => shiftMonth(prev, 1))}>
                  <KnotIcon name="chevron-right" size={16} color={knotTheme.plumDeep} />
                </Pressable>
              </View>
            </View>
            <Text style={styles.totalAmount}>
              {currency} {monthTotalSpent.toFixed(0)}
            </Text>
            <View style={styles.balancePill}>
              <Text style={styles.balancePillText}>
                {myNetBalance > 0.5
                  ? `${partnerName} owes you ${currency} ${myNetBalance.toFixed(0)}`
                  : myNetBalance < -0.5
                    ? `You owe ${partnerName} ${currency} ${Math.abs(myNetBalance).toFixed(0)}`
                    : 'Settled up'}
              </Text>
            </View>
            <View style={profileStyles.inlineActions}>
              <KnotButton
                label="Quick log expense"
                icon="plus"
                variant="primary"
                style={{ flex: 1 }}
                onPress={() => setIsExpenseOpen(true)}
              />
              {myNetBalance < -0.5 ? (
                <KnotButton
                  label="Settle up"
                  variant="secondary"
                  loading={settleBalance.isPending}
                  onPress={() => void settleBalance.mutateAsync(Math.round(Math.abs(myNetBalance)))}
                />
              ) : null}
            </View>
          </View>

          <View style={profileStyles.card}>
            <Text style={profileStyles.sectionTitle}>Category budgets</Text>
            {categories.map((cat) => {
              const spent = spentByCategory.get(cat.id) ?? 0;
              const budget = cat.budget_amount ? Number(cat.budget_amount) : 0;
              const pct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
              return (
                <View key={cat.id} style={profileStyles.itemCard}>
                  <View style={profileStyles.itemRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                      <KnotIcon name={resolveFinanceIcon(cat.icon, 'box')} size={15} color={knotTheme.plum} />
                      <Text style={styles.itemTitle}>{cat.name}</Text>
                    </View>
                    <Pressable
                      hitSlop={knotHitSlop}
                      style={profileStyles.chipButton}
                      onPress={() =>
                        setEditingBudgetCat({
                          id: cat.id,
                          name: cat.name,
                          budget: budget > 0 ? String(budget) : '',
                        })
                      }>
                      <Text style={profileStyles.chipButtonText}>
                        {budget > 0 ? `${currency} ${spent.toFixed(0)}/${budget.toFixed(0)}` : 'Set budget'}
                      </Text>
                    </Pressable>
                  </View>
                  {budget > 0 ? (
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            width: `${pct}%`,
                            backgroundColor: spent > budget ? knotTheme.danger : knotTheme.coral,
                          },
                        ]}
                      />
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>

          <View style={profileStyles.card}>
            <Text style={profileStyles.sectionTitle}>Expenses in {selectedMonth}</Text>
            {monthExpenses.length === 0 ? (
              <KnotEmptyState
                icon="wallet"
                title="No expenses this month"
                description="Log a shared expense in under 10 seconds to track splits cleanly."
                actionLabel="Log expense"
                onAction={() => setIsExpenseOpen(true)}
              />
            ) : (
              monthExpenses.slice(0, 15).map((exp) => {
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
                      {exp.split_type === 'one_person'
                        ? 'Personal'
                        : `${Math.round((Number(exp.split_ratio) || 0.5) * 100)}% split`}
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
            <TextInput
              style={profileStyles.input}
              keyboardType="numeric"
              placeholder={`Contribution amount (${currency})`}
              placeholderTextColor={knotTheme.textMuted}
              value={goalContribution}
              onChangeText={setGoalContribution}
            />
            {goals.map((goal) => {
              const pct = Math.min(
                100,
                Math.round((Number(goal.current_amount) / Math.max(1, Number(goal.target_amount))) * 100),
              );
              const contribDelta = Math.max(1, Number(goalContribution) || 500);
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
                    onPress={() => void contributeGoal.mutateAsync({ goalId: goal.id, delta: contribDelta })}>
                    <Text style={profileStyles.chipButtonText}>
                      + Add {currency} {contribDelta}
                    </Text>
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
        visible={Boolean(editingBudgetCat)}
        title={`Budget · ${editingBudgetCat?.name ?? ''}`}
        onDismiss={() => setEditingBudgetCat(null)}>
        <View style={{ gap: 12 }}>
          <TextInput
            style={profileStyles.input}
            keyboardType="numeric"
            placeholder={`Monthly budget (${currency})`}
            placeholderTextColor={knotTheme.textMuted}
            value={editingBudgetCat?.budget ?? ''}
            onChangeText={(text) =>
              setEditingBudgetCat((prev) => (prev ? { ...prev, budget: text } : null))
            }
          />
          <Pressable style={profileStyles.primaryButton} onPress={() => void saveCategoryBudget.mutateAsync()}>
            <Text style={profileStyles.primaryButtonText}>Save monthly budget</Text>
          </Pressable>
        </View>
      </KnotBottomSheet>

      <KnotBottomSheet
        visible={isExpenseOpen}
        title="Log expense"
        onDismiss={() => setIsExpenseOpen(false)}>
        <ScrollView contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled">
          <Text style={profileStyles.sectionLabel}>Amount ({currency})</Text>
          <TextInput
            style={profileStyles.input}
            keyboardType="numeric"
            accessibilityLabel={`Amount in ${currency}`}
            placeholder="0"
            placeholderTextColor={knotTheme.textMuted}
            value={amountText}
            onChangeText={setAmountText}
          />
          <Text style={profileStyles.sectionLabel}>Description</Text>
          <TextInput
            style={profileStyles.input}
            accessibilityLabel="Expense description"
            placeholder="What was this for?"
            placeholderTextColor={knotTheme.textMuted}
            value={title}
            onChangeText={setTitle}
          />
          <Text style={profileStyles.sectionLabel}>Date (YYYY-MM-DD)</Text>
          <TextInput
            style={profileStyles.input}
            accessibilityLabel="Expense date"
            placeholder="YYYY-MM-DD"
            placeholderTextColor={knotTheme.textMuted}
            value={expenseDate}
            onChangeText={setExpenseDate}
          />

          <Text style={profileStyles.sectionLabel}>Who paid</Text>
          <View style={profileStyles.inlineActions}>
            <Pressable
              style={[profileStyles.chipButton, !paidByPartner && styles.activeChip]}
              onPress={() => setPaidByPartner(false)}>
              <Text style={[profileStyles.chipButtonText, !paidByPartner && styles.activeChipText]}>
                You
              </Text>
            </Pressable>
            {partnerId ? (
              <Pressable
                style={[profileStyles.chipButton, paidByPartner && styles.activeChip]}
                onPress={() => setPaidByPartner(true)}>
                <Text style={[profileStyles.chipButtonText, paidByPartner && styles.activeChipText]}>
                  {partnerName}
                </Text>
              </Pressable>
            ) : null}
          </View>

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
                50/50
              </Text>
            </Pressable>
            <Pressable
              style={[profileStyles.chipButton, splitType === 'custom' && styles.activeChip]}
              onPress={() => setSplitType('custom')}>
              <Text style={[profileStyles.chipButtonText, splitType === 'custom' && styles.activeChipText]}>
                Custom %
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

          {splitType === 'custom' ? (
            <TextInput
              style={profileStyles.input}
              keyboardType="numeric"
              placeholder="Other partner share % (e.g., 30)"
              placeholderTextColor={knotTheme.textMuted}
              value={customRatioText}
              onChangeText={setCustomRatioText}
            />
          ) : null}

          {formError ? <KnotFeedbackBanner tone="error" message={formError} /> : null}

          <KnotButton
            label={addExpense.isPending ? 'Saving...' : 'Save expense'}
            icon="check"
            variant="primary"
            loading={addExpense.isPending}
            onPress={() =>
              void addExpense.mutateAsync().catch((err) => setFormError(formatSupabaseError(err, 'Failed')))
            }
          />
        </ScrollView>
      </KnotBottomSheet>
    </ProfileShell>
  );
}

const styles = StyleSheet.create({
  totalAmount: {
    ...knotTabularNumbers,
    fontSize: 30,
    fontWeight: '800',
    color: knotTheme.plumDeep,
  },
  balancePill: {
    alignSelf: 'flex-start',
    backgroundColor: knotTheme.coralTint,
    borderWidth: 1,
    borderColor: knotTheme.coralSoftBorder,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  balancePillText: {
    fontSize: 13,
    fontWeight: '700',
    color: knotTheme.coralInk,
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
