// Keep migrations and writes atomic even with pooled connections.
export const schema = [
  "CREATE TABLE IF NOT EXISTS entries(owner int REFERENCES users(id), id text, title text NOT NULL, area text NOT NULL, day text NOT NULL, at_time text NOT NULL, status text NOT NULL, note text NOT NULL, kind text, PRIMARY KEY(owner,id))",
  "ALTER TABLE entries ADD COLUMN IF NOT EXISTS timing jsonb",
  "CREATE TABLE IF NOT EXISTS routine_templates(owner int REFERENCES users(id), name text, slots jsonb NOT NULL, PRIMARY KEY(owner,name))",
  "CREATE INDEX IF NOT EXISTS entries_agenda ON entries(owner,day,at_time)",
  "CREATE TABLE IF NOT EXISTS day_modes(owner int REFERENCES users(id), day text, mode text NOT NULL, PRIMARY KEY(owner,day))",
  "CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires)",
  // Migrate and clear legacy documents atomically.
  `WITH old AS MATERIALIZED (SELECT id,data FROM users WHERE data IS NOT NULL FOR UPDATE),
m AS (INSERT INTO day_modes SELECT id,key,value FROM old CROSS JOIN LATERAL jsonb_each_text(old.data->'modes')),
e AS (INSERT INTO entries SELECT old.id,x.id,x.title,x.area,x.date,x.time,x.status,x.note,x.kind,x.timing
FROM old CROSS JOIN LATERAL jsonb_to_recordset(old.data->'items') AS x(id text,title text,area text,date text,time text,status text,note text,kind text,timing jsonb))
UPDATE users SET data=NULL,rev=rev+1 FROM old WHERE users.id=old.id`,
];
export const read = `SELECT u.id,u.name,u.rev,CASE WHEN u.rev>0 THEN jsonb_build_object(
'items',COALESCE((SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',id,'title',title,'area',area,'date',day,'time',at_time,'status',status,'note',note,'kind',kind,'timing',timing)) ORDER BY day,at_time,id) FROM entries WHERE owner=u.id),'[]'::jsonb),
'templates',COALESCE((SELECT jsonb_object_agg(name,slots) FROM routine_templates WHERE owner=u.id),'{}'::jsonb),
'modes',COALESCE((SELECT jsonb_object_agg(day,mode) FROM day_modes WHERE owner=u.id),'{}'::jsonb)) END AS data
FROM users u JOIN sessions s ON s.owner=u.id WHERE s.token=$1 AND s.expires>now()`;
export const writeEntries = `WITH changed AS (
 UPDATE users SET rev=rev+1 WHERE id=$2 AND rev=$3 RETURNING id,rev
), e AS (
 INSERT INTO entries SELECT c.id,x.id,x.title,x.area,x.date,x.time,x.status,x.note,x.kind,x.timing
 FROM changed c CROSS JOIN LATERAL jsonb_to_recordset($1::jsonb->'items') AS x(id text,title text,area text,date text,time text,status text,note text,kind text,timing jsonb)
 ON CONFLICT(owner,id) DO UPDATE SET title=excluded.title,area=excluded.area,day=excluded.day,at_time=excluded.at_time,status=excluded.status,note=excluded.note,kind=excluded.kind,timing=excluded.timing
), t AS (
 INSERT INTO routine_templates SELECT id,key,value FROM changed CROSS JOIN LATERAL jsonb_each($1::jsonb->'templates')
 ON CONFLICT(owner,name) DO UPDATE SET slots=excluded.slots
), m AS (
 INSERT INTO day_modes SELECT id,key,value FROM changed CROSS JOIN LATERAL jsonb_each_text($1::jsonb->'modes')
 ON CONFLICT(owner,day) DO UPDATE SET mode=excluded.mode
)`;
export const write = writeEntries + " SELECT rev FROM changed";
