import { version } from '../../package.json';
import { remote } from '../data/remote';

export const build = process.env.EXPO_PUBLIC_BUILD_ID || 'dev';
export const release = version;
export const supportAddress = 'kynex.app@gmail.com';
export function diagnostic(platform: string) {
  return ['web', 'ios', 'android'].includes(platform)
    ? `KYNEX ${release} / ${build} / ${platform}`
    : undefined;
}
export function supportMail(kind: 'feedback' | 'bug', message: string, details?: string) {
  const subject = kind === 'bug' ? 'Relatório de bug KYNEX' : 'Feedback KYNEX';
  const body = [message.trim().slice(0, 1000), details].filter(Boolean).join('\n\n');
  return `mailto:${supportAddress}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
export async function supportApi<T>(owner: string, op: string, payload = {}) {
  const { data, error } = await remote().rpc('support_api', { expected: owner, op, p: payload });
  if (error) throw error;
  return data as T;
}
