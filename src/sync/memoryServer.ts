import { PULL_LIMIT, type ServerRecord, type SyncRequest, type SyncResponse } from "./protocol";

/** The server's rules, in memory: newest change wins per record; pulls return everything after a cursor. */
export class MemoryServer {
  private spaces = new Map<string, Map<string, ServerRecord>>();
  private seq = 0;

  exchange(space: string, req: SyncRequest): SyncResponse {
    const recs = this.spaces.get(space) ?? new Map<string, ServerRecord>();
    this.spaces.set(space, recs);
    const rejected: ServerRecord[] = [];
    for (const c of req.changes) {
      const cur = recs.get(c.id);
      if (cur && cur.at >= c.at) { rejected.push(cur); continue; }
      recs.set(c.id, { ...c, seq: ++this.seq });
    }
    const after = [...recs.values()].filter((r) => r.seq > req.since).sort((a, b) => a.seq - b.seq);
    const changes = after.slice(0, PULL_LIMIT);
    return { cursor: changes.length ? changes[changes.length - 1].seq : req.since, more: after.length > PULL_LIMIT, changes, rejected };
  }
}
