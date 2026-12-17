declare module 'sql.js' {
  export class Database {
    constructor(buffer?: Uint8Array | string);
    prepare(sql: string): Statement;
    run(sql: string, ...params: any[]): { lastInsertRowid: number; changes: number };
    close(): void;
    exec(sql: string): Array<{ columns: string[]; values: any[][] }>;
  }

  export class Statement {
    bind(params: any[]): void;
    step(): boolean;
    getAsObject(obj?: Record<string, any>): Record<string, any>;
    getColumnNames(): string[];
    free(): void;
  }

  export default Database;
}
