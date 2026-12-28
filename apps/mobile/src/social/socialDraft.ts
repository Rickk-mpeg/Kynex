import { useSyncExternalStore } from 'react';

// Somente na memória da aba. Não colocar texto, atividade ou mídia no cache da PWA.
type Draft = { text: string; photo: string; selection?: { id: string; type: string } };
const empty: Draft = { text: '', photo: '' };
const drafts = new Map<string, Draft>();
const nonces = new WeakMap<Draft, string>();
const listeners = new Set<() => void>();
let session = 0;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function changed() {
  listeners.forEach(listener => listener());
}

export function clearSocialDrafts() {
  session++;
  drafts.clear();
  changed();
}

export function useSocialDraft(owner: string, audience: string, mode: string, post?: number | string) {
  const key = JSON.stringify([owner, audience, mode, post]);
  const generation = session;
  const snapshot = () => drafts.get(key) ?? empty;
  const draft = useSyncExternalStore(subscribe, snapshot, () => empty);

  function edit(patch: Partial<Draft>) {
    if (session !== generation) return;
    const current = snapshot();
    const next = { ...current, ...patch };
    if (next.text === current.text && next.photo === current.photo &&
        next.selection?.id === current.selection?.id && next.selection?.type === current.selection?.type) return;
    drafts.delete(key);
    if (next.text || next.photo || next.selection) {
      drafts.set(key, next);
      if (drafts.size > 12) drafts.delete(drafts.keys().next().value!);
    }
    changed();
  }

  function prepare() {
    if (session !== generation || draft === empty || draft !== snapshot()) return;
    const nonce = nonces.get(draft) ?? crypto.randomUUID();
    nonces.set(draft, nonce);
    return {
      nonce,
      confirm() {
        // Uma resposta tardia nunca limpa o texto novo ou de outra conta.
        if (draft === snapshot()) { drafts.delete(key); changed(); }
      },
    };
  }
  return { ...draft, edit, prepare };
}
