import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWindowDimensions } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';
import { CalendarDays, Dumbbell, House, UserRound, UsersRound } from 'lucide-react-native';
import { useColors } from '../../src/ui/kit';

const tabs = [
  ['index', 'Início', House],
  ['atividades', 'Atividades', Dumbbell],
  ['personal', 'Personal', UserRound],
  ['agenda', 'Agenda', CalendarDays],
  ['social', 'Social', UsersRound],
] as const;

export default function Navigation() {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  const { fontScale, width } = useWindowDimensions();
  const showLabels = width / 5 >= 60 * fontScale;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.paper, borderTopColor: c.line, height: 64 + bottom },
        tabBarShowLabel: showLabels,
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      {tabs.map(([name, title, Icon]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarAccessibilityLabel: title,
            tabBarIcon: ({ color, focused }) => (
              <Icon size={22} color={color} strokeWidth={focused ? 2.5 : 1.8} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
