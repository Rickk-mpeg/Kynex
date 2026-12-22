import { UserRound } from 'lucide-react-native';
import { Empty, Screen, Title } from '../../src/ui/kit';

export default function Personal() {
  return (
    <Screen tab>
      <Title>Personal</Title>
      <Empty icon={UserRound} title="Em breve" message="A área Personal ainda está indisponível." />
    </Screen>
  );
}
