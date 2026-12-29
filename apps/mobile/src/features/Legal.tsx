import { Linking, Platform } from 'react-native';
import { Button } from '../ui/kit';

export function Legal() {
  const open = (path: string) => {
    if (Platform.OS === 'web') window.open(path, '_blank', 'noopener,noreferrer');
    else void Linking.openURL('https://kynex.hcordeirobrito.workers.dev' + path);
  };
  return <>
    <Button quiet label="Sobre a KYNEX" onPress={() => open('/apresentacao/')} />
    <Button quiet label="Política de Privacidade" onPress={() => open('/privacidade/')} />
    <Button quiet label="Termos de Uso" onPress={() => open('/termos/')} />
    <Button quiet label="Suporte" onPress={() => open('/suporte/')} />
  </>;
}
