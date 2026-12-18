import { StatusBar } from 'expo-status-bar';
import { Redirect, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type TextInputInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fontSize, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';

const PLACEHOLDER_COLOR = '#5f7187';
const TICKET_ACCENT = '#70c1ff';
const TICKET_LINE = '#8fb3d9';

function GateTicketMark({ size }: { size: number }) {
  const ticketWidth = Math.round(size * 0.7);
  const ticketHeight = Math.round(size * 0.46);
  const corner = Math.round(size * 0.22);
  const barThickness = Math.max(3, Math.round(ticketHeight * 0.085));
  const checkWidth = ticketWidth * 0.42;
  const checkHeight = ticketHeight * 0.62;
  const checkTop = (ticketHeight - checkHeight) / 2;
  const checkLeft = ticketWidth * 0.08;
  const perforationLeft = ticketWidth * 0.66;
  const notch = Math.max(9, Math.round(ticketHeight * 0.24));
  const dashHeight = Math.max(4, (ticketHeight * 0.74 - 12) / 4);

  return (
    <View
      style={{ width: size, height: size }}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <View
        style={[
          styles.scanCorner,
          { width: corner, height: corner, borderTopLeftRadius: corner * 0.38 },
          styles.scanCornerTopLeft,
        ]}
      />
      <View
        style={[
          styles.scanCorner,
          { width: corner, height: corner, borderTopRightRadius: corner * 0.38 },
          styles.scanCornerTopRight,
        ]}
      />
      <View
        style={[
          styles.scanCorner,
          { width: corner, height: corner, borderBottomLeftRadius: corner * 0.38 },
          styles.scanCornerBottomLeft,
        ]}
      />
      <View
        style={[
          styles.scanCorner,
          { width: corner, height: corner, borderBottomRightRadius: corner * 0.38 },
          styles.scanCornerBottomRight,
        ]}
      />

      <View
        style={[
          styles.ticketMark,
          {
            width: ticketWidth,
            height: ticketHeight,
            left: (size - ticketWidth) / 2,
            top: (size - ticketHeight) / 2,
            borderRadius: Math.round(ticketWidth * 0.14),
          },
        ]}>
        <View
          style={{
            position: 'absolute',
            left: checkLeft,
            top: checkTop,
            width: checkWidth,
            height: checkHeight,
          }}>
          <View
            style={{
              position: 'absolute',
              left: checkWidth * 0.23 - checkWidth * 0.21,
              top: checkHeight * 0.65 - barThickness / 2,
              width: checkWidth * 0.42,
              height: barThickness,
              borderRadius: barThickness,
              backgroundColor: colors.brandNavy,
              transform: [{ rotate: '45deg' }],
            }}
          />
          <View
            style={{
              position: 'absolute',
              left: checkWidth * 0.65 - checkWidth * 0.395,
              top: checkHeight * 0.51 - barThickness / 2,
              width: checkWidth * 0.79,
              height: barThickness,
              borderRadius: barThickness,
              backgroundColor: colors.brandNavy,
              transform: [{ rotate: '-47deg' }],
            }}
          />
        </View>

        <View
          style={{
            position: 'absolute',
            left: perforationLeft,
            top: Math.round(ticketHeight * 0.13),
            bottom: Math.round(ticketHeight * 0.13),
            width: 2,
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
          {Array.from({ length: 4 }, (_, index) => (
            <View
              key={index}
              style={{
                width: 2,
                height: dashHeight,
                borderRadius: 1,
                backgroundColor: TICKET_LINE,
              }}
            />
          ))}
        </View>

        <View
          style={{
            position: 'absolute',
            left: perforationLeft - notch / 2,
            top: -notch / 2,
            width: notch,
            height: notch,
            borderRadius: notch / 2,
            backgroundColor: colors.brandNavy,
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: perforationLeft - notch / 2,
            bottom: -notch / 2,
            width: notch,
            height: notch,
            borderRadius: notch / 2,
            backgroundColor: colors.brandNavy,
          }}
        />

        <View
          style={{
            position: 'absolute',
            left: perforationLeft,
            right: 0,
            top: 0,
            bottom: 0,
            alignItems: 'center',
            justifyContent: 'center',
            gap: Math.max(4, Math.round(ticketHeight * 0.09)),
          }}>
          <View
            style={{
              width: ticketWidth * 0.17,
              height: barThickness,
              borderRadius: barThickness,
              backgroundColor: TICKET_LINE,
            }}
          />
          <View
            style={{
              width: ticketWidth * 0.12,
              height: barThickness,
              borderRadius: barThickness,
              backgroundColor: TICKET_LINE,
            }}
          />
        </View>
      </View>
    </View>
  );
}

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { status, isGateOfficer, signIn } = useAuth();
  const passwordRef = useRef<TextInputInstance>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [submitFocused, setSubmitFocused] = useState(false);
  const [submitHovered, setSubmitHovered] = useState(false);
  const [toggleFocused, setToggleFocused] = useState(false);
  const [toggleHovered, setToggleHovered] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (status === 'authenticated' && isGateOfficer) {
    return <Redirect href="/events" />;
  }

  const isWide = width >= 480;
  const titleSize = width < 380 ? 27 : 30;
  const artSize = Math.min(124, Math.max(96, Math.round(width * 0.28)));
  const sheetPaddingBottom = isWide ? 30 : Math.max(insets.bottom, 24);

  const handleSubmit = async () => {
    if (submitting) {
      return;
    }
    if (!email.trim() || !password) {
      setError('Email dan password wajib diisi.');
      return;
    }
    setSubmitting(true);
    setError('');
    const result = await signIn(email, password);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    router.replace('/events');
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View
            style={[
              styles.frame,
              {
                paddingTop: insets.top + (isWide ? 24 : 0),
                paddingBottom: isWide ? Math.max(insets.bottom, 24) : 0,
              },
            ]}>
            <View style={styles.hero}>
              <View style={styles.brandRow}>
                <Image
                  source={require('../../assets/images/icon.png')}
                  style={styles.brandIcon}
                  accessible={false}
                  accessibilityIgnoresInvertColors
                />
                <Text style={styles.brandName}>EventTixx Gate</Text>
              </View>

              <View style={styles.heroMain}>
                <View style={styles.heroCopy}>
                  <Text
                    style={[styles.title, { fontSize: titleSize, lineHeight: titleSize + 6 }]}
                    accessibilityRole="header">
                    Masuk sebagai Gate Officer
                  </Text>
                  <Text style={styles.subtitle}>
                    Aplikasi ini dipakai untuk memindai tiket di pintu masuk event.
                  </Text>
                </View>
                <GateTicketMark size={artSize} />
              </View>
            </View>

            <View
              style={[
                styles.sheet,
                isWide && styles.sheetWide,
                { paddingBottom: sheetPaddingBottom },
              ]}>
              <View style={styles.notchLeft} />
              <View style={styles.notchRight} />

              <View style={styles.form}>
                {error ? (
                  <View
                    style={styles.errorBox}
                    accessibilityRole="alert"
                    accessibilityLiveRegion="assertive">
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                ) : null}

                <View style={styles.field}>
                  <Text style={styles.label}>Email</Text>
                  <TextInput
                    value={email}
                    onChangeText={(value) => {
                      setEmail(value);
                      if (error) {
                        setError('');
                      }
                    }}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField(null)}
                    accessibilityLabel="Email"
                    placeholder="nama@email.com"
                    placeholderTextColor={PLACEHOLDER_COLOR}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="emailAddress"
                    editable={!submitting}
                    returnKeyType="next"
                    onSubmitEditing={() => passwordRef.current?.focus()}
                    selectionColor={colors.brandDeep}
                    style={[
                      styles.input,
                      focusedField === 'email' && styles.inputFocused,
                      submitting && styles.inputDisabled,
                    ]}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Password</Text>
                  <View style={styles.passwordWrap}>
                    <TextInput
                      ref={passwordRef}
                      value={password}
                      onChangeText={(value) => {
                        setPassword(value);
                        if (error) {
                          setError('');
                        }
                      }}
                      onFocus={() => setFocusedField('password')}
                      onBlur={() => setFocusedField(null)}
                      accessibilityLabel="Password"
                      placeholder="Masukkan password"
                      placeholderTextColor={PLACEHOLDER_COLOR}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="current-password"
                      textContentType="password"
                      editable={!submitting}
                      returnKeyType="done"
                      onSubmitEditing={() => void handleSubmit()}
                      selectionColor={colors.brandDeep}
                      style={[
                        styles.input,
                        styles.passwordInput,
                        focusedField === 'password' && styles.inputFocused,
                        submitting && styles.inputDisabled,
                      ]}
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        showPassword ? 'Sembunyikan password' : 'Tampilkan password'
                      }
                      disabled={submitting}
                      onPress={() => setShowPassword((current) => !current)}
                      onFocus={() => setToggleFocused(true)}
                      onBlur={() => setToggleFocused(false)}
                      onHoverIn={() => setToggleHovered(true)}
                      onHoverOut={() => setToggleHovered(false)}
                      hitSlop={4}
                      style={({ pressed }) => [
                        styles.passwordToggle,
                        toggleHovered && !submitting && styles.passwordToggleHovered,
                        pressed && styles.passwordTogglePressed,
                        toggleFocused && styles.controlFocused,
                        submitting && styles.controlDisabled,
                      ]}>
                      <Text style={styles.passwordToggleText}>
                        {showPassword ? 'Tutup' : 'Lihat'}
                      </Text>
                    </Pressable>
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Masuk"
                  accessibilityState={{ disabled: submitting, busy: submitting }}
                  disabled={submitting}
                  onPress={() => void handleSubmit()}
                  onFocus={() => setSubmitFocused(true)}
                  onBlur={() => setSubmitFocused(false)}
                  onHoverIn={() => setSubmitHovered(true)}
                  onHoverOut={() => setSubmitHovered(false)}
                  style={({ pressed }) => [
                    styles.submitButton,
                    submitHovered && !submitting && styles.submitButtonPressed,
                    pressed && styles.submitButtonPressed,
                    submitFocused && styles.submitButtonFocused,
                    submitting && styles.submitButtonDisabled,
                  ]}>
                  {submitting ? (
                    <View style={styles.submitLoading}>
                      <ActivityIndicator color={colors.surface} size="small" />
                      <Text style={styles.submitText}>Memeriksa akun...</Text>
                    </View>
                  ) : (
                    <Text style={styles.submitText}>Masuk</Text>
                  )}
                </Pressable>
              </View>

              <Text style={styles.footerText}>
                Akun Gate Officer dibuat oleh{' '}
                <Text style={styles.footerStrong}>admin EventTixx</Text>.
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.brandNavy,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: colors.brandNavy,
  },
  frame: {
    width: '100%',
    maxWidth: 468,
    flexGrow: 1,
    alignSelf: 'center',
  },
  hero: {
    gap: 28,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: 30,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  brandIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  brandName: {
    color: colors.surface,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  heroMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  heroCopy: {
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  title: {
    color: colors.surface,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    color: '#cbdaf0',
    fontSize: 14,
    lineHeight: 21,
  },
  scanCorner: {
    position: 'absolute',
    borderColor: TICKET_ACCENT,
  },
  scanCornerTopLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 2.5,
    borderLeftWidth: 2.5,
  },
  scanCornerTopRight: {
    top: 0,
    right: 0,
    borderTopWidth: 2.5,
    borderRightWidth: 2.5,
  },
  scanCornerBottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 2.5,
    borderLeftWidth: 2.5,
  },
  scanCornerBottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 2.5,
    borderRightWidth: 2.5,
  },
  ticketMark: {
    position: 'absolute',
    backgroundColor: '#f7fbff',
    transform: [{ rotate: '-5deg' }],
  },
  sheet: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: 30,
    backgroundColor: colors.surface,
  },
  sheetWide: {
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  notchLeft: {
    position: 'absolute',
    top: -14,
    left: -14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.brandNavy,
  },
  notchRight: {
    position: 'absolute',
    top: -14,
    right: -14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.brandNavy,
  },
  form: {
    gap: 18,
  },
  field: {
    gap: spacing.sm,
  },
  label: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  input: {
    minHeight: 54,
    paddingHorizontal: 14,
    paddingVertical: 0,
    borderWidth: 2,
    borderColor: '#dbe4ee',
    borderRadius: radius.md,
    backgroundColor: '#f7fafd',
    color: colors.textPrimary,
    fontSize: 15,
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  inputFocused: {
    borderColor: colors.brandDeep,
    backgroundColor: colors.surface,
  },
  inputDisabled: {
    opacity: 0.65,
    cursor: 'not-allowed',
  },
  passwordWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  passwordInput: {
    paddingRight: 78,
  },
  passwordToggle: {
    position: 'absolute',
    top: 4,
    right: 4,
    bottom: 4,
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: radius.sm,
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  passwordToggleHovered: {
    backgroundColor: colors.brandLight,
  },
  passwordTogglePressed: {
    backgroundColor: colors.brandBorder,
  },
  controlFocused: {
    borderColor: colors.brandDeep,
    backgroundColor: colors.brandLight,
  },
  controlDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed',
  },
  passwordToggleText: {
    color: colors.brandDeep,
    fontSize: fontSize.sm,
    fontWeight: '700',
  },
  errorBox: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#f2c4be',
    borderRadius: radius.md,
    backgroundColor: colors.dangerBg,
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 19,
  },
  submitButton: {
    minHeight: 54,
    marginTop: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: radius.md,
    backgroundColor: colors.brandNavy,
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  submitButtonPressed: {
    backgroundColor: colors.brandNavyHover,
  },
  submitButtonFocused: {
    borderColor: colors.brand,
  },
  submitButtonDisabled: {
    opacity: 0.72,
    cursor: 'not-allowed',
  },
  submitLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  submitText: {
    color: colors.surface,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  footerText: {
    marginTop: 'auto',
    paddingTop: 28,
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  footerStrong: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
});
