import Database from "better-sqlite3";

export class D1Client {
  constructor(private db: Database.Database) {}

  async execute<T = unknown>(
    query: string,
    params: unknown[] = []
  ): Promise<T[]> {
    return this.db.prepare(query).all(...params) as T[];
  }

  async executeOne<T = unknown>(
    query: string,
    params: unknown[] = []
  ): Promise<T | null> {
    return (this.db.prepare(query).get(...params) as T) ?? null;
  }

  async run(
    query: string,
    params: unknown[] = []
  ): Promise<{ meta: { changes: number } }> {
    const result = this.db.prepare(query).run(...params);
    return { meta: { changes: result.changes } };
  }

  async batch(
    statements: Array<{ sql: string; params: unknown[] }>
  ): Promise<unknown[]> {
    return this.db.transaction(() =>
      statements.map((s) => this.db.prepare(s.sql).run(...s.params))
    )();
  }

  prepare(query: string) {
    return this.db.prepare(query);
  }
}

export interface ToolLogEntry {
  id: string;
  request_id: string;
  tool_name: string;
  input_hash: string;
  input_json: string;
  output_json: string | null;
  error_json: string | null;
  latency_ms: number | null;
  provider_calls: number;
  created_at: string;
}

export interface RiskStateRow {
  id: number;
  kill_switch_active: number;
  kill_switch_reason: string | null;
  kill_switch_at: string | null;
  daily_loss_usd: number;
  daily_loss_reset_at: string | null;
  last_loss_at: string | null;
  cooldown_until: string | null;
  updated_at: string;
}

export interface OrderApprovalRow {
  id: string;
  preview_hash: string;
  order_params_json: string;
  policy_result_json: string;
  approval_token: string;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

export interface TradeRow {
  id: string;
  approval_id: string | null;
  alpaca_order_id: string;
  symbol: string;
  side: string;
  qty: number;
  order_type: string;
  limit_price: number | null;
  stop_price: number | null;
  status: string;
  filled_qty: number | null;
  filled_avg_price: number | null;
  created_at: string;
  updated_at: string;
}

export interface PolicyConfigRow {
  id: number;
  config_json: string;
  updated_at: string;
}

export interface TradeJournalRow {
  id: string;
  trade_id: string | null;
  symbol: string;
  side: string;
  entry_price: number | null;
  entry_at: string | null;
  exit_price: number | null;
  exit_at: string | null;
  qty: number;
  pnl_usd: number | null;
  pnl_pct: number | null;
  hold_duration_mins: number | null;
  signals_json: string | null;
  technicals_json: string | null;
  regime_tags: string | null;
  event_ids: string | null;
  outcome: string | null;
  notes: string | null;
  lessons_learned: string | null;
  created_at: string;
  updated_at: string;
}

export interface StructuredEventRow {
  id: string;
  raw_event_id: string | null;
  event_type: string;
  symbols: string;
  summary: string;
  confidence: number;
  validated: number;
  validation_errors: string | null;
  trade_proposal_id: string | null;
  trade_id: string | null;
  created_at: string;
}

export function createD1Client(db: Database.Database): D1Client {
  return new D1Client(db);
}
