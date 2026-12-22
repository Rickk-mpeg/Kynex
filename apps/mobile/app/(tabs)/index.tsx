import { Pressable, View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowUpRight, CalendarDays, Dumbbell, UserRound } from 'lucide-react-native';
import { Body, Card, Screen, Title, Wordmark, row, useColors } from '../../src/ui/kit';
import { useSession } from '../../src/features/session';

export default function Home() {
  const { account } = useSession();
  const router = useRouter();
  const c = useColors();
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  return (
    <Screen tab>
      <View style={[row, { justifyContent: 'space-between' }]}>
        <Wordmark />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Meu perfil"
          onPress={() => router.push('/perfil')}
          style={{ backgroundColor: c.soft, padding: 13, borderRadius: 24 }}
        >
          <UserRound color={c.accent} size={22} />
        </Pressable>
      </View>
      <View style={{ gap: 8, marginVertical: 20 }}>
        <Text style={{ color: c.accent, fontWeight: '600', fontSize: 15 }}>
          {now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
        </Text>
        <Title>
          {greeting}, {account?.profile?.display_name}!
        </Title>
      </View>
      {(
        [
          ['/atividades', Dumbbell, 'Atividades', 'Fichas, biblioteca e histórico.'],
          ['/agenda', CalendarDays, 'Agenda', 'Nenhum evento agendado.'],
        ] as const
      ).map(([path, Icon, title, message]) => (
        <Pressable key={path} onPress={() => router.push(path)} accessibilityRole="button">
          <Card>
            <View style={[row, { justifyContent: 'space-between' }]}>
              <View style={{ backgroundColor: c.soft, padding: 12, borderRadius: 16 }}>
                <Icon color={c.accent} size={24} />
              </View>
              <ArrowUpRight color={c.muted} size={22} />
            </View>
            <Text style={{ color: c.ink, fontSize: 21, fontWeight: '700' }}>{title}</Text>
            <Body>{message}</Body>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}
