import { ExhibitSchema, type Exhibit, type ExhibitInput, type MissionInput } from "@/types/models";

/* EXHIBIT 004 — The Data Age (PRD categories: Databases). Fictional data. */

const setupScript = `set -e
mkdir -p "$HOME/db"
cd "$HOME/db"
cat > customers.csv <<'CSV'
10001,ACME TRADING
10002,ORBIT LOGISTICS
10003,ZENITH TEXTILES
10004,HARBOUR COFFEE
10005,NIMBUS BOOKS
CSV
cat > orders.csv <<'CSV'
1,10001,25000
2,10002,12000
3,10001,7500
4,10003,99000
5,10004,15000
6,10002,43000
7,10005,9000
8,10001,5000
9,10003,21000
10,10004,8800
11,10002,17700
12,10005,32000
CSV
`;

const missions: MissionInput[] = [
  {
    id: "db-001",
    title: "Your First Query",
    description: "Create a database, load a CSV into a table, and count the rows.",
    difficulty: "beginner",
    estimatedMinutes: 7,
    instructions: [
      "Change into the data directory: `cd ~/db`. It holds `customers.csv` and `orders.csv`, both fictional.",
      "Start a database file with a table: `sqlite3 store.db 'CREATE TABLE customers (id TEXT, name TEXT);'`",
      "Load the CSV: `sqlite3 store.db '.mode csv' '.import customers.csv customers'`",
      "Count the rows: `sqlite3 store.db 'SELECT COUNT(*) FROM customers;'` must print `5`.",
      "Browse the data: `sqlite3 store.db 'SELECT * FROM customers;'`",
    ],
    learningObjectives: [
      "Create a database file and a table from the shell.",
      "Import delimited data into an existing table.",
      "Run a SELECT and read the result.",
    ],
    hints: [
      { level: 1, content: "One sqlite3 invocation can take several dot-commands and one SQL statement as separate arguments." },
      { level: 2, content: "Create the table before importing, so `.import` fills the columns in order: id, then name." },
    ],
    validation: [
      {
        type: "output",
        configuration: {
          command: "sh",
          args: ["-c", "cd /home/user/db && sqlite3 store.db 'SELECT COUNT(*) FROM customers;'"],
          pattern: "^5$",
          regex: true,
        },
      },
    ],
    completionMessage:
      "You created a table, imported real rows into it, and queried them back. That round trip is what every database application does.",
  },
  {
    id: "db-002",
    title: "Schema and Constraints",
    description: "Let the database enforce your rules: keys, not-null and check constraints.",
    difficulty: "beginner",
    estimatedMinutes: 7,
    instructions: [
      "Create an accounts table where the database itself rejects bad data:",
      "`sqlite3 store.db 'CREATE TABLE accounts (id INTEGER PRIMARY KEY, owner TEXT NOT NULL, balance INTEGER NOT NULL CHECK (balance >= 0));'`",
      "Insert a valid row: `sqlite3 store.db \"INSERT INTO accounts VALUES (1, 'ACME', 1000);\"`",
      "Try a negative balance: `sqlite3 store.db \"INSERT INTO accounts VALUES (2, 'ROGUE', -5);\"`",
      "The second insert must fail with a CHECK constraint error. The first must succeed. Integrity lives in the schema, not in the caller.",
      "Confirm with `sqlite3 store.db '.schema accounts'`",
    ],
    learningObjectives: [
      "Declare PRIMARY KEY, NOT NULL and CHECK constraints.",
      "Watch the engine reject a violating row.",
      "Separate validation logic from application code.",
    ],
    hints: [
      { level: 1, content: "The error message names the constraint: `CHECK constraint failed: balance >= 0`." },
      { level: 2, content: "Query `.schema accounts` if your insert is accepted: the CHECK clause is probably missing." },
    ],
    validation: [
      {
        type: "output",
        configuration: {
          command: "sh",
          args: ["-c", "cd /home/user/db && sqlite3 store.db '.schema accounts'"],
          pattern: "PRIMARY KEY",
        },
      },
      {
        type: "output",
        configuration: {
          command: "sh",
          args: ["-c", "cd /home/user/db && sqlite3 store.db '.schema accounts'"],
          pattern: "CHECK",
        },
      },
      {
        type: "command",
        configuration: {
          command: "sh",
          args: ["-c", "cd /home/user/db && sqlite3 store.db \"INSERT INTO accounts VALUES (99, 'PROBE', -1);\""],
          exitCode: 1,
        },
      },
    ],
    completionMessage:
      "Your schema now rejects bad rows on its own. Constraints are the database doing the checking, not the program hoping it remembered to.",
  },
  {
    id: "db-003",
    title: "The Join",
    description: "Combine customers and orders in one query, and rank them by spend.",
    difficulty: "intermediate",
    estimatedMinutes: 8,
    instructions: [
      "Write `~/db/top-customers.sql` with a JOIN over the two seed tables:",
      "```sql",
      "SELECT customers.name, SUM(orders.amount)",
      "FROM orders",
      "JOIN customers ON customers.id = orders.customer_id",
      "GROUP BY customers.name",
      "ORDER BY SUM(orders.amount) DESC;",
      "```",
      "Run it: `sqlite3 store.db < top-customers.sql`",
      "The first line must be `ZENITH TEXTILES|120000` (order 4 and 9 sum to 120000).",
      "A join matches rows across tables on a key, so no customer name is stored in the orders table at all.",
    ],
    learningObjectives: [
      "Join two tables on a foreign key.",
      "Group and order aggregated results.",
      "Keep data normalized: names live in one table only.",
    ],
    hints: [
      { level: 1, content: "`ON customers.id = orders.customer_id` is the matching condition; without it you get a cartesian product." },
      { level: 2, content: "Save the file exactly as written, then run `sqlite3 store.db < top-customers.sql` from `~/db`." },
    ],
    validation: [
      { type: "file", configuration: { path: "/home/user/db/top-customers.sql", contains: "JOIN" } },
      {
        type: "output",
        configuration: {
          command: "sh",
          args: ["-c", "cd /home/user/db && sqlite3 store.db < top-customers.sql"],
          pattern: "ZENITH TEXTILES|120000",
        },
      },
    ],
    completionMessage:
      "One query linked two tables and ranked the result. Joins are why the relational model did not need customer names duplicated in every ledger.",
  },
  {
    id: "db-004",
    title: "Aggregates",
    description: "Sum orders per customer with GROUP BY, in a fixed output format.",
    difficulty: "intermediate",
    estimatedMinutes: 7,
    instructions: [
      "Write `~/db/report.sql` exactly so the output format stays machine-checkable:",
      "```sql",
      "SELECT customer_id, SUM(amount)",
      "FROM orders",
      "GROUP BY customer_id",
      "ORDER BY customer_id;",
      "```",
      "Run: `sqlite3 store.db < report.sql`",
      "sqlite3 prints rows as `id|total`, for example `10001|37500`.",
      "Known totals: 10001 = 37500, 10002 = 72700, 10003 = 120000, 10004 = 23800, 10005 = 41000.",
    ],
    learningObjectives: [
      "Aggregate with SUM and GROUP BY.",
      "Control row order for reproducible reports.",
      "Read sqlite3's default list output.",
    ],
    hints: [
      { level: 1, content: "Every non-aggregated column in the SELECT list must appear in GROUP BY: customer_id." },
      { level: 2, content: "If totals come out as one row, GROUP BY is missing; if they are empty, check the column name is amount." },
    ],
    validation: [
      { type: "file", configuration: { path: "/home/user/db/report.sql", contains: "GROUP BY" } },
      {
        type: "output",
        configuration: {
          command: "sh",
          args: ["-c", "cd /home/user/db && sqlite3 store.db < report.sql"],
          pattern: "10001|37500",
        },
      },
      {
        type: "output",
        configuration: {
          command: "sh",
          args: ["-c", "cd /home/user/db && sqlite3 store.db < report.sql"],
          pattern: "10003|120000",
        },
      },
    ],
    completionMessage:
      "You grouped twelve rows into five totals with one statement. Aggregation is the query doing work the report used to do by hand.",
  },
  {
    id: "db-005",
    title: "The Sales Report",
    description: "Compute the grand total and save it as a file for the accounting team.",
    difficulty: "intermediate",
    estimatedMinutes: 6,
    instructions: [
      "Compute the total of every order: `SELECT SUM(amount) FROM orders;` returns `295000`.",
      "Save the report with a label: `sqlite3 store.db \"SELECT 'TOTAL', SUM(amount) FROM orders;\" > ~/db/sales.txt`",
      "Check it: `cat ~/db/sales.txt` must show `TOTAL|295000`.",
      "Shell redirection gives any query a permanent home. The file is what you hand to accounting.",
    ],
    learningObjectives: [
      "Aggregate the whole table with SUM.",
      "Redirect query output into a file.",
      "Produce a stable, checkable report artifact.",
    ],
    hints: [
      { level: 1, content: "Wrap the label and the aggregate in one SELECT: `SELECT 'TOTAL', SUM(amount) FROM orders;`" },
      { level: 2, content: "Use `>` (overwrite) rather than `>>` (append) so the report has exactly one line." },
    ],
    validation: [
      { type: "file", configuration: { path: "/home/user/db/sales.txt", contains: "295000" } },
      { type: "file", configuration: { path: "/home/user/db/sales.txt", contains: "TOTAL" } },
    ],
    completionMessage:
      "Twelve detail rows reduced to one reported figure, saved to disk. Every financial system ends with a number somebody can check.",
  },
];

const raw: ExhibitInput[] = [
  {
    id: "exh-relational",
    slug: "relational-model",
    title: "The Relational Model",
    subtitle: "Tables, constraints and SQL: how data stopped being somebody else's file format.",
    eraId: "era-data",
    period: "1970–1990-inspired",
    difficulty: "intermediate",
    estimatedMinutes: 40,
    description:
      "Create a database, load data, enforce rules with constraints, join and aggregate two tables, and export a report the accounting team can check.",
    historicalContext:
      "In 1970 Edgar F. Codd, a researcher at IBM's San Jose laboratory, published \"A Relational Model of Data for Large Shared Data Banks.\" The paper argued that data should be presented to users as relations (tables) with named attributes, independent of how storage arranged the bytes. Programs stopped parsing files and started declaring what they wanted; the system decided how to get it.\n\nIBM built System R through the 1970s and the SEQUEL query language (renamed SQL) appeared in 1974. By the 1980s relational systems ran bank ledgers, inventories and airline reservations, and constraints such as primary keys and checks moved data integrity out of application code and into the schema itself. The same model survives in PostgreSQL, MySQL, SQL Server and SQLite.\n\nThis exhibit uses SQLite, a modern embedded database, to teach the model Codd described. It is a modern recreation, not IBM System R on a 1970s mainframe, and every row of data is fictional.",
    whyItMattered: [
      "Data independence: the same tables serve a batch report and an interactive session, without either knowing how the other stores bytes.",
      "Declarative queries state what you want; the optimizer decides how, so access paths can change without rewriting programs.",
      "Primary keys, not-null and check constraints keep integrity in the schema, where every writer obeys the same rules.",
      "SQL's lineage runs from System R to PostgreSQL, MySQL and SQLite, the database on most phones.",
    ],
    learningObjectives: [
      "Create a database and import delimited data into a typed table.",
      "Declare primary keys, not-null and check constraints and watch them enforce themselves.",
      "Join two tables on a key and aggregate with GROUP BY and SUM.",
      "Export query results into a checkable report file.",
    ],
    availableTools: ["sqlite3", "sh", "cat", "grep", "awk", "less"],
    technologies: ["SQL", "SQLite", "Relational model", "Constraints"],
    category: "Databases",
    environmentNotes:
      "Alpine Linux with SQLite installed offline from pinned packages on first boot. All rows are fictional and generated locally; the environment makes no network calls.",
    runtime: {
      distro: "alpine",
      memoryMb: 512,
      networkEnabled: false,
      persistent: true,
      diskName: "az-relational-model",
      packages: ["sqlite"],
      setupScript,
    },
    missions,
    references: [
      {
        id: "ref-codd-1970",
        title: "A Relational Model of Data for Large Shared Data Banks",
        organization: "IBM Research / Communications of the ACM",
        url: "https://dl.acm.org/doi/10.1145/362384.362685",
        publicationYear: 1970,
        referenceType: "primary-source",
      },
      {
        id: "ref-codd-ibm",
        title: "E. F. Codd, inventor of the relational model",
        organization: "IBM Research",
        url: "https://research.ibm.com/people/e-f-codd",
        referenceType: "archive",
      },
      {
        id: "ref-sqlite-about",
        title: "About SQLite",
        organization: "SQLite Project",
        url: "https://sqlite.org/about.html",
        referenceType: "documentation",
      },
      {
        id: "ref-db-book",
        title: "Database System Concepts",
        organization: "Silberschatz, Korth, Sudarshan",
        url: "https://db-book.com/",
        referenceType: "book",
      },
    ],
    status: "available",
    accent: "data",
  },
];

export const relationalExhibit: Exhibit = ExhibitSchema.parse(raw[0]);


