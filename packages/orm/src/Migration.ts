/**
 * Base migration class.
 */
export abstract class Migration {
  abstract up(): Promise<void>;
  abstract down(): Promise<void>;
}

export interface SchemaBuilder {
  createTable(name: string, callback: (table: TableBlueprint) => void): Promise<void>;
  dropTable(name: string): Promise<void>;
}

export class TableBlueprint {
  columns: Record<string, { type: string; modifiers: string[] }> = {};

  increments(name: string, opts: { primary?: boolean } = {}): TableBlueprint {
    this.columns[name] = { type: 'integer', modifiers: ['auto_increment', ...(opts.primary ? ['primary'] : [])] };
    return this;
  }

  string(name: string, opts: { length?: number; nullable?: boolean; unique?: boolean } = {}): TableBlueprint {
    const mods: string[] = [];
    if (opts.nullable) mods.push('nullable');
    if (opts.unique) mods.push('unique');
    this.columns[name] = { type: `varchar(${opts.length ?? 255})`, modifiers: mods };
    return this;
  }

  text(name: string, opts: { nullable?: boolean } = {}): TableBlueprint {
    this.columns[name] = { type: 'text', modifiers: opts.nullable ? ['nullable'] : [] };
    return this;
  }

  integer(name: string, opts: { nullable?: boolean } = {}): TableBlueprint {
    this.columns[name] = { type: 'integer', modifiers: opts.nullable ? ['nullable'] : [] };
    return this;
  }

  boolean(name: string, opts: { nullable?: boolean } = {}): TableBlueprint {
    this.columns[name] = { type: 'boolean', modifiers: opts.nullable ? ['nullable'] : [] };
    return this;
  }

  timestamps(): TableBlueprint {
    this.columns.created_at = { type: 'timestamp', modifiers: [] };
    this.columns.updated_at = { type: 'timestamp', modifiers: [] };
    return this;
  }
}
