import { UsersRound } from 'lucide-react-native';
import { Empty, Screen, Title } from '../../src/ui/kit';

export default function Social() {
  return (
    <Screen tab>
      <Title>Social</Title>
      <Empty
        icon={UsersRound}
        title="Social na web"
        message="Abra a versão web para acessar amizades, mensagens e desafios. O acesso nativo está planejado."
      />
    </Screen>
  );
}
