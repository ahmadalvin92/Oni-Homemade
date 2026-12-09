import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";

type TableName = "users" | "menus" | "orders" | "order_items";

type RowRecord = Record<string, unknown>;

interface PreviewDatabase {
  counters: Record<TableName, number>;
  users: RowRecord[];
  menus: RowRecord[];
  orders: RowRecord[];
  order_items: RowRecord[];
}

const DB_FILE_PATH = path.join(process.cwd(), ".oni-preview-db.json");

function createInitialSeed(): PreviewDatabase {
  const nowIso = new Date().toISOString();

  const users: RowRecord[] = [
    {
      id: 1,
      username: "michael",
      full_name: "Michael (Owner)",
      password_hash: bcrypt.hashSync("michael.piot3", 10),
      role: "SUPER_ADMIN",
      is_active: true,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];

  const menus: RowRecord[] = [
    {
      id: 1,
      name: "Original Lapis Legit (10x20)",
      invoice_label: "Original Lapis Legit (10x20)",
      category: "Lapis Legit Prunes",
      variant: "10x20",
      price: 125000,
      description: "Original Lapis Legit ukuran 10x20",
      image_url: "/images/menus/lapis-legit.jpg",
      is_active: true,
      sort_order: 10,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 2,
      name: "Original Lapis Legit (20x20)",
      invoice_label: "Original Lapis Legit (20x20)",
      category: "Lapis Legit Prunes",
      variant: "20x20",
      price: 240000,
      description: "Original Lapis Legit ukuran 20x20",
      image_url: "/images/menus/lapis-legit.jpg",
      is_active: true,
      sort_order: 20,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 3,
      name: "Lapis Legit Prunes (10x20)",
      invoice_label: "Lapis Legit Prunes (10x20)",
      category: "Lapis Legit Prunes",
      variant: "10x20",
      price: 130000,
      description: "Lapis Legit Prunes ukuran 10x20",
      image_url: "/images/menus/lapis-legit.jpg",
      is_active: true,
      sort_order: 30,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 4,
      name: "Lapis Legit Prunes (20x20)",
      invoice_label: "Lapis Legit Prunes (20x20)",
      category: "Lapis Legit Prunes",
      variant: "20x20",
      price: 250000,
      description: "Lapis Legit Prunes ukuran 20x20",
      image_url: "/images/menus/lapis-legit.jpg",
      is_active: true,
      sort_order: 40,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 5,
      name: "Macaroni & Cheese Edam (Large)",
      invoice_label: "Macaroni & Cheese Edam (Large)",
      category: "Macaroni & Cheese Edam",
      variant: "Large",
      price: 475000,
      description: "Macaroni & Cheese Edam ukuran Large",
      image_url: "/images/menus/macaroni-cheese.jpg",
      is_active: true,
      sort_order: 50,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 6,
      name: "Banana Cheese Cake (10x20)",
      invoice_label: "Banana Cheese Cake (10x20)",
      category: "Banana Cheese Bread",
      variant: "10x20",
      price: 120000,
      description: "Banana Cheese Cake ukuran 10x20",
      image_url: "/images/menus/banana-cheese.jpg",
      is_active: true,
      sort_order: 60,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 7,
      name: "Chicken Rosemary & Garnish (1 whole chicken)",
      invoice_label: "1 pc Whole Rosemary Chicken (with Garnish)",
      category: "Chicken Rosemary",
      variant: "1 whole chicken",
      price: 475000,
      description: "Chicken Rosemary & Garnish (1 whole chicken)",
      image_url: "/images/menus/chicken-rosemary.jpg",
      is_active: true,
      sort_order: 70,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 8,
      name: "Chicken Rosemary & Garnish (2 whole chicken)",
      invoice_label: "2 pcs Whole Rosemary Chicken (with Garnish)",
      category: "Chicken Rosemary",
      variant: "2 whole chicken",
      price: 525000,
      description: "Chicken Rosemary & Garnish (2 whole chicken)",
      image_url: "/images/menus/chicken-rosemary.jpg",
      is_active: true,
      sort_order: 80,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];

  return {
    counters: {
      users: 2,
      menus: 9,
      orders: 1,
      order_items: 1,
    },
    users,
    menus,
    orders: [],
    order_items: [],
  };
}

const DEFAULT_MENU_IMAGE_BY_NAME: Record<string, string> = {
  "Original Lapis Legit (10x20)": "/images/menus/lapis-legit.jpg",
  "Original Lapis Legit (20x20)": "/images/menus/lapis-legit.jpg",
  "Lapis Legit Prunes (10x20)": "/images/menus/lapis-legit.jpg",
  "Lapis Legit Prunes (20x20)": "/images/menus/lapis-legit.jpg",
  "Macaroni & Cheese Edam (Large)": "/images/menus/macaroni-cheese.jpg",
  "Banana Cheese Cake (10x20)": "/images/menus/banana-cheese.jpg",
  "Chicken Rosemary & Garnish (1 whole chicken)":
    "/images/menus/chicken-rosemary.jpg",
  "Chicken Rosemary & Garnish (2 whole chicken)":
    "/images/menus/chicken-rosemary.jpg",
};

function readDb(): PreviewDatabase {
  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const raw = fs.readFileSync(DB_FILE_PATH, "utf8");
      const parsed = JSON.parse(raw) as PreviewDatabase;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.orders)) {
        let mutated = false;
        parsed.menus = (parsed.menus ?? []).map((m) => {
          if (typeof m.image_url !== "string" || m.image_url === "") {
            const fallbackImg =
              DEFAULT_MENU_IMAGE_BY_NAME[String(m.name ?? "")] ?? "";
            if (fallbackImg) {
              mutated = true;
              return { ...m, image_url: fallbackImg };
            }
          }
          return m;
        });
        if (mutated) {
          writeDb(parsed);
        }
        return parsed;
      }
    }
  } catch {
    // Fallback to fresh seed if corrupted
  }
  const initial = createInitialSeed();
  writeDb(initial);
  return initial;
}

function writeDb(db: PreviewDatabase): void {
  fs.writeFileSync(DB_FILE_PATH, JSON.stringify(db, null, 2), "utf8");
}

interface FilterOp {
  type: "eq" | "gte" | "lte" | "like";
  col: string;
  val: unknown;
}

interface OrderOp {
  col: string;
  ascending: boolean;
}

interface QueryResult {
  data: unknown;
  error: { code?: string; message: string } | null;
}

function matchesFilters(row: RowRecord, filters: FilterOp[]): boolean {
  for (const f of filters) {
    const cell = row[f.col];
    if (f.type === "eq") {
      if (cell !== f.val) return false;
    } else if (f.type === "gte") {
      if (String(cell ?? "") < String(f.val ?? "")) return false;
    } else if (f.type === "lte") {
      if (String(cell ?? "") > String(f.val ?? "")) return false;
    } else if (f.type === "like") {
      const pattern = String(f.val ?? "");
      const escaped = pattern
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        .replace(/%/g, ".*")
        .replace(/_/g, ".");
      const regex = new RegExp(`^${escaped}$`);
      if (!regex.test(String(cell ?? ""))) return false;
    }
  }
  return true;
}

function projectColumns(
  row: RowRecord,
  selectStr: string | null,
  table: TableName,
  db: PreviewDatabase
): RowRecord {
  const clone: RowRecord = { ...row };
  const includeOrderItems =
    table === "orders" && Boolean(selectStr?.includes("order_items("));

  if (includeOrderItems) {
    clone.order_items = db.order_items
      .filter((item) => item.order_id === row.id)
      .map((item) => ({ ...item }));
  }

  if (!selectStr || selectStr.trim() === "*" || selectStr.includes("*")) {
    return clone;
  }

  const cols = selectStr
    .split(",")
    .map((c) => c.trim())
    .filter((c) => c && !c.includes("("));

  if (cols.length === 0) return clone;

  const picked: RowRecord = {};
  for (const col of cols) {
    if (col in clone) {
      picked[col] = clone[col];
    }
  }
  if (includeOrderItems) {
    picked.order_items = clone.order_items;
  }
  return picked;
}

class LocalQueryBuilder implements PromiseLike<QueryResult> {
  private readonly table: TableName;
  private mode: "select" | "insert" | "update" | "delete" = "select";
  private selectCols: string | null = "*";
  private insertPayload: RowRecord[] = [];
  private updatePayload: RowRecord = {};
  private filters: FilterOp[] = [];
  private orders: OrderOp[] = [];
  private singleMode: "none" | "single" | "maybeSingle" = "none";

  constructor(table: TableName) {
    this.table = table;
  }

  select(columns = "*") {
    this.selectCols = columns;
    return this;
  }

  insert(values: RowRecord | RowRecord[]) {
    this.mode = "insert";
    this.insertPayload = Array.isArray(values) ? values : [values];
    return this;
  }

  update(values: RowRecord) {
    this.mode = "update";
    this.updatePayload = values;
    return this;
  }

  delete() {
    this.mode = "delete";
    return this;
  }

  eq(col: string, val: unknown) {
    this.filters.push({ type: "eq", col, val });
    return this;
  }

  gte(col: string, val: unknown) {
    this.filters.push({ type: "gte", col, val });
    return this;
  }

  lte(col: string, val: unknown) {
    this.filters.push({ type: "lte", col, val });
    return this;
  }

  like(col: string, val: string) {
    this.filters.push({ type: "like", col, val });
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orders.push({ col, ascending: opts?.ascending !== false });
    return this;
  }

  single() {
    this.singleMode = "single";
    return this;
  }

  maybeSingle() {
    this.singleMode = "maybeSingle";
    return this;
  }

  private execute(): QueryResult {
    const db = readDb();
    const nowIso = new Date().toISOString();

    if (this.mode === "insert") {
      const inserted: RowRecord[] = [];
      for (const raw of this.insertPayload) {
        if (this.table === "users") {
          const dup = db.users.find((u) => u.username === raw.username);
          if (dup) {
            return {
              data: null,
              error: {
                code: "23505",
                message: "duplicate key value violates unique constraint",
              },
            };
          }
        }
        if (this.table === "orders") {
          const dup = db.orders.find(
            (o) => o.invoice_number === raw.invoice_number
          );
          if (dup) {
            return {
              data: null,
              error: {
                code: "23505",
                message: "duplicate key value violates unique constraint",
              },
            };
          }
        }

        const nextId = db.counters[this.table] ?? 1;
        db.counters[this.table] = nextId + 1;

        const row: RowRecord = {
          ...raw,
          id: nextId,
          created_at: raw.created_at ?? nowIso,
          ...(this.table !== "order_items" ? { updated_at: nowIso } : {}),
        };
        db[this.table].push(row);
        inserted.push(projectColumns(row, this.selectCols, this.table, db));
      }
      writeDb(db);
      if (this.singleMode === "single" || this.singleMode === "maybeSingle") {
        return { data: inserted[0] ?? null, error: null };
      }
      return { data: inserted, error: null };
    }

    if (this.mode === "update") {
      const updated: RowRecord[] = [];
      db[this.table] = db[this.table].map((row) => {
        if (!matchesFilters(row, this.filters)) return row;
        const nextRow: RowRecord = {
          ...row,
          ...this.updatePayload,
          ...(this.table !== "order_items" ? { updated_at: nowIso } : {}),
        };
        updated.push(projectColumns(nextRow, this.selectCols, this.table, db));
        return nextRow;
      });
      writeDb(db);

      if (this.singleMode === "single") {
        if (updated.length === 0) {
          return {
            data: null,
            error: { code: "PGRST116", message: "No rows found" },
          };
        }
        return { data: updated[0], error: null };
      }
      if (this.singleMode === "maybeSingle") {
        return { data: updated[0] ?? null, error: null };
      }
      return { data: updated, error: null };
    }

    if (this.mode === "delete") {
      const deletedIds = new Set<unknown>();
      db[this.table] = db[this.table].filter((row) => {
        if (matchesFilters(row, this.filters)) {
          deletedIds.add(row.id);
          return false;
        }
        return true;
      });

      if (this.table === "orders" && deletedIds.size > 0) {
        db.order_items = db.order_items.filter(
          (item) => !deletedIds.has(item.order_id)
        );
      }
      if (this.table === "menus" && deletedIds.size > 0) {
        db.order_items = db.order_items.map((item) =>
          deletedIds.has(item.menu_id) ? { ...item, menu_id: null } : item
        );
      }

      writeDb(db);
      return { data: null, error: null };
    }

    // SELECT mode
    let rows = db[this.table].filter((row) => matchesFilters(row, this.filters));

    if (this.orders.length > 0) {
      rows = [...rows].sort((a, b) => {
        for (const ord of this.orders) {
          const av = a[ord.col];
          const bv = b[ord.col];
          if (av === bv) continue;
          const cmp =
            typeof av === "number" && typeof bv === "number"
              ? av - bv
              : String(av ?? "").localeCompare(String(bv ?? ""));
          return ord.ascending ? cmp : -cmp;
        }
        return 0;
      });
    }

    const projected = rows.map((row) =>
      projectColumns(row, this.selectCols, this.table, db)
    );

    if (this.singleMode === "single") {
      if (projected.length === 0) {
        return {
          data: null,
          error: { code: "PGRST116", message: "No rows found" },
        };
      }
      return { data: projected[0], error: null };
    }
    if (this.singleMode === "maybeSingle") {
      return { data: projected[0] ?? null, error: null };
    }
    return { data: projected, error: null };
  }

  then<TResult1 = QueryResult, TResult2 = never>(
    onfulfilled?:
      | ((value: QueryResult) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): PromiseLike<TResult1 | TResult2> {
    try {
      const result = this.execute();
      return Promise.resolve(result).then(onfulfilled, onrejected);
    } catch (err) {
      return Promise.reject(err).then(onfulfilled, onrejected);
    }
  }
}

export function createLocalPreviewClient() {
  return {
    from(table: TableName) {
      return new LocalQueryBuilder(table);
    },
  };
}
