import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

export interface OtpCodeInputProps {
  value: string;
  onChangeText: (code: string) => void;
  length?: number;
  hasError?: boolean;
  editable?: boolean;
}

/**
 * Six-box OTP input backed by a single hidden TextInput for reliable paste and OS autofill.
 */
export function OtpCodeInput({
  value,
  onChangeText,
  length = 6,
  hasError = false,
  editable = true,
}: OtpCodeInputProps) {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [isFocused, setIsFocused] = useState(false);

  const sanitized = value.replace(/\D/g, '').slice(0, length);
  const activeIndex = Math.min(sanitized.length, length - 1);

  const handleChange = (nextText: string) => {
    const digitsOnly = nextText.replace(/\D/g, '').slice(0, length);
    onChangeText(digitsOnly);
  };

  return (
    <Pressable style={styles.wrapper} onPress={() => inputRef.current?.focus()}>
      <View style={styles.boxRow}>
        {Array.from({ length }, (_, index) => {
          const digit = sanitized[index] ?? '';
          const isActive = isFocused && index === activeIndex;
          const isFilled = digit.length > 0;

          return (
            <View
              key={index}
              style={[
                styles.box,
                isFilled && styles.boxFilled,
                isActive && styles.boxActive,
                hasError && styles.boxError,
              ]}>
              <Text style={styles.digit}>{digit}</Text>
            </View>
          );
        })}
      </View>

      <TextInput
        ref={inputRef}
        value={sanitized}
        onChangeText={handleChange}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        maxLength={length}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        autoFocus
        editable={editable}
        caretHidden
        accessibilityLabel="Verification code"
        style={styles.hiddenInput}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    width: '100%',
    marginVertical: 4,
  },
  boxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  box: {
    flex: 1,
    height: 52,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    backgroundColor: '#F9FAFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxFilled: {
    borderColor: '#6B7280',
    backgroundColor: '#FFFFFF',
  },
  boxActive: {
    borderColor: '#111827',
    backgroundColor: '#FFFFFF',
  },
  boxError: {
    borderColor: '#DC2626',
  },
  digit: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  hiddenInput: {
    position: 'absolute',
    inset: 0,
    opacity: 0.01,
    color: 'transparent',
  },
});
