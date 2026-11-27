import { BottomSheet, RNHostView } from '@expo/ui';
import { type ReactNode } from 'react';
import { Modal, Platform, StyleSheet, Text, Pressable, View } from 'react-native';

import { knotTheme } from '@/lib/theme';

export interface KnotBottomSheetProps {
  visible: boolean;
  title: string;
  onDismiss: () => void;
  children: ReactNode;
}

/**
 * Universal @expo/ui BottomSheet with RNHostView wrapper on iOS/Android and web Modal fallback.
 */
export function KnotBottomSheet({ visible, title, onDismiss, children }: KnotBottomSheetProps) {
  if (Platform.OS === 'web') {
    return (
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onDismiss}>
        <View style={styles.webBackdrop}>
          <View style={styles.webCard}>
            <View style={styles.header}>
              <Text style={styles.title}>{title}</Text>
              <Pressable onPress={onDismiss}>
                <Text style={styles.closeText}>Done</Text>
              </Pressable>
            </View>
            {children}
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <BottomSheet
      isPresented={visible}
      onDismiss={onDismiss}
      showDragIndicator
      containerColor={knotTheme.background}>
      <RNHostView matchContents>
        <View style={styles.nativeContainer}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onDismiss}>
              <Text style={styles.closeText}>Close</Text>
            </Pressable>
          </View>
          {children}
        </View>
      </RNHostView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  webBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  webCard: {
    backgroundColor: knotTheme.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 12,
  },
  nativeContainer: {
    width: '100%',
    paddingBottom: 24,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: knotTheme.border,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: knotTheme.plumDeep,
  },
  closeText: {
    fontSize: 14,
    fontWeight: '600',
    color: knotTheme.plum,
  },
});
