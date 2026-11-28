// Email accounts: an email address and a password, no confirmation email. Each account gets its own
// player number (the same kind self-made student codes use), so friends, invites and bans work
// exactly as they do for codes.
//
// Where accounts are kept:
//   DATABASE_URL set   → a PostgreSQL database (e.g. a free Neon or Supabase database). Survives
//                        restarts, sleeps and redeploys – the right choice on Render's free tier.
//   otherwise          → data/auth.json, next to the admin settings. Fine locally or on a host
//                        with a lasting disk, but wiped whenever a Render free instance restarts.
export const normaliseEmail = (e) => String(e || '').trim().toLowerCase();
export const validEmail = (e) => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

// ---------------------------------------------------------------- file store (no database)
export class FileAccounts {
  constructor(auth) {
    this.auth = auth;
    if (!auth.state.accounts || typeof auth.state.accounts !== 'object') auth.state.accounts = {};
    this.kind = 'file';
  }
  async get(email) { return this.auth.state.accounts[email] || null; }
  async create(rec) {
    if (this.auth.state.accounts[rec.email]) return false;
    if (Object.values(this.auth.state.accounts).some((a) => a.player === rec.player)) return false;
    this.auth.state.accounts[rec.email] = rec;
    this.auth._save();
    return true;
  }
  async setHash(email, hash) { const a = this.auth.state.accounts[email]; if (a) { a.hash = hash; this.auth._save(); } }
  async numbers() { return Object.values(this.auth.state.accounts).map((a) => a.player); }
  async list() { return Object.values(this.auth.state.accounts).map(({ email, player, name, at }) => ({ email, player, name, at })); }
}

// ---------------------------------------------------------------- PostgreSQL store
export class PgAccounts {
  constructor(url) {
    this.url = url;
    this.kind = 'database';
    this.ready = this._init();
  }
  async _init() {
    const { default: pg } = await import('pg');
    // hosted databases need TLS; a local one (tests) does not
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(this.url);
    this.pool = new pg.Pool({ connectionString: this.url, max: 4, ssl: local ? false : { rejectUnauthorized: false } });
    await this.pool.query(`CREATE TABLE IF NOT EXISTS arrowfall_accounts (
      email text PRIMARY KEY, hash text NOT NULL, player integer UNIQUE NOT NULL, name text NOT NULL DEFAULT '', at timestamptz NOT NULL DEFAULT now())`);
  }
  async get(email) {
    await this.ready;
    const r = await this.pool.query('SELECT email, hash, player, name, at FROM arrowfall_accounts WHERE email = $1', [email]);
    return r.rows[0] || null;
  }
  async create(rec) {
    await this.ready;
    try {
      await this.pool.query('INSERT INTO arrowfall_accounts (email, hash, player, name) VALUES ($1, $2, $3, $4)', [rec.email, rec.hash, rec.player, rec.name]);
      return true;
    } catch (e) {
      if (e.code === '23505') return false; // email or number already taken
      throw e;
    }
  }
  async setHash(email, hash) { await this.ready; await this.pool.query('UPDATE arrowfall_accounts SET hash = $2 WHERE email = $1', [email, hash]); }
  async numbers() { await this.ready; return (await this.pool.query('SELECT player FROM arrowfall_accounts')).rows.map((r) => r.player); }
  async list() { await this.ready; return (await this.pool.query('SELECT email, player, name, at FROM arrowfall_accounts ORDER BY at DESC LIMIT 500')).rows; }
}

export function makeAccounts(auth) {
  const url = process.env.DATABASE_URL;
  if (url) {
    const store = new PgAccounts(url);
    store.ready.then(() => console.log('Email accounts: stored in the database.'))
      .catch((e) => console.error('Email accounts: could not reach DATABASE_URL –', e.message));
    return store;
  }
  console.log('Email accounts: stored in data/auth.json (set DATABASE_URL to keep them through restarts).');
  return new FileAccounts(auth);
}

