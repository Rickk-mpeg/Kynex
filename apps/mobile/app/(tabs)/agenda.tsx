import { CalendarDays } from 'lucide-react-native';
import { Empty, Screen, Title } from '../../src/ui/kit';

export default function Agenda() {
  return (
    <Screen tab>
      <Title>Agenda</Title>
      <Empty icon={CalendarDays} title="Agenda vazia" message="Seus eventos aparecerão aqui." />
    </Screen>
  );
}
