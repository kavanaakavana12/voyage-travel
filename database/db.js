const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'travel.db');

let SQL;
let rawDb;
let inTransaction = false;

// Persist SQLite database to disk
function saveToDisk() {
  if (rawDb && !inTransaction) {
    try {
      const data = rawDb.export();
      const buffer = Buffer.from(data);
      fs.writeFileSync(dbPath, buffer);
    } catch (e) {
      console.error('Error saving database to disk:', e);
    }
  }
}

// Convert column values and names to objects
function formatRow(columns, values) {
  const row = {};
  for (let i = 0; i < columns.length; i++) {
    row[columns[i]] = values[i];
  }
  return row;
}

// Helper to convert parameters (handles @named parameters, :named, and positional array)
function normalizeParams(params) {
  if (params.length === 1 && typeof params[0] === 'object' && params[0] !== null && !Array.isArray(params[0])) {
    const obj = params[0];
    const namedParams = {};
    for (const key of Object.keys(obj)) {
      namedParams['@' + key] = obj[key];
      namedParams[':' + key] = obj[key];
      namedParams['$' + key] = obj[key];
    }
    return namedParams;
  }
  if (params.length === 1 && Array.isArray(params[0])) {
    return params[0];
  }
  return params;
}

// Statement wrapper mimicking better-sqlite3 API
class Statement {
  constructor(sql) {
    this.sql = sql;
  }

  get(...params) {
    const norm = normalizeParams(params);
    const stmt = rawDb.prepare(this.sql);
    try {
      if (Array.isArray(norm) ? norm.length > 0 : Object.keys(norm).length > 0) {
        stmt.bind(norm);
      }
      if (stmt.step()) {
        const columns = stmt.getColumnNames();
        const values = stmt.get();
        return formatRow(columns, values);
      }
      return undefined;
    } finally {
      stmt.free();
    }
  }

  all(...params) {
    const norm = normalizeParams(params);
    const results = [];
    const stmt = rawDb.prepare(this.sql);
    try {
      if (Array.isArray(norm) ? norm.length > 0 : Object.keys(norm).length > 0) {
        stmt.bind(norm);
      }
      const columns = stmt.getColumnNames();
      while (stmt.step()) {
        const values = stmt.get();
        results.push(formatRow(columns, values));
      }
      return results;
    } finally {
      stmt.free();
    }
  }

  run(...params) {
    const norm = normalizeParams(params);
    const stmt = rawDb.prepare(this.sql);
    try {
      if (Array.isArray(norm) ? norm.length > 0 : Object.keys(norm).length > 0) {
        stmt.bind(norm);
      }
      stmt.step();
      
      let lastInsertRowid = 0;
      try {
        const lastIdRes = rawDb.exec('SELECT last_insert_rowid() as id');
        if (lastIdRes && lastIdRes[0] && lastIdRes[0].values && lastIdRes[0].values[0]) {
          lastInsertRowid = lastIdRes[0].values[0][0];
        }
      } catch (e) {}

      let changes = 0;
      try {
        changes = rawDb.getRowsModified();
      } catch (e) {}

      saveToDisk();

      return {
        lastInsertRowid,
        changes
      };
    } finally {
      stmt.free();
    }
  }
}

const dbWrapper = {
  prepare(sql) {
    return new Statement(sql);
  },

  exec(sql) {
    const res = rawDb.exec(sql);
    saveToDisk();
    return res;
  },

  pragma(str) {
    try {
      return rawDb.exec(`PRAGMA ${str};`);
    } catch (e) {
      return null;
    }
  },

  transaction(fn) {
    return function (...args) {
      inTransaction = true;
      try {
        rawDb.run('BEGIN;');
        const result = fn(...args);
        rawDb.run('COMMIT;');
        inTransaction = false;
        saveToDisk();
        return result;
      } catch (err) {
        try {
          rawDb.run('ROLLBACK;');
        } catch (rollbackErr) {}
        inTransaction = false;
        throw err;
      }
    };
  },

  save: saveToDisk,

  reload() {
    if (rawDb && fs.existsSync(dbPath)) {
      try {
        const fileBuffer = fs.readFileSync(dbPath);
        rawDb = new SQL.Database(fileBuffer);
      } catch (e) {
        console.warn('Could not reload DB from disk:', e.message);
      }
    }
  },

  async init() {
    if (rawDb) return rawDb;
    SQL = await initSqlJs();
    
    if (fs.existsSync(dbPath)) {
      try {
        const fileBuffer = fs.readFileSync(dbPath);
        rawDb = new SQL.Database(fileBuffer);
      } catch (e) {
        console.warn('Could not read existing travel.db file, creating fresh DB:', e.message);
        rawDb = new SQL.Database();
      }
    } else {
      rawDb = new SQL.Database();
    }

    // Enable Foreign Keys
    try {
      rawDb.run('PRAGMA foreign_keys = ON;');
    } catch (e) {}

    // Ensure Schema tables
    rawDb.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT DEFAULT 'user',
        profile_image_url TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS service_listings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        name TEXT NOT NULL,
        place TEXT NOT NULL,
        description TEXT,
        price REAL NOT NULL,
        available_units INTEGER NOT NULL DEFAULT 10,
        image_url TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        place TEXT NOT NULL,
        start_date TEXT NOT NULL,
        end_date TEXT NOT NULL,
        total_price REAL NOT NULL,
        promo_code TEXT,
        status TEXT DEFAULT 'confirmed',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );

      CREATE TABLE IF NOT EXISTS booking_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        booking_id INTEGER NOT NULL,
        service_listing_id INTEGER NOT NULL,
        timing TEXT,
        quantity INTEGER DEFAULT 1,
        item_price REAL NOT NULL,
        FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
        FOREIGN KEY (service_listing_id) REFERENCES service_listings(id)
      );

      CREATE TABLE IF NOT EXISTS promo_codes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        discount_percent INTEGER NOT NULL,
        max_uses INTEGER NOT NULL,
        times_used INTEGER DEFAULT 0,
        expires_at TEXT
      );

      CREATE TABLE IF NOT EXISTS reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        service_listing_id INTEGER NOT NULL,
        comment TEXT NOT NULL,
        rating INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (service_listing_id) REFERENCES service_listings(id)
      );
    `);

    saveToDisk();
    return rawDb;
  }
};

module.exports = dbWrapper;
