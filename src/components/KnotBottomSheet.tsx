import { BottomSheet, RNHostView } from '@expo/ui';
import { type ReactNode } from 'react';
import {
  Dimensions,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { knotTheme } from '@/lib/theme';

export interface KnotBottomSheetProps {
  visible: boolean;
  title: string;
  onDismiss: () => void;
  children: ReactNode;
}

/**
 * Universal @expo/ui BottomSheet with bounded RNHostView wrapper on iOS/Android and web Modal fallback.
 */
export function KnotBottomSheet({ visible, title, onDismiss, children }: KnotBottomSheetProps) {
  if (Platform.OS === 'web') {
    return (
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onDismiss}>
        <View style={styles.webBackdrop}>
          <View style={styles.webCard}>
            <View style={styles.header}>
              <Text style={styles.title}>{title}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close sheet"
                style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}
                onPress={onDismiss}>
                <Text style={styles.closeText}>Done</Text>
              </Pressable>
            </View>
            {children}
          </View>
        </View>
      </Modal>
    );
  }

  const maxSheetHeight = Math.round(Dimensions.get('window').height * 0.78);

  return (
    <BottomSheet
      isPresented={visible}
      onDismiss={onDismiss}
      showDragIndicator
      containerColor={knotTheme.background}>
      <RNHostView matchContents={{ vertical: true }}>
        <View style={[styles.nativeContainer, { maxHeight: maxSheetHeight }]}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close sheet"
              style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}
              onPress={onDismiss}>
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
    backgroundColor: knotTheme.scrim,
  },
  webCard: {
    backgroundColor: knotTheme.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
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
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: knotTheme.border,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: knotTheme.plumDeep,
  },
  closeBtn: {
    minHeight: 40,
    minWidth: 56,
    paddingHorizontal: 10,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 14,
    fontWeight: '700',
    color: knotTheme.plum,
  },
});
