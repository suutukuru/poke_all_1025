// DBアダプター層。Cloudflare D1 固有のAPIはこのファイルの D1Db だけが触る。
// SQL は SQLite 互換の素の SQL だけを使う（将来ほかの SQLite / libSQL などへ移せるように）。

export type SqlValue = string | number | null | ArrayBuffer;
export interface Statement {
  sql: string;
  params?: SqlValue[];
}

export interface Db {
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  first<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
  /** 複数の文をトランザクションとしてまとめて実行する */
  batch(statements: Statement[]): Promise<{ changes: number }[]>;
}

export class D1Db implements Db {
  constructor(private readonly d1: D1Database) {}

  private prepare(sql: string, params: SqlValue[] = []) {
    const stmt = this.d1.prepare(sql);
    return params.length ? stmt.bind(...params) : stmt;
  }

  async all<T>(sql: string, params?: SqlValue[]): Promise<T[]> {
    const res = await this.prepare(sql, params).all<T>();
    return res.results ?? [];
  }

  async first<T>(sql: string, params?: SqlValue[]): Promise<T | null> {
    return (await this.prepare(sql, params).first<T>()) ?? null;
  }

  async run(sql: string, params?: SqlValue[]) {
    const res = await this.prepare(sql, params).run();
    return { changes: res.meta?.changes ?? 0 };
  }

  async batch(statements: Statement[]) {
    const res = await this.d1.batch(statements.map((s) => this.prepare(s.sql, s.params)));
    return res.map((r) => ({ changes: r.meta?.changes ?? 0 }));
  }
}
