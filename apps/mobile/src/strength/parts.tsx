import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { Body, Card, row, useColors } from '../ui/kit';

export function Choice({
  label,
  onPress,
  selected = false,
  accessibleName,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  accessibleName?: string;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibleName}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: selected ? '#6938CD' : c.soft,
        paddingHorizontal: 14,
        maxWidth: '100%',
        minWidth: 48,
        minHeight: 48,
        borderRadius: 16,
        justifyContent: 'center',
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ fontWeight: '600', color: selected ? 'white' : c.accent, fontSize: 14 }}>
        {label}
      </Text>
    </Pressable>
  );
}
export function Choices({
  values,
  value,
  pick,
}: {
  values: readonly string[];
  value: string;
  pick: (v: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8 }}
    >
      {values.map((v) => (
        <Choice key={v} label={v} selected={v === value} onPress={() => pick(v)} />
      ))}
    </ScrollView>
  );
}
export function Actions({ children }: { children: ReactNode }) {
  return <View style={[row, { flexWrap: 'wrap', gap: 8 }]}>{children}</View>;
}
export function Expand({
  name,
  detail,
  children,
  initial = false,
  action,
}: {
  name: string;
  detail: string;
  children: ReactNode;
  initial?: boolean;
  action?: ReactNode;
}) {
  const [open, setOpen] = useState(initial);
  const c = useColors();
  const Icon = open ? ChevronUp : ChevronDown;
  return (
    <Card>
      <View style={row}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(!open)}
          style={[row, { minHeight: 48, flex: 1 }]}
        >
          <View style={{ flex: 1 }}>
            <Body strong>{name}</Body>
            <Body>{detail}</Body>
          </View>
          <Icon color={c.accent} />
        </Pressable>
        {action}
      </View>
      {open && children}
    </Card>
  );
}
