import { UsersRound } from 'lucide-react-native';
import { Empty, Screen, Title } from '../../src/ui/kit';

export default function Social() {
  return (
    <Screen tab>
      <Title>Social</Title>
      <Empty icon={UsersRound} title="Em breve" message="A área Social ainda está indisponível." />
    </Screen>
  );
}
