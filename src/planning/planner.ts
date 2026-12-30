// The condition of an index, so it cannot change without a new index.
const pendingEntry = "status='Pending' AND COALESCE(kind,'goal')='goal'";
// What never leaves the account however old it is: an open task or goal, and
// anything open that has no day. Planner has no separate area history, so its
// undated rows stay in Unscheduled even after completion or skipping.
// Each is looked up on its own, since each has its own index.
export const openEntries = [
  `removed IS NULL AND ${pendingEntry}`,
  "removed IS NULL AND status='Pending' AND day=''",
  "removed IS NULL AND area='Planner' AND day='' AND status<>'Pending'",
];
export const openEntry = openEntries.join(" OR ");

// Keep migrations and writes atomic even with pooled connections.
export const schema = [
  "CREATE TABLE IF NOT EXISTS entries(owner int REFERENCES users(id), id text, title text NOT NULL, area text NOT NULL, day text NOT NULL, at_time text NOT NULL, status text NOT NULL, note text NOT NULL, kind text, PRIMARY KEY(owner,id))",
  "ALTER TABLE entries ADD COLUMN IF NOT EXISTS timing jsonb",
  "CREATE TABLE IF NOT EXISTS routine_templates(owner int REFERENCES users(id), name text, slots jsonb NOT NULL, PRIMARY KEY(owner,name))",
  "CREATE INDEX IF NOT EXISTS entries_agenda ON entries(owner,day,at_time)",
  "CREATE TABLE IF NOT EXISTS day_modes(owner int REFERENCES users(id), day text, mode text NOT NULL, PRIMARY KEY(owner,day))",
  // The latest entries of one area.
  "CREATE INDEX IF NOT EXISTS entries_area ON entries(owner,area,day)",
  // What is still to do from any day.
  `CREATE INDEX IF NOT EXISTS entries_open ON entries(owner) WHERE ${pendingEntry}`,
  // The day an entry was removed on. It has no default, so servers from before
  // this column still read and write the table.
  "ALTER TABLE entries ADD COLUMN IF NOT EXISTS removed text",
  "CREATE INDEX IF NOT EXISTS entries_removed ON entries(owner,removed) WHERE removed IS NOT NULL",
  "CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires)",
  // Migrate and clear legacy documents atomically.
  `WITH old AS MATERIALIZED (SELECT id,data FROM users WHERE data IS NOT NULL FOR UPDATE),
m AS (INSERT INTO day_modes SELECT id,key,value FROM old CROSS JOIN LATERAL jsonb_each_text(old.data->'modes')),
e AS (INSERT INTO entries SELECT old.id,x.id,x.title,x.area,x.date,x.time,x.status,x.note,x.kind,x.timing
FROM old CROSS JOIN LATERAL jsonb_to_recordset(old.data->'items') AS x(id text,title text,area text,date text,time text,status text,note text,kind text,timing jsonb))
UPDATE users SET data=NULL,rev=rev+1 FROM old WHERE users.id=old.id`,
];
export const writeEntries = `WITH changed AS (
 UPDATE users SET rev=rev+1 WHERE id=$2 AND rev=$3 RETURNING id,rev
), e AS (
 INSERT INTO entries(owner,id,title,area,day,at_time,status,note,kind,timing,removed) SELECT c.id,x.id,x.title,x.area,x.date,x.time,x.status,x.note,x.kind,x.timing,x.removed
 FROM changed c CROSS JOIN LATERAL jsonb_to_recordset($1::jsonb->'items') AS x(id text,title text,area text,date text,time text,status text,note text,kind text,timing jsonb,removed text)
 ON CONFLICT(owner,id) DO UPDATE SET title=excluded.title,area=excluded.area,day=excluded.day,at_time=excluded.at_time,status=excluded.status,note=excluded.note,kind=excluded.kind,timing=excluded.timing,removed=excluded.removed
), t AS (
 INSERT INTO routine_templates SELECT id,key,value FROM changed CROSS JOIN LATERAL jsonb_each($1::jsonb->'templates')
 ON CONFLICT(owner,name) DO UPDATE SET slots=excluded.slots
), m AS (
 INSERT INTO day_modes SELECT id,key,value FROM changed CROSS JOIN LATERAL jsonb_each_text($1::jsonb->'modes')
 ON CONFLICT(owner,day) DO UPDATE SET mode=excluded.mode
)`;
export const write = writeEntries + " SELECT rev FROM changed";
