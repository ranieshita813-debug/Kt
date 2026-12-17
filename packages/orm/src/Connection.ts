/**
 * Database connection interface. Implement this for PostgreSQL, MySQL, SQLite, etc.
 */
export interface Connection {
  query(sql: string, bindings: any[]): Promise<any[]>;
  execute(sql: string, bindings: any[]): Promise<any>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
}

/**
 * In-memory / stub connection for development without a real DB.
 * Useful for testing and offline development.
 */
export class MemoryConnection implements Connection {
  private tables: Map<string, any[]> = new Map();

  async connect(): Promise<void> {
    // no-op
  }

  async disconnect(): Promise<void> {
    this.tables.clear();
  }

  async query(sql: string, bindings: any[]): Promise<any[]> {
    // Very naive in-memory SELECT support: only handles SELECT * FROM table WHERE col = ?
    const match = sql.match(/SELECT\s+(.+?)\s+FROM\s+(\w+)(?:\s+WHERE\s+(\w+)\s*=\s*\$(\d+))?/i);
    if (!match) return [];
    const table = match[2];
    const rows = this.tables.get(table) ?? [];
    if (!match[3]) return rows;
    const col = match[3];
    const idx = Number(match[4]) - 1;
    const val = bindings[idx];
    return rows.filter((r) => r[col] === val);
  }

  async execute(sql: string, bindings: any[]): Promise<any> {
    const insertMatch = sql.match(/INSERT\s+INTO\s+(\w+)\s*\((.+?)\)\s+VALUES\s*\((.+?)\)/i);
    if (insertMatch) {
      const table = insertMatch[1];
      const columns = insertMatch[2].split(',').map((c) => c.trim());
      const values = bindings;
      const row: Record<string, any> = {};
      for (let i = 0; i < columns.length; i++) row[columns[i]] = values[i];
      if (!this.tables.has(table)) this.tables.set(table, []);
      this.tables.get(table)!.push(row);
      return { insertId: row.id ?? Date.now(), affectedRows: 1 };
    }
    const updateMatch = sql.match(/UPDATE\s+(\w+)\s+SET\s+(.+?)\s+WHERE\s+(\w+)\s*=\s*\$\d+/i);
    if (updateMatch) {
      const table = updateMatch[1];
      const setClause = updateMatch[2];
      const columns = setClause.split(',').map((c) => c.trim().split(/\s*=\s*/)[0]);
      const rows = this.tables.get(table) ?? [];
      let affected = 0;
      for (const row of rows) {
        const idBinding = bindings[bindings.length - 1];
        if (row.id === idBinding || row['id'] === idBinding) {
          const updates: Record<string, any> = {};
          for (let i = 0; i < columns.length; i++) updates[columns[i]] = bindings[i];
          Object.assign(row, updates);
          affected++;
        }
      }
      return { affectedRows: affected };
    }
    return { affectedRows: 0 };
  }

  getTable(name: string): any[] {
    return this.tables.get(name) ?? [];
  }

  setTable(name: string, rows: any[]): void {
    this.tables.set(name, rows);
  }
}

/**
 * SQLite connection using sql.js (pure JS/WebAssembly).
 * Supports parameterized queries (prevents SQL injection).
 * Works in Node without native build tools.
 */
export class SQLiteConnection implements Connection {
  private db: any = null;

  constructor(private dbPath: string = ':memory:') {}

  async connect(): Promise<void> {
    const mod = await import('sql.js');
    const SQL = (mod.default ?? mod) as any;
    const dbApi = await SQL();
    const db = new dbApi.Database();
    this.db = db;
  }

  async disconnect(): Promise<void> {
    this.db?.close();
    this.db = null;
  }

  async query(sql: string, bindings: any[]): Promise<any[]> {
    if (!this.db) throw new Error('Database not connected');
    const stmt = this.db.prepare(sql);
    stmt.bind(bindings);
    const rows: any[] = [];
    while (stmt.step()) {
      const obj = stmt.getAsObject();
      rows.push(obj);
    }
    stmt.free();
    return rows;
  }

  async execute(sql: string, bindings: any[]): Promise<any> {
    if (!this.db) throw new Error('Database not connected');
    const stmt = this.db.prepare(sql);
    stmt.bind(bindings);
    stmt.step();
    const changes = this.db.exec('SELECT changes()')[0].values[0][0] as number;
    const lastInsert = this.db.exec('SELECT last_insert_rowid()')[0].values[0][0] as number;
    stmt.free();
    return { insertId: lastInsert, affectedRows: changes };
  }

  get raw(): any {
    return this.db;
  }
}
