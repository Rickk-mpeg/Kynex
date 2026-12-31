import { tokens } from './tokens';
import { version } from '../../package.json';
import { layout } from './layout';
import { demo } from '../features/demo';
import { type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  type TextInputProps,
  View,
  useColorScheme,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Activity, Check, CloudOff, type LucideIcon } from 'lucide-react-native';
import { useSession, selectTheme, retrySync } from '../features/session';

import { light, dark } from './colors';

export function useColors() {
  const scheme = useColorScheme();
  const theme = useSession().account?.theme ?? 'system';
  return (theme === 'system' ? scheme : theme) === 'dark' ? dark : light;
}

export const row: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: tokens.gap };
export function Title({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <Text
      accessibilityRole="header"
      style={{ fontSize: tokens.title, fontWeight: '800', letterSpacing: -1, color: c.ink }}
    >
      {children}
    </Text>
  );
}

export function Body({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  const c = useColors();
  return (
    <Text
      style={{
        fontSize: tokens.text,
        lineHeight: tokens.line,
        color: strong ? c.ink : c.muted,
        fontWeight: strong ? '600' : '400',
      }}
    >
      {children}
    </Text>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const c = useColors();
  return (
    <View style={[{ padding: tokens.panel, borderRadius: tokens.radius, backgroundColor: c.paper, gap: tokens.gap }, style]}>
      {children}
    </View>
  );
}

export function Button({
  label,
  onPress,
  quiet = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  quiet?: boolean;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: tokens.button,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 12,
        borderRadius: 16,
        backgroundColor: quiet ? 'transparent' : tokens.brand,
        opacity: disabled ? 0.55 : pressed ? 0.75 : 1,
      })}
    >
      <Text style={{ color: quiet ? c.accent : 'white', fontWeight: '700', fontSize: tokens.text }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 8 }}>
      <Body strong>{label}</Body>
      <TextInput
        accessibilityLabel={label}
        autoCorrect={false}
        autoCapitalize="none"
        style={{
          backgroundColor: c.paper,
          borderRadius: 12,
          borderColor: c.line,
          borderWidth: 1,
          minHeight: tokens.field,
          fontSize: tokens.text,
          paddingHorizontal: 16,
          color: c.ink,
        }}
        placeholderTextColor={c.muted}
        selectionColor="#8B5CF666"
        cursorColor={c.accent}
        {...props}
      />
    </View>
  );
}

export function Wordmark() {
  const c = useColors();
  return (
    <View style={row} accessible accessibilityLabel="Kynex">
      <View style={{ padding: 8, borderRadius: 12, backgroundColor: tokens.brand }}>
        <Activity color="white" size={24} strokeWidth={2.6} />
      </View>
      <Text style={{ color: c.ink, fontSize: 20, letterSpacing: 2.5, fontWeight: '900' }}>
        KYNEX
      </Text>
    </View>
  );
}

export function Screen({
  children,
  tab = false,
  pinned,
}: {
  children: ReactNode;
  tab?: boolean;
  pinned?: ReactNode;
}) {
  const c = useColors();
  const { online, error, notice, account, busy, recovery } = useSession();
  const { width, fontScale } = useWindowDimensions();
  const pending = account?.pending && !recovery;
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: c.bg }}
      edges={tab ? ['top', 'left', 'right'] : undefined}
    >
      {pinned}
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          width: '100%',
          maxWidth: tokens.maxWidth,
          alignSelf: 'center',
          padding: 24,
          paddingHorizontal: layout(width, fontScale).inset,
          gap: 20,
        }}
      >
        <Text style={{ color: c.accent, fontWeight: '600' }}>
          {demo ? 'Perfil local · ' : ''}KYNEX {version} ·{' '}
          {process.env.EXPO_PUBLIC_BUILD_ID || 'dev'}
        </Text>
        {!online && (
          <View style={row}>
            <CloudOff size={20} color={c.accent} />
            <View style={{ flex: 1 }}>
              <Body>{account ? 'Você está offline.' : 'Conecte-se para o primeiro acesso.'}</Body>
            </View>
          </View>
        )}
        {!!(error || notice) && (
          <Text
            accessibilityLiveRegion="polite"
            style={{ color: error ? c.error : c.accent, fontSize: tokens.text }}
          >
            {error || notice}
          </Text>
        )}
        {pending && <Body>Perfil salvo neste aparelho. Envio pendente.</Body>}
        {!!(account && online && !recovery && (pending || error)) && (
          <Button quiet label="Sincronizar novamente" onPress={retrySync} disabled={busy} />
        )}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function ThemePicker() {
  const c = useColors();
  const current = useSession().account?.theme;
  return (
    <Card>
      <Body strong>Aparência</Body>
      {(
        [
          ['system', 'Usar tema do sistema'],
          ['light', 'Claro'],
          ['dark', 'Escuro'],
        ] as const
      ).map(([value, label]) => (
        <Pressable
          key={value}
          onPress={() => selectTheme(value)}
          accessibilityRole="radio"
          accessibilityState={{ checked: current === value }}
          style={[row, { minHeight: 48, justifyContent: 'space-between' }]}
        >
          <View style={{ flex: 1 }}>
            <Body>{label}</Body>
          </View>
          {current === value && <Check size={22} color={c.accent} />}
        </Pressable>
      ))}
    </Card>
  );
}

export function Empty({
  icon: Icon,
  title,
  message,
}: {
  icon: LucideIcon;
  title: string;
  message: string;
}) {
  const c = useColors();
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 40 }}>
      <View style={{ padding: 18, borderRadius: 28, backgroundColor: c.soft, marginBottom: 8 }}>
        <Icon color={c.accent} size={36} strokeWidth={1.7} />
      </View>
      <Body strong>{title}</Body>
      <Body>{message}</Body>
    </Card>
  );
}
