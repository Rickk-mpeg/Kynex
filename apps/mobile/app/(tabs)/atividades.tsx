import { Dumbbell } from 'lucide-react-native';
import { Empty, Screen, Title } from '../../src/ui/kit';

export default function Atividades() {
  return (
    <Screen tab>
      <Title>Atividades</Title>
      <Empty icon={Dumbbell} title="Nenhuma atividade" message="Seu histórico aparecerá aqui." />
    </Screen>
  );
}
