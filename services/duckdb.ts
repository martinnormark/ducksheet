import * as duckdb from '@duckdb/duckdb-wasm';
import { CellData } from '../types';

// CDN URLs for DuckDB bundles
const JSDELIVR_BUNDLES = duckdb.getJsDelivrBundles();

class DuckDBService {
  private db: duckdb.AsyncDuckDB | null = null;
  private conn: duckdb.AsyncDuckDBConnection | null = null;
  private initPromise: Promise<void> | null = null;

  async init() {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      // Select the best bundle for the browser
      const bundle = await duckdb.selectBundle(JSDELIVR_BUNDLES);

      // FIX: Cross-Origin Worker Workaround
      // Create a Blob URL for the main worker to bypass CORS restrictions on new Worker()
      let mainWorkerUrl = bundle.mainWorker;
      if (mainWorkerUrl) {
          const blob = new Blob([`importScripts("${mainWorkerUrl}");`], { type: 'text/javascript' });
          mainWorkerUrl = URL.createObjectURL(blob);
      } else {
          throw new Error("No mainWorker found in DuckDB bundle");
      }

      const worker = new Worker(mainWorkerUrl);
      const logger = new duckdb.ConsoleLogger();
      
      this.db = new duckdb.AsyncDuckDB(logger, worker);

      // FIX: Cross-Origin Pthread Worker Workaround
      // If the bundle supports pthreads (e.g., eh/mvp), we must also blob-ify the pthread worker
      // because the main worker (running from blob) might try to spawn it.
      let pthreadWorkerUrl = bundle.pthreadWorker;
      if (pthreadWorkerUrl) {
          const blob = new Blob([`importScripts("${pthreadWorkerUrl}");`], { type: 'text/javascript' });
          pthreadWorkerUrl = URL.createObjectURL(blob);
      }

      await this.db.instantiate(bundle.mainModule, pthreadWorkerUrl || undefined);
      this.conn = await this.db.connect();

      // Initialize schema
      await this.conn.query(`
        CREATE TABLE IF NOT EXISTS cells (
          r INTEGER,
          c INTEGER,
          value VARCHAR,
          PRIMARY KEY (r, c)
        );
      `);
      
      console.log("DuckDB Initialized");
    })();

    return this.initPromise;
  }

  /**
   * Fetch a block of cells within the viewport
   */
  async getCells(rowStart: number, rowEnd: number, colStart: number, colEnd: number): Promise<CellData[]> {
    if (!this.conn) return [];

    const query = `
      SELECT r, c, value 
      FROM cells 
      WHERE r >= ${rowStart} AND r <= ${rowEnd}
        AND c >= ${colStart} AND c <= ${colEnd}
    `;

    try {
      const result = await this.conn.query(query);
      const cells: CellData[] = [];
      
      const numRows = result.numRows;
      if (numRows === 0) return [];

      // Convert Arrow result to array of objects
      const json = result.toArray().map((row) => row.toJSON());
      
      for (const row of json) {
        cells.push({
          row: row.r,
          col: row.c,
          value: row.value
        });
      }
      
      return cells;
    } catch (err) {
      console.error("Query failed", err);
      return [];
    }
  }

  /**
   * Update or Insert a cell value
   */
  async setCell(row: number, col: number, value: string) {
    if (!this.conn) return;

    const stmt = await this.conn.prepare(`
      INSERT OR REPLACE INTO cells (r, c, value) VALUES (?, ?, ?)
    `);
    
    try {
      await stmt.query(row, col, value);
    } finally {
      await stmt.close();
    }
  }

  /**
   * Delete a cell value
   */
  async deleteCell(row: number, col: number) {
    if (!this.conn) return;
    await this.conn.query(`DELETE FROM cells WHERE r = ${row} AND c = ${col}`);
  }

  /**
   * Calculate a formula (Basic SQL evaluation)
   */
  async evaluateFormula(expression: string): Promise<string> {
    if (!this.conn) return "DB Error";
    try {
      const result = await this.conn.query(`SELECT ${expression} as result`);
      const val = result.toArray()[0]?.toJSON().result;
      return String(val);
    } catch (e) {
      return "#ERROR";
    }
  }
  
  async debugSeedData() {
    if (!this.conn) return;
    await this.conn.query(`
        INSERT OR IGNORE INTO cells VALUES 
        (0, 0, 'Hello'), (0, 1, 'DuckDB'), (1, 0, 'Row 2'), (5, 5, 'Sparse'), (1000, 0, 'Row 1000!')
    `);
    console.log("Seed data inserted");
  }
}

export const duckDbService = new DuckDBService();