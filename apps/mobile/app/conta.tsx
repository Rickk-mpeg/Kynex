import { BodyPicker } from '../src/journey/BodyPicker';
import { demo } from '../src/features/demo';
import { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { configured, remote } from '../src/data/remote';
import {
  authenticate,
  dismissMessage,
  finishProfile,
  logout,
  useSession,
  type Mode,
} from '../src/features/session';
import {
  Body,
  Button,
  Card,
  Field,
  Screen,
  ThemePicker,
  Title,
  Wordmark,
  useColors,
} from '../src/ui/kit';

function Onboarding() {
  const [name, setName] = useState(demo && Platform.OS !== 'web' ? 'Alex' : '');
  const { busy } = useSession();
  const [handle, setHandle] = useState(''),
    [result, show] = useState('');

  return (
    <Screen>
      <Wordmark />
      <Title>Como podemos chamar você?</Title>
      <Field
        label="Nome de exibição"
        autoCapitalize="words"
        value={name}
        onChangeText={setName}
        maxLength={60}
      />
      {!demo && (
        <>
          <Field
            label="Usuário único"
            value={handle}
            onChangeText={(v) => {
              setHandle(v.toLowerCase());
              show('');
            }}
            maxLength={24}
            autoCapitalize="none"
          />
          <Body>
            Comece com uma letra. Use de 3 a 24 letras sem acentos, números ou _. Evite seu nome
            completo.
          </Body>
          <Button
            quiet
            label="Verificar disponibilidade"
            onPress={async () => {
              try {
                const { data, error } = await remote().rpc('account_identity', {
                  op: 'available',
                  candidate: handle,
                });
                show(
                  error
                    ? 'Tente novamente.'
                    : data?.available
                      ? 'Disponível no momento.'
                      : 'Usuário inválido, reservado ou já em uso.',
                );
              } catch {
                show('Sem conexão. Tente novamente.');
              }
            }}
          />
          {!!result && <Body>{result}</Body>}
        </>
      )}
      <ThemePicker />
      <BodyPicker />
      <Body>
        {demo
          ? 'Use um apelido. Seu perfil, fotos e treinos ficam neste dispositivo. Evite aparelhos compartilhados.'
          : 'Seu nome e fuso horário ficam no seu perfil privado e neste aparelho. O acesso offline mantém uma cópia neste aparelho. Use um dispositivo privado.'}
      </Body>
      <Button
        label={Platform.OS === 'web' ? 'Começar' : demo ? 'Iniciar demonstração' : 'Concluir'}
        disabled={busy || !name.trim() || (!demo && !/^[a-z][a-z0-9_]{2,23}$/.test(handle))}
        onPress={() => finishProfile(name, handle)}
      />
      {!demo && <Button quiet label="Sair" onPress={logout} disabled={busy} />}
    </Screen>
  );
}

const titles = {
  login: 'Entrar',
  signup: 'Criar conta',
  forgot: 'Recuperar senha',
  reset: 'Nova senha',
};
export default function AccountScreen() {
  const { account, recovery, loadingProfile } = useSession();
  if (account && !recovery) {
    if (loadingProfile)
      return (
        <Screen>
          <Body>Carregando perfil…</Body>
        </Screen>
      );
    return <Onboarding />;
  }
  return <Credentials key={recovery ? 'reset' : 'login'} />;
}

function Credentials() {
  const c = useColors();
  const { recovery, busy, online, notice } = useSession();
  const [page, setPage] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const mode = recovery ? 'reset' : page;
  const validEmail = mode === 'reset' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const validPassword = mode === 'forgot' || password.length >= (mode === 'login' ? 1 : 8);
  function go(next: Mode) {
    dismissMessage();
    setPassword('');
    setPage(next);
  }
  async function submit() {
    await authenticate(mode, email.trim(), password);
    setPassword('');
    if (mode === 'reset') setPage('login');
  }
  return (
    <Screen>
      <View style={{ marginVertical: 24, gap: 12 }}>
        <Wordmark />
        <Text style={{ color: c.muted, fontSize: 16 }}>Your way to be healthy.</Text>
      </View>
      <Title>{titles[mode]}</Title>
      {Platform.OS === 'web' && !recovery && (
        <Button
          quiet
          disabled={busy}
          label="Abrir perfil local ou continuar offline"
          onPress={() => {
            localStorage.setItem('kynex.email', 'local');
            location.assign('/');
          }}
        />
      )}
      {!configured ? (
        <Card>
          <Body>
            Configure a URL e a chave pública do Supabase no ambiente do app para acessar sua conta.
          </Body>
        </Card>
      ) : (
        <>
          {mode !== 'reset' && (
            <Field
              label="E-mail"
              keyboardType="email-address"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
              maxLength={254}
              editable={!busy}
            />
          )}
          {mode !== 'forgot' && (
            <Field
              label={mode === 'login' ? 'Senha' : 'Senha com pelo menos 8 caracteres'}
              value={password}
              secureTextEntry
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              onChangeText={setPassword}
              editable={!busy}
            />
          )}
          {mode === 'signup' && (
            <Body>Usamos seu e-mail para confirmar o acesso e recuperar sua conta.</Body>
          )}
          <Button
            label={
              busy
                ? 'Aguarde…'
                : mode === 'forgot'
                  ? 'Enviar link'
                  : mode === 'reset'
                    ? 'Salvar senha'
                    : titles[mode]
            }
            disabled={!online || busy || !validEmail || !validPassword}
            onPress={submit}
          />
          {mode === 'login' ? (
            <View>
              <Button
                quiet
                disabled={busy}
                label="Esqueci minha senha"
                onPress={() => go('forgot')}
              />
              <Button quiet disabled={busy} label="Criar conta" onPress={() => go('signup')} />
            </View>
          ) : (
            <Button
              quiet
              disabled={busy}
              label={notice ? 'Entrar' : 'Voltar para entrar'}
              onPress={() => {
                go('login');
                if (recovery) logout();
              }}
            />
          )}
        </>
      )}
    </Screen>
  );
}
