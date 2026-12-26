import { openDatabaseSync } from 'expo-sqlite';
export async function openLocal(name: string) {
  return openDatabaseSync(name);
}
