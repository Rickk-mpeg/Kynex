import type { SQLiteDatabase } from 'expo-sqlite';
import { dayKey } from './dates.ts';
export type Category =
  | 'Bloqueio'
  | 'Moldura'
  | 'Título'
  | 'Insígnia'
  | 'Tema'
  | 'Paleta'
  | 'Calendário'
  | 'Chama'
  | 'Decoração'
  | 'Efeito'
  | 'Coleção';
type Product = {
  id: string;
  name: string;
  category: Category;
  description: string;
  price?: number;
};
export type Economy = { perDay?: number; catalog: Product[] };
// The daily activity allocation is independent from lifetime bonuses. The UI cannot supply prices.
export const economy: Economy = {
  perDay: 10,
  catalog: [
    {
      id: 'blocker',
      price: 100,
      category: 'Bloqueio',
      name: 'Bloqueio de ofensiva',
      description:
        'Protege uma falta futura após o congelamento. Custa o equivalente a 10 dias com treino. Limite de três.',
    },
    {
      id: 'title',
      price: 50,
      category: 'Título',
      name: 'No meu ritmo',
      description: 'Título permanente para o seu perfil.',
    },
  ],
};
type Row = {
  id: string;
  at: number;
  kind: string;
  localDay: string;
  delta: number;
  item: string | null;
  reference: string | null;
};
export function wallet(db: SQLiteDatabase, owner: string, policy = economy) {
  const balance = () =>
    db.getFirstSync<{ n: number }>(
      'SELECT COALESCE(SUM(delta),0) n FROM wallet_entries WHERE owner=?',
      owner,
    )!.n;
  const inventory = (item: string) =>
    db.getFirstSync<{ n: number }>(
      "SELECT count(*) n FROM store_items WHERE owner=? AND item=? AND status='owned'",
      owner,
      item,
    )!.n;
  const record = (
    id: string,
    at: number,
    kind: string,
    delta: number,
    item: string | null,
    ref: string,
  ) =>
    db.runSync(
      'INSERT INTO wallet_entries VALUES(?,?,?,?,?,?,?,?)',
      owner,
      id,
      at,
      kind,
      delta,
      item,
      ref,
      dayKey(at),
    );
  // Called inside the transaction that inserted the first valid activity for a local day.
  function creditActivity(day: string, source: string, at: number) {
    const amount = policy.perDay;
    if (amount === undefined) return;
    if (!Number.isSafeInteger(amount) || amount <= 0) throw Error('Invalid daily credit');
    db.runSync(
      `INSERT INTO wallet_entries(owner,id,at,kind,delta,item,reference,localDay)
      SELECT owner,'earn:'||day,?,'Crédito',?,NULL,source,day FROM streak_days
      WHERE owner=? AND day=? AND source=? ON CONFLICT(owner,id) DO NOTHING`,
      at,
      amount,
      owner,
      day,
      source,
    );
  }
  return {
    balance,
    inventory,
    creditActivity,
    history: () =>
      db.getAllSync<Row>('SELECT * FROM wallet_entries WHERE owner=? ORDER BY rowid DESC', owner),
    buy(item: string, id: string, at = Date.now()) {
      db.withTransactionSync(() => {
        const price = policy.catalog.find((x) => x.id === item)?.price;
        if (!price || !Number.isSafeInteger(price) || price < 1 || !id) throw Error('Unavailable');

        if (balance() < price || inventory(item) >= (item === 'blocker' ? 3 : 1))
          throw Error('Unavailable');
        db.runSync("INSERT INTO store_items VALUES(?,?,?,'owned')", owner, id, item);
        record('buy:' + id, at, 'Compra', -price, item, id);
      });
    },
    reverse(id: string, at = Date.now()) {
      db.withTransactionSync(() => {
        const row = db.getFirstSync<Row>(
          'SELECT * FROM wallet_entries WHERE owner=? AND id=?',
          owner,
          'buy:' + id,
        );
        if (
          !row ||
          !db.runSync(
            "UPDATE store_items SET status='reversed' WHERE owner=? AND id=? AND status='owned'",
            owner,
            id,
          ).changes
        )
          throw Error('Cannot reverse');
        record('refund:' + id, at, 'Estorno', -row.delta, row.item, id);
      });
    },
    // Called within the same transaction as the daily continuity row.
    consume(day: string, at: number) {
      const id = 'use:' + day;
      if (db.getFirstSync('SELECT 1 FROM wallet_entries WHERE owner=? AND id=?', owner, id))
        return false;
      const products = db.getAllSync<{ id: string; localDay: string }>(
        `SELECT s.id,w.localDay FROM store_items s JOIN wallet_entries w ON w.owner=s.owner AND w.id='buy:'||s.id WHERE s.owner=? AND s.item='blocker' AND s.status='owned' ORDER BY w.at,s.rowid`,
        owner,
      );
      const product = products.find((x) => x.localDay <= day);
      if (!product) return false;
      db.runSync("UPDATE store_items SET status='used' WHERE owner=? AND id=?", owner, product.id);
      record(id, at, 'Uso', 0, 'blocker', product.id);
      return true;
    },
  };
}
