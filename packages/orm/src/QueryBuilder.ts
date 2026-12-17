/**
 * Fluent SQL query builder with parameterized bindings only.
 * User *values* are bound parameters; identifiers (columns/tables), operators
 * and order directions are validated/escaped — never interpolated raw.
 */

export type OrderDirection = 'asc' | 'desc';

export type SqlOperator =
  | '=' | '!=' | '<>' | '>' | '<' | '>=' | '<='
  | 'LIKE' | 'NOT LIKE' | 'IN' | 'NOT IN' | 'BETWEEN' | 'IS' | 'IS NOT';

const ALLOWED_OPERATORS: Set<string> = new Set([
  '=', '!=', '<>', '>', '<', '>=', '<=',
  'LIKE', 'NOT LIKE', 'IN', 'NOT IN', 'BETWEEN', 'IS', 'IS NOT',
]);

const IDENT_RE = /^[a-zA-Z_][a-zA-Z0-9_]*(\.[a-zA-Z_][a-zA-Z0-9_]*)?$/;

export interface QueryBuilderOptions {
  table: string;
  driver: 'pg' | 'mysql' | 'sqlite';
}

export class QueryBuilder {
  private table: string;
  private driver: 'pg' | 'mysql' | 'sqlite';
  private _select: string[] = ['*'];
  private _distinct = false;
  private _where: Array<{ column: string; operator: string; value: any; boolean?: 'and' | 'or' }> = [];
  private _order: Array<{ column: string; direction: OrderDirection }> = [];
  private _limit?: number;
  private _offset?: number;
  private _bindings: any[] = [];
  private _join: Array<{ table: string; first: string; operator: string; second: string }> = [];

  constructor({ table, driver = 'pg' }: QueryBuilderOptions) {
    this.table = table;
    this.driver = driver;
  }

  private ident(name: string): string {
    const safe = this.driver === 'pg' ? '"' : '`';
    return name.split('.').map((part) => safe + part + safe).join('.');
  }

  private param(): string {
    const index = this._bindings.length + 1;
    return this.driver === 'pg' ? `$${index}` : '?';
  }

  private bind(value: any): string {
    const p = this.param();
    this._bindings.push(value);
    return p;
  }

  private requireIdent(name: string, what: string): string {
    if (!IDENT_RE.test(name)) {
      throw new Error(`Invalid ${what}: ${JSON.stringify(name)}`);
    }
    return name;
  }

  private requireOperator(op: string): string {
    const normalized = op.trim().toUpperCase();
    if (!ALLOWED_OPERATORS.has(normalized)) {
      throw new Error(`Invalid operator: ${JSON.stringify(op)}`);
    }
    return normalized;
  }

  private requireDirection(dir: string): OrderDirection {
    const d = dir.toLowerCase();
    if (d !== 'asc' && d !== 'desc') throw new Error(`Invalid order direction: ${JSON.stringify(dir)}`);
    return d as OrderDirection;
  }

  select(columns: string | string[] = '*'): this {
    const cols = typeof columns === 'string'
      ? (columns === '*' ? ['*'] : columns.split(','))
      : columns;
    for (const c of cols) {
      const trimmed = c.trim();
      if (trimmed !== '*' && !IDENT_RE.test(trimmed)) {
        throw new Error(`Invalid select column: ${JSON.stringify(trimmed)}`);
      }
    }
    this._select = cols.map((c) => c.trim());
    return this;
  }

  distinct(): this {
    this._distinct = true;
    return this;
  }

  where(column: string, operator: string, value: any): this;
  where(column: string, value: any): this;
  where(clauses: Record<string, any>): this;
  where(columnOrClauses: string | Record<string, any>, operator?: any, value?: any): this {
    if (typeof columnOrClauses === 'object') {
      for (const [key, val] of Object.entries(columnOrClauses)) {
        this.requireIdent(key, 'where column');
        this._where.push({ column: key, operator: '=', value: val, boolean: 'and' });
      }
      return this;
    }
    const column = columnOrClauses as string;
    if (value === undefined && operator !== undefined) {
      value = operator;
      operator = '=';
    }
    this.requireIdent(column, 'where column');
    const op = operator === undefined ? '=' : this.requireOperator(String(operator));
    this._where.push({ column, operator: op, value, boolean: 'and' });
    return this;
  }

  orWhere(column: string, operatorOrValue: string | any, value?: any): this {
    let operator = '=';
    let val: any;
    if (value === undefined) {
      val = operatorOrValue;
    } else {
      operator = operatorOrValue as string;
      val = value;
    }
    this.requireIdent(column, 'orWhere column');
    const op = this.requireOperator(String(operator));
    this._where.push({ column, operator: op, value: val, boolean: 'or' });
    return this;
  }

  orderBy(column: string, direction: OrderDirection = 'asc'): this {
    this.requireIdent(column, 'orderBy column');
    this._order.push({ column, direction: this.requireDirection(direction) });
    return this;
  }

  limit(count: number): this {
    if (!Number.isInteger(count) || count < 0) throw new Error(`Invalid limit: ${count}`);
    this._limit = count;
    return this;
  }

  offset(count: number): this {
    if (!Number.isInteger(count) || count < 0) throw new Error(`Invalid offset: ${count}`);
    this._offset = count;
    return this;
  }

  join(table: string, first: string, operator: string, second: string): this {
    this.requireIdent(table, 'join table');
    this.requireIdent(first, 'join first column');
    this.requireIdent(second, 'join second column');
    const op = this.requireOperator(operator);
    this._join.push({ table, first, operator: op, second });
    return this;
  }

  toSql(): { sql: string; bindings: any[] } {
    let sql = `SELECT ${this._distinct ? 'DISTINCT ' : ''}${this._select.map((c) => c === '*' ? '*' : this.ident(c)).join(', ')} FROM ${this.ident(this.table)}`;

    for (const j of this._join) {
      sql += ` JOIN ${this.ident(j.table)} ON ${this.ident(j.first)} ${j.operator} ${this.ident(j.second)}`;
    }

    if (this._where.length > 0) {
      sql += ' WHERE ' + this._where.map((w, i) => {
        const prefix = i === 0 ? '' : (w.boolean ?? 'and') + ' ';
        const p = this.bindValueInline(w);
        return prefix + `${this.ident(w.column)} ${w.operator} ${p.placeholder}`;
      }).join(' ');
    }

    for (const o of this._order) {
      sql += ` ORDER BY ${this.ident(o.column)} ${o.direction.toUpperCase()}`;
    }
    if (this._limit !== undefined) sql += ` LIMIT ${this._limit}`;
    if (this._offset !== undefined) sql += ` OFFSET ${this._offset}`;

    return { sql, bindings: this._bindings };
  }

  private bindValueInline(w: { value: any }): { placeholder: string } {
    return { placeholder: this.bind(w.value) };
  }

  get bindings(): any[] {
    return this._bindings;
  }

  get sql(): string {
    return this.toSql().sql;
  }
}
