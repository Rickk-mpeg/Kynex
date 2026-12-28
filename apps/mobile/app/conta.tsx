import { Legal } from '../src/features/Legal';
import { BodyPicker } from '../src/journey/BodyPicker';
import { demo } from '../src/features/demo';
import { useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { accessError, availability, validHandle, normalizeHandle } from '../src/data/access';
import { canUseGoogle, configured, remote } from '../src/data/remote';
import {
  authenticate,
  googleLogin,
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

function openLocalProfile() {
  localStorage.setItem('kynex.email', 'local');
  location.replace('/');
}

function GoogleButton({ disabled }: { disabled: boolean }) {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      if (disabled || !configured || document.hidden) return;
      const ok = await canUseGoogle();
      if (active) setAvailable(ok);
    };
    void refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [disabled]);
  return (
    <Button
      quiet
      label={available ? 'Entrar com Google' : 'Google indisponível'}
      disabled={disabled || !available}
      onPress={googleLogin}
    />
  );
}

function Onboarding() {
  const [name, setName] = useState(demo && Platform.OS !== 'web' ? 'Alex' : '');
  const { busy, online } = useSession();
  const [checking, check] = useState(false);
  const generation = useRef(0);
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
              generation.current++;
              setHandle(normalizeHandle(v));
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
            disabled={busy || checking || !online || !validHandle(handle)}
            onPress={async () => {
              const attempt = ++generation.current;
              check(true);
              try {
                const { data, error } = await remote().rpc('account_identity', {
                  op: 'available',
                  candidate: handle,
                });
                if (generation.current === attempt)
                  show(error ? accessError(error) : availability(data));
              } catch (error) {
                if (generation.current === attempt) show(accessError(error));
              } finally {
                check(false);
              }
            }}
          />
          {!!handle && !validHandle(handle) && (
            <Body>Usuário inválido. Confira as regras acima.</Body>
          )}
          {!!result && <Body>{result}</Body>}
        </>
      )}
      <ThemePicker />
      <BodyPicker />
      <Body>
        {demo
          ? 'Use um apelido. Seu perfil, fotos e treinos ficam neste dispositivo. Evite aparelhos compartilhados.'
          : 'Sua conta é a mesma para os treinos e o Social. Amigos verão seu usuário. O nome e o fuso ficam no perfil privado. Use um dispositivo privado para a cópia offline.'}
      </Body>
      <Button
        label={Platform.OS === 'web' ? 'Começar' : demo ? 'Iniciar demonstração' : 'Concluir'}
        disabled={busy || !name.trim() || (!demo && (!online || !validHandle(handle)))}
        onPress={() => finishProfile(name, handle)}
      />
      {!demo && Platform.OS === 'web' && (
        <Button
          quiet
          label="Continuar com o perfil local"
          disabled={busy}
          onPress={async () => {
            await logout();
            openLocalProfile();
          }}
        />
      )}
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
      <Legal />
      {Platform.OS === 'web' && !recovery && (
        <Button
          quiet
          disabled={busy}
          label="Abrir perfil local ou continuar offline"
          onPress={openLocalProfile}
        />
      )}
      {Platform.OS === 'web' && mode === 'login' && <GoogleButton disabled={!online || busy} />}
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
