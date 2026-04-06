import { Router } from "express";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pg = require("pg") as typeof import("pg");
const mysql = require("mysql2/promise") as typeof import("mysql2/promise");

const router = Router();

interface ConnectionState {
  type: "postgresql" | "mysql";
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl: boolean;
  connectedAt: string;
  pgPool?: pg.Pool;
  mysqlConn?: mysql.Connection;
  schema?: SchemaInfo;
}

interface TableColumn {
  name: string;
  type: string;
  nullable: boolean;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  references: string | null;
}

interface TableSchema {
  name: string;
  columns: TableColumn[];
  rowCount: number;
  sampleData: Record<string, unknown>[];
}

interface SchemaInfo {
  tables: TableSchema[];
  relationships: Record<string, unknown>[];
  keyEntities: string[];
  measures: string[];
  dimensions: string[];
}

let connectionState: ConnectionState | null = null;

async function executeQuery(sql: string, params: unknown[] = []): Promise<Record<string, unknown>[]> {
  if (!connectionState) throw new Error("No database connected");

  if (connectionState.type === "postgresql" && connectionState.pgPool) {
    const result = await connectionState.pgPool.query(sql, params);
    return result.rows as Record<string, unknown>[];
  } else if (connectionState.type === "mysql" && connectionState.mysqlConn) {
    const [rows] = await connectionState.mysqlConn.execute(sql, params);
    return rows as Record<string, unknown>[];
  }
  throw new Error("No active connection");
}

async function extractSchema(): Promise<SchemaInfo> {
  if (!connectionState) throw new Error("No database connected");

  let tables: TableSchema[] = [];

  if (connectionState.type === "postgresql") {
    const tableRows = await executeQuery(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);

    for (const row of tableRows.slice(0, 20)) {
      const tableName = row.table_name as string;

      const columns = await executeQuery(`
        SELECT
          c.column_name as name,
          c.data_type as type,
          c.is_nullable = 'YES' as nullable,
          CASE WHEN pk.column_name IS NOT NULL THEN true ELSE false END as is_primary_key,
          CASE WHEN fk.column_name IS NOT NULL THEN true ELSE false END as is_foreign_key,
          fk.foreign_table_name as references
        FROM information_schema.columns c
        LEFT JOIN (
          SELECT ku.column_name
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage ku
            ON tc.constraint_name = ku.constraint_name AND tc.table_name = ku.table_name
          WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_name = $1
        ) pk ON c.column_name = pk.column_name
        LEFT JOIN (
          SELECT ku.column_name, ccu.table_name as foreign_table_name
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage ku
            ON tc.constraint_name = ku.constraint_name AND tc.table_name = ku.table_name
          JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_name = ccu.constraint_name
          WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_name = $1
        ) fk ON c.column_name = fk.column_name
        WHERE c.table_schema = 'public' AND c.table_name = $1
        ORDER BY c.ordinal_position
      `, [tableName]);

      const countResult = await executeQuery(`SELECT COUNT(*) as count FROM "${tableName}" LIMIT 1`);
      const rowCount = parseInt(String(countResult[0]?.count ?? 0));

      const sampleData = await executeQuery(`SELECT * FROM "${tableName}" LIMIT 3`);

      tables.push({
        name: tableName,
        columns: columns.map(c => ({
          name: String(c.name),
          type: String(c.type),
          nullable: Boolean(c.nullable),
          isPrimaryKey: Boolean(c.is_primary_key),
          isForeignKey: Boolean(c.is_foreign_key),
          references: c.references ? String(c.references) : null,
        })),
        rowCount,
        sampleData,
      });
    }
  } else if (connectionState.type === "mysql") {
    const tableRows = await executeQuery(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);

    for (const row of tableRows.slice(0, 20)) {
      const tableName = row.table_name as string;
      const columns = await executeQuery(`
        SELECT
          column_name as name,
          data_type as type,
          is_nullable = 'YES' as nullable,
          column_key = 'PRI' as is_primary_key,
          column_key = 'MUL' as is_foreign_key,
          NULL as references
        FROM information_schema.columns
        WHERE table_schema = DATABASE() AND table_name = ?
        ORDER BY ordinal_position
      `, [tableName]);

      const countResult = await executeQuery(`SELECT COUNT(*) as count FROM \`${tableName}\``);
      const rowCount = parseInt(String(countResult[0]?.count ?? 0));
      const sampleData = await executeQuery(`SELECT * FROM \`${tableName}\` LIMIT 3`);

      tables.push({
        name: tableName,
        columns: columns.map(c => ({
          name: String(c.name),
          type: String(c.type),
          nullable: Boolean(c.nullable),
          isPrimaryKey: Boolean(c.is_primary_key),
          isForeignKey: Boolean(c.is_foreign_key),
          references: null,
        })),
        rowCount,
        sampleData,
      });
    }
  }

  const measureKeywords = ["amount", "total", "count", "sum", "price", "cost", "revenue", "quantity", "value", "balance", "score"];
  const dimensionKeywords = ["name", "category", "type", "status", "region", "country", "city", "label", "group", "department"];
  const timeKeywords = ["date", "time", "created", "updated", "timestamp", "at", "on", "period", "month", "year"];

  const measures: string[] = [];
  const dimensions: string[] = [];

  for (const table of tables) {
    for (const col of table.columns) {
      const lname = col.name.toLowerCase();
      if (measureKeywords.some(k => lname.includes(k)) && ["integer","numeric","decimal","double","float","bigint","real","money"].some(t => col.type.includes(t))) {
        measures.push(`${table.name}.${col.name}`);
      }
      if (dimensionKeywords.some(k => lname.includes(k)) && ["character","varchar","text","enum"].some(t => col.type.includes(t))) {
        dimensions.push(`${table.name}.${col.name}`);
      }
    }
  }

  const relationships: Record<string, unknown>[] = [];
  for (const table of tables) {
    for (const col of table.columns) {
      if (col.isForeignKey && col.references) {
        relationships.push({ from: table.name, fromColumn: col.name, to: col.references });
      }
    }
  }

  const timeColumns: string[] = [];
  for (const table of tables) {
    for (const col of table.columns) {
      const lname = col.name.toLowerCase();
      if (timeKeywords.some(k => lname.includes(k))) {
        timeColumns.push(`${table.name}.${col.name}`);
      }
    }
  }

  return {
    tables,
    relationships,
    keyEntities: tables.map(t => t.name),
    measures: measures.slice(0, 10),
    dimensions: [...dimensions.slice(0, 8), ...timeColumns.slice(0, 3)],
  };
}

function inferChartType(columns: TableColumn[], data: Record<string, unknown>[]): "line" | "bar" | "pie" | "histogram" | "area" {
  const hasTime = columns.some(c => {
    const lname = c.name.toLowerCase();
    return ["date", "time", "created", "month", "year"].some(k => lname.includes(k));
  });
  if (hasTime) return "area";

  const hasCategory = columns.some(c => ["character", "varchar", "text"].some(t => c.type.includes(t)));
  const hasNumeric = columns.some(c => ["integer", "numeric", "decimal", "float", "bigint"].some(t => c.type.includes(t)));

  if (hasCategory && hasNumeric && data.length <= 8) return "pie";
  if (hasCategory && hasNumeric) return "bar";
  if (!hasCategory && hasNumeric) return "histogram";
  return "bar";
}

function generateInsight(title: string, data: Record<string, unknown>[], xKey: string, yKey: string): string {
  if (!data || data.length === 0) return "No data available for analysis.";

  const values = data.map(d => Number(d[yKey] ?? 0)).filter(v => !isNaN(v));
  if (values.length === 0) return `${title} shows no numeric values.`;

  const total = values.reduce((a, b) => a + b, 0);
  const avg = total / values.length;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const maxItem = data.find(d => Number(d[yKey]) === max);
  const minItem = data.find(d => Number(d[yKey]) === min);

  const spread = max > 0 ? ((max - min) / max * 100).toFixed(0) : "0";

  return `${title}: Average is ${avg.toFixed(1)}, ranging from ${min.toFixed(1)} (${String(minItem?.[xKey] ?? "N/A")}) to ${max.toFixed(1)} (${String(maxItem?.[xKey] ?? "N/A")}). Spread of ${spread}% across categories.`;
}

function buildSafeSQL(table: TableSchema, type: "kpi" | "trend" | "top" | "dist"): string {
  const tableName = `"${table.name}"`;
  const cols = table.columns;

  const numericCols = cols.filter(c => ["integer","numeric","decimal","double","float","bigint","real","money"].some(t => c.type.includes(t)) && !c.isPrimaryKey);
  const catCols = cols.filter(c => ["character","varchar","text"].some(t => c.type.includes(t)));
  const timeCols = cols.filter(c => {
    const lname = c.name.toLowerCase();
    return ["date","time","created","updated","timestamp"].some(k => lname.includes(k)) && ["date","timestamp","time"].some(t => c.type.includes(t));
  });
  const pkCol = cols.find(c => c.isPrimaryKey);

  if (type === "kpi") {
    if (numericCols.length > 0) {
      return `SELECT COUNT(*) as total_rows, AVG("${numericCols[0].name}") as avg_value, SUM("${numericCols[0].name}") as total_value, MAX("${numericCols[0].name}") as max_value FROM ${tableName} LIMIT 500`;
    }
    return `SELECT COUNT(*) as total_rows FROM ${tableName} LIMIT 500`;
  }

  if (type === "trend" && timeCols.length > 0 && numericCols.length > 0) {
    const dbType = connectionState?.type;
    if (dbType === "postgresql") {
      return `SELECT DATE_TRUNC('month', "${timeCols[0].name}") as period, COUNT(*) as count, SUM("${numericCols[0].name}") as total FROM ${tableName} WHERE "${timeCols[0].name}" > NOW() - INTERVAL '12 months' GROUP BY period ORDER BY period LIMIT 500`;
    } else {
      return `SELECT DATE_FORMAT("${timeCols[0].name}", '%Y-%m') as period, COUNT(*) as count, SUM("${numericCols[0].name}") as total FROM ${tableName} WHERE "${timeCols[0].name}" > DATE_SUB(NOW(), INTERVAL 12 MONTH) GROUP BY period ORDER BY period LIMIT 500`;
    }
  }

  if (type === "top" && catCols.length > 0 && numericCols.length > 0) {
    return `SELECT "${catCols[0].name}" as category, SUM("${numericCols[0].name}") as total, COUNT(*) as count FROM ${tableName} GROUP BY "${catCols[0].name}" ORDER BY total DESC LIMIT 10`;
  }

  if (type === "dist" && numericCols.length > 0) {
    return `SELECT "${numericCols[0].name}" as value FROM ${tableName} WHERE "${numericCols[0].name}" IS NOT NULL ORDER BY "${numericCols[0].name}" LIMIT 500`;
  }

  if (pkCol && catCols.length > 0) {
    return `SELECT "${pkCol.name}", "${catCols[0].name}" FROM ${tableName} LIMIT 500`;
  }

  return `SELECT * FROM ${tableName} LIMIT 500`;
}

router.post("/connect", async (req, res): Promise<void> => {
  const { type, host, port, database, username, password, ssl } = req.body as {
    type: "postgresql" | "mysql";
    host: string; port: number; database: string;
    username: string; password: string; ssl?: boolean;
  };

  try {
    if (connectionState?.pgPool) await connectionState.pgPool.end();
    if (connectionState?.mysqlConn) await connectionState.mysqlConn.end();
    connectionState = null;

    if (type === "postgresql") {
      const pool = new pg.Pool({
        host, port, database, user: username, password,
        ssl: ssl ? { rejectUnauthorized: false } : false,
        connectionTimeoutMillis: 10000,
      });
      await pool.query("SELECT 1");

      const schema = await (async () => {
        connectionState = { type, host, port, database, username, password, ssl: ssl ?? false, connectedAt: new Date().toISOString(), pgPool: pool };
        return extractSchema();
      })();

      connectionState!.schema = schema;

      res.json({ success: true, message: "Connected to PostgreSQL successfully", tablesFound: schema.tables.length });
    } else if (type === "mysql") {
      const conn = await mysql.createConnection({
        host, port, database, user: username, password,
        ssl: ssl ? { rejectUnauthorized: false } : undefined,
        connectTimeout: 10000,
      });
      await conn.execute("SELECT 1");

      connectionState = { type, host, port, database, username, password, ssl: ssl ?? false, connectedAt: new Date().toISOString(), mysqlConn: conn };
      const schema = await extractSchema();
      connectionState.schema = schema;

      res.json({ success: true, message: "Connected to MySQL successfully", tablesFound: schema.tables.length });
    } else {
      res.status(400).json({ error: "Unsupported database type. Use 'postgresql' or 'mysql'." });
    }
  } catch (err) {
    connectionState = null;
    const msg = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: `Connection failed: ${msg}` });
  }
});

router.get("/schema", async (req, res): Promise<void> => {
  if (!connectionState) {
    res.status(400).json({ error: "No database connected. Use POST /api/analytics/connect first." });
    return;
  }
  if (!connectionState.schema) {
    connectionState.schema = await extractSchema();
  }
  res.json(connectionState.schema);
});

router.get("/status", (req, res): void => {
  if (!connectionState) {
    res.json({ connected: false, dbType: null, host: null, database: null, tablesFound: null, connectedAt: null });
    return;
  }
  res.json({
    connected: true,
    dbType: connectionState.type,
    host: connectionState.host,
    database: connectionState.database,
    tablesFound: connectionState.schema?.tables.length ?? null,
    connectedAt: connectionState.connectedAt,
  });
});

router.get("/kpis", async (req, res): Promise<void> => {
  if (!connectionState?.schema) {
    res.status(400).json({ error: "No database connected." });
    return;
  }

  const kpis = [];
  const schema = connectionState.schema;

  for (const table of schema.tables.slice(0, 5)) {
    try {
      const sql = buildSafeSQL(table, "kpi");
      const rows = await executeQuery(sql);
      if (rows.length === 0) continue;

      const row = rows[0];
      const totalRows = Number(row.total_rows ?? 0);
      const totalValue = row.total_value !== undefined ? Number(row.total_value) : null;
      const avgValue = row.avg_value !== undefined ? Number(row.avg_value) : null;

      kpis.push({
        id: `kpi-count-${table.name}`,
        label: `Total ${table.name.replace(/_/g, " ")}`,
        value: totalRows.toLocaleString(),
        change: null, changeLabel: null, trend: "neutral",
        format: "number",
        description: `Total records in ${table.name}`,
      });

      if (totalValue !== null && !isNaN(totalValue)) {
        kpis.push({
          id: `kpi-total-${table.name}`,
          label: `Total Value (${table.name})`,
          value: totalValue.toLocaleString(undefined, { maximumFractionDigits: 0 }),
          change: null, changeLabel: null, trend: "neutral",
          format: "number",
          description: `Sum of numeric column in ${table.name}`,
        });
      }

      if (avgValue !== null && !isNaN(avgValue)) {
        kpis.push({
          id: `kpi-avg-${table.name}`,
          label: `Average (${table.name})`,
          value: avgValue.toLocaleString(undefined, { maximumFractionDigits: 2 }),
          change: null, changeLabel: null, trend: "neutral",
          format: "number",
          description: `Average of numeric column in ${table.name}`,
        });
      }
    } catch {
    }
  }

  if (kpis.length === 0) {
    kpis.push({
      id: "kpi-tables",
      label: "Tables Found",
      value: String(schema.tables.length),
      change: null, changeLabel: null, trend: "neutral",
      format: "number",
      description: "Number of tables in the database",
    });
  }

  res.json(kpis.slice(0, 8));
});

router.get("/charts", async (req, res): Promise<void> => {
  if (!connectionState?.schema) {
    res.status(400).json({ error: "No database connected." });
    return;
  }

  const charts = [];
  const schema = connectionState.schema;

  for (const table of schema.tables.slice(0, 6)) {
    const cols = table.columns;
    const numericCols = cols.filter(c => ["integer","numeric","decimal","double","float","bigint","real","money"].some(t => c.type.includes(t)) && !c.isPrimaryKey);
    const catCols = cols.filter(c => ["character","varchar","text"].some(t => c.type.includes(t)));
    const timeCols = cols.filter(c => {
      const lname = c.name.toLowerCase();
      return ["date","time","created","updated","timestamp"].some(k => lname.includes(k));
    });

    if (timeCols.length > 0 && numericCols.length > 0) {
      try {
        const sql = buildSafeSQL(table, "trend");
        const data = await executeQuery(sql);
        if (data.length > 0) {
          const xKey = "period";
          const yKey = "total";
          charts.push({
            id: `chart-trend-${table.name}`,
            title: `${table.name.replace(/_/g, " ")} Over Time`,
            description: `Monthly trend of ${numericCols[0].name} in ${table.name}`,
            type: "area",
            data,
            xKey, yKey,
            colorKey: null,
            query: sql,
            tableName: table.name,
            insight: generateInsight(`${table.name} trend`, data, xKey, yKey),
          });
        }
      } catch { }
    }

    if (catCols.length > 0 && numericCols.length > 0) {
      try {
        const sql = buildSafeSQL(table, "top");
        const data = await executeQuery(sql);
        if (data.length > 0) {
          const xKey = "category";
          const yKey = "total";
          const chartType = data.length <= 6 ? "pie" : "bar";
          charts.push({
            id: `chart-top-${table.name}`,
            title: `Top ${table.name.replace(/_/g, " ")} by Value`,
            description: `Distribution of ${numericCols[0].name} across ${catCols[0].name}`,
            type: chartType,
            data,
            xKey, yKey,
            colorKey: null,
            query: sql,
            tableName: table.name,
            insight: generateInsight(`Top ${table.name}`, data, xKey, yKey),
          });
        }
      } catch { }
    }
  }

  if (charts.length === 0 && schema.tables.length > 0) {
    const table = schema.tables[0];
    try {
      const sql = `SELECT * FROM "${table.name}" LIMIT 50`;
      const data = await executeQuery(sql);
      if (data.length > 0) {
        const cols = Object.keys(data[0]);
        charts.push({
          id: `chart-sample-${table.name}`,
          title: `${table.name.replace(/_/g, " ")} Sample`,
          description: `Sample data from ${table.name}`,
          type: "bar",
          data: data.slice(0, 20),
          xKey: cols[0],
          yKey: cols[1] ?? cols[0],
          colorKey: null,
          query: sql,
          tableName: table.name,
          insight: `Showing ${data.length} sample records from ${table.name}.`,
        });
      }
    } catch { }
  }

  res.json(charts.slice(0, 6));
});

router.get("/insights", async (req, res): Promise<void> => {
  if (!connectionState?.schema) {
    res.status(400).json({ error: "No database connected." });
    return;
  }

  const insights = [];
  const schema = connectionState.schema;

  insights.push({
    id: "insight-schema",
    title: `Database has ${schema.tables.length} tables`,
    body: `The schema contains: ${schema.keyEntities.slice(0, 8).join(", ")}${schema.tables.length > 8 ? ` and ${schema.tables.length - 8} more` : ""}. ${schema.relationships.length} foreign key relationships were detected.`,
    severity: "info",
    relatedTable: null,
    metric: null,
  });

  for (const table of schema.tables.slice(0, 4)) {
    const numericCols = table.columns.filter(c => ["integer","numeric","decimal","double","float","bigint","real","money"].some(t => c.type.includes(t)) && !c.isPrimaryKey);

    if (numericCols.length > 0) {
      try {
        const sql = `SELECT MIN("${numericCols[0].name}") as min_val, MAX("${numericCols[0].name}") as max_val, AVG("${numericCols[0].name}") as avg_val, STDDEV("${numericCols[0].name}") as std_val FROM "${table.name}" WHERE "${numericCols[0].name}" IS NOT NULL LIMIT 500`;
        const rows = await executeQuery(sql);
        if (rows.length > 0) {
          const r = rows[0];
          const min = Number(r.min_val), max = Number(r.max_val), avg = Number(r.avg_val), std = Number(r.std_val ?? 0);
          const cv = avg > 0 ? (std / avg) : 0;

          let severity: "info" | "warning" | "positive" | "negative" = "info";
          let body = `${table.name}.${numericCols[0].name}: ranges from ${min.toLocaleString(undefined, {maximumFractionDigits:2})} to ${max.toLocaleString(undefined, {maximumFractionDigits:2})}, average ${avg.toLocaleString(undefined, {maximumFractionDigits:2})}.`;

          if (cv > 1) {
            severity = "warning";
            body += ` High variability detected (CV=${(cv*100).toFixed(0)}%) — outliers may be present.`;
          } else if (cv < 0.1) {
            severity = "positive";
            body += ` Values are tightly clustered with low variability (CV=${(cv*100).toFixed(0)}%).`;
          }

          insights.push({
            id: `insight-stats-${table.name}`,
            title: `${table.name} — ${numericCols[0].name} statistics`,
            body,
            severity,
            relatedTable: table.name,
            metric: numericCols[0].name,
          });
        }
      } catch { }
    }

    if (table.rowCount > 10000) {
      insights.push({
        id: `insight-large-${table.name}`,
        title: `Large table: ${table.name}`,
        body: `${table.name} contains ${table.rowCount.toLocaleString()} rows. Queries are optimized with LIMIT 500 for performance. Consider adding indexes on frequently filtered columns.`,
        severity: "info",
        relatedTable: table.name,
        metric: "rowCount",
      });
    }
  }

  if (schema.relationships.length === 0 && schema.tables.length > 1) {
    insights.push({
      id: "insight-no-fk",
      title: "No foreign key relationships detected",
      body: "Tables appear to be independent — no foreign key constraints were found. If tables are logically related, consider adding FK constraints to enable relational insights.",
      severity: "warning",
      relatedTable: null,
      metric: null,
    });
  }

  res.json(insights.slice(0, 8));
});

router.get("/dashboard", async (req, res): Promise<void> => {
  if (!connectionState) {
    res.status(400).json({ error: "No database connected." });
    return;
  }

  try {
    if (!connectionState.schema) {
      connectionState.schema = await extractSchema();
    }

    const schema = connectionState.schema;
    const kpis: unknown[] = [];
    const charts: unknown[] = [];
    const insights: unknown[] = [];

    for (const table of schema.tables.slice(0, 5)) {
      try {
        const sql = buildSafeSQL(table, "kpi");
        const rows = await executeQuery(sql);
        if (rows.length > 0) {
          const row = rows[0];
          kpis.push({
            id: `kpi-count-${table.name}`,
            label: `Total ${table.name.replace(/_/g, " ")}`,
            value: Number(row.total_rows ?? 0).toLocaleString(),
            change: null, changeLabel: null, trend: "neutral",
            format: "number",
            description: `Total records in ${table.name}`,
          });
        }
      } catch { }

      const cols = table.columns;
      const numericCols = cols.filter(c => ["integer","numeric","decimal","double","float","bigint","real","money"].some(t => c.type.includes(t)) && !c.isPrimaryKey);
      const catCols = cols.filter(c => ["character","varchar","text"].some(t => c.type.includes(t)));
      const timeCols = cols.filter(c => {
        const lname = c.name.toLowerCase();
        return ["date","time","created","updated","timestamp"].some(k => lname.includes(k));
      });

      if (timeCols.length > 0 && numericCols.length > 0) {
        try {
          const sql = buildSafeSQL(table, "trend");
          const data = await executeQuery(sql);
          if (data.length > 0) {
            charts.push({
              id: `chart-trend-${table.name}`,
              title: `${table.name.replace(/_/g, " ")} Over Time`,
              description: `Monthly trend`,
              type: "area",
              data, xKey: "period", yKey: "total", colorKey: null,
              query: sql, tableName: table.name,
              insight: generateInsight(`${table.name} trend`, data, "period", "total"),
            });
          }
        } catch { }
      }

      if (catCols.length > 0 && numericCols.length > 0) {
        try {
          const sql = buildSafeSQL(table, "top");
          const data = await executeQuery(sql);
          if (data.length > 0) {
            charts.push({
              id: `chart-top-${table.name}`,
              title: `Top ${table.name.replace(/_/g, " ")}`,
              description: `By value`,
              type: data.length <= 6 ? "pie" : "bar",
              data, xKey: "category", yKey: "total", colorKey: null,
              query: sql, tableName: table.name,
              insight: generateInsight(`Top ${table.name}`, data, "category", "total"),
            });
          }
        } catch { }
      }
    }

    insights.push({
      id: "insight-schema",
      title: `${schema.tables.length} tables analyzed`,
      body: `Schema includes: ${schema.keyEntities.slice(0, 6).join(", ")}. ${schema.relationships.length} relationships detected.`,
      severity: "info", relatedTable: null, metric: null,
    });

    res.json({
      kpis: kpis.slice(0, 6),
      charts: charts.slice(0, 6),
      insights: insights.slice(0, 5),
      schema,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: msg });
  }
});

router.post("/query", async (req, res): Promise<void> => {
  if (!connectionState?.schema) {
    res.status(400).json({ error: "No database connected." });
    return;
  }

  const { question } = req.body as { question: string; context?: string };

  if (!question?.trim()) {
    res.status(400).json({ error: "Question is required." });
    return;
  }

  const schema = connectionState.schema;
  const q = question.toLowerCase();

  let matchedTable = schema.tables.find(t => q.includes(t.name.toLowerCase().replace(/_/g, " ")) || q.includes(t.name.toLowerCase()));

  if (!matchedTable && schema.tables.length > 0) {
    matchedTable = schema.tables[0];
  }

  if (!matchedTable) {
    res.json({
      question,
      sql: null,
      data: [],
      chart: null,
      insight: "No tables found in the database to query.",
      error: null,
    });
    return;
  }

  let queryType: "kpi" | "trend" | "top" | "dist" = "top";
  if (q.includes("trend") || q.includes("over time") || q.includes("monthly") || q.includes("daily") || q.includes("time")) {
    queryType = "trend";
  } else if (q.includes("distribution") || q.includes("histogram") || q.includes("spread")) {
    queryType = "dist";
  } else if (q.includes("count") || q.includes("total") || q.includes("sum") || q.includes("kpi")) {
    queryType = "kpi";
  }

  try {
    const sql = buildSafeSQL(matchedTable, queryType);
    const data = await executeQuery(sql);

    const cols = matchedTable.columns;
    const chartType = inferChartType(cols, data);
    const dataKeys = data.length > 0 ? Object.keys(data[0]) : ["name", "value"];
    const xKey = dataKeys[0];
    const yKey = dataKeys[1] ?? dataKeys[0];

    const chart = {
      id: `query-chart-${Date.now()}`,
      title: `Analysis: ${question.slice(0, 60)}`,
      description: `Query result from ${matchedTable.name}`,
      type: queryType === "trend" ? "area" : (queryType === "dist" ? "histogram" : chartType),
      data,
      xKey, yKey,
      colorKey: null,
      query: sql,
      tableName: matchedTable.name,
      insight: generateInsight(question, data, xKey, yKey),
    };

    res.json({
      question,
      sql,
      data,
      chart,
      insight: generateInsight(question, data, xKey, yKey),
      error: null,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    res.json({
      question,
      sql: null,
      data: [],
      chart: null,
      insight: `Unable to execute query: ${msg}`,
      error: msg,
    });
  }
});

export default router;
