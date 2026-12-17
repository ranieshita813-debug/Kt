import { QueryBuilder } from './QueryBuilder.js';
import type { Connection } from './Connection.js';

/**
 * Active-record Model base class (Eloquent-inspired).
 * Subclasses define `table`, `fillable`, and `primaryKey`.
 */
export class Model {
  static table: string = '';
  static primaryKey: string = 'id';
  static fillable: string[] = [];
  static timestamps: boolean = true;
  static connection?: Connection;
  static driver: 'pg' | 'mysql' | 'sqlite' = 'pg';

  [key: string]: any;

  constructor(data: Record<string, any> = {}) {
    Object.assign(this, data);
  }

  static query(): QueryBuilder {
    return new QueryBuilder({ table: this.table, driver: this.driver });
  }

  /**
   * Set the database connection for this model class.
   */
  static setConnection(conn: Connection): void {
    this.connection = conn;
  }

  static async executeQuery(_sql: string, _bindings: any[], _all = false): Promise<any | any[]> {
    const conn = this.connection;
    if (!conn) throw new Error('No database connection configured for model');
    const isSelect = /^\s*SELECT/i.test(_sql);
    const rows = await conn.query(_sql, _bindings);
    if (_all) return rows;
    // Single-row select: return first row
    if (isSelect) return rows[0] ?? null;
    // Non-SELECT: use execute() to get insertId/affectedRows, then fetch inserted row
    const result = await conn.execute(_sql, _bindings);
    const insertMatch = _sql.match(/INSERT\s+INTO\s+(\w+)\s*/i);
    if (insertMatch && result.insertId !== undefined) {
      const table = insertMatch[1];
      const pk = this.primaryKey;
      const insertedRows = await conn.query(`SELECT * FROM ${table} WHERE ${pk} = ?`, [result.insertId]);
      return insertedRows[0] ?? null;
    }
    return result;
  }

  static async find(id: any): Promise<Model | null> {
    const { sql, bindings } = this.query().where(this.primaryKey, id).limit(1).toSql();
    const row = await this.executeQuery(sql, bindings);
    if (!row) return null;
    return new this(row);
  }

  static async first(): Promise<Model | null> {
    const { sql, bindings } = this.query().limit(1).toSql();
    const row = await this.executeQuery(sql, bindings);
    if (!row) return null;
    return new this(row);
  }

  static async all(): Promise<Model[]> {
    const { sql, bindings } = this.query().toSql();
    const rows = await this.executeQuery(sql, bindings, true);
    return rows.map((row: any) => new this(row));
  }

  static async where(column: string, value: any): Promise<Model[]> {
    const { sql, bindings } = this.query().where(column, value).toSql();
    const rows = await this.executeQuery(sql, bindings, true);
    return rows.map((row: any) => new this(row));
  }

  static async create(data: Record<string, any>): Promise<Model> {
    const instance = new this();
    const fillable = this.fillable;
    const toInsert: Record<string, any> = {};
    for (const key of Object.keys(data)) {
      if (fillable.length === 0 || fillable.includes(key)) {
        toInsert[key] = data[key];
      }
    }
    if (this.timestamps) {
      const now = new Date().toISOString();
      toInsert.created_at = toInsert.created_at ?? now;
      toInsert.updated_at = toInsert.updated_at ?? now;
    }
    return instance.insert(toInsert);
  }

  async insert(values: Record<string, any>): Promise<Model> {
    const columns = Object.keys(values);
    const placeholders = columns.map(() => '?').join(', ');
    const sql = `INSERT INTO ${(this.constructor as typeof Model).table} (${columns.join(', ')}) VALUES (${placeholders})`;
    const bindings = columns.map((c) => values[c]);
    const result = await (this.constructor as typeof Model).executeQuery(sql, bindings);
    // executeQuery returns the inserted row for INSERT (including auto-generated id)
    if (result && typeof result === 'object') {
      Object.assign(this, result);
    } else {
      Object.assign(this, values);
    }
    return this;
  }

  async save(): Promise<Model> {
    const pk = (this.constructor as typeof Model).primaryKey;
    const id = this[pk];
    if (id !== undefined && id !== null) {
      return this.update(this.toJSON());
    }
    return this.insert(this.toJSON());
  }

  async update(values: Record<string, any>): Promise<Model> {
    const pk = (this.constructor as typeof Model).primaryKey;
    const id = this[pk];
    const columns = Object.keys(values);
    const setClause = columns.map((c) => `${c} = ?`).join(', ');
    const sql = `UPDATE ${(this.constructor as typeof Model).table} SET ${setClause} WHERE ${pk} = ?`;
    const bindings = [...columns.map((c) => values[c]), id];
    await (this.constructor as typeof Model).executeQuery(sql, bindings);
    if (this.timestamps) values.updated_at = new Date().toISOString();
    Object.assign(this, values);
    return this;
  }

  async delete(): Promise<boolean> {
    const pk = (this.constructor as typeof Model).primaryKey;
    const id = this[pk];
    if (id === undefined) return false;
    const sql = `DELETE FROM ${(this.constructor as typeof Model).table} WHERE ${pk} = ?`;
    await (this.constructor as typeof Model).executeQuery(sql, [id]);
    return true;
  }

  toJSON(): Record<string, any> {
    const json: Record<string, any> = {};
    for (const [key, value] of Object.entries(this)) {
      if (key.startsWith('_')) continue;
      json[key] = value;
    }
    return json;
  }

}

export default Model;
