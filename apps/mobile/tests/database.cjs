const { DatabaseSync } = require('node:sqlite');

// Mesmas instruções SQL da aplicação em uma conexão SQLite real do Node.
function database(path = ':memory:') {
  const sqlite = new DatabaseSync(path);
  return {
    close: () => sqlite.close(),
    execSync: (sql) => sqlite.exec(sql),
    getFirstSync: (sql, ...args) => {
      const value = sqlite.prepare(sql).get(...args);
      return value ? { ...value } : null;
    },
    getAllSync: (sql, ...args) => sqlite.prepare(sql).all(...args),
    runSync: (sql, ...args) => sqlite.prepare(sql).run(...args),
    withTransactionSync(action) {
      sqlite.exec('BEGIN');
      try {
        action();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

module.exports = database;
