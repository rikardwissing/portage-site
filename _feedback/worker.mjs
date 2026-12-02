const repo = "rikardwissing/portage-feedback";
const board = "https://github.com/" + repo + "/issues";
const api = "https://api.github.com";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const tenMinutes = 600_000;

function json(status, data) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

async function readSubmission(request) {
  const maxBytes = 20_000;
  if (!request.body || Number(request.headers.get("Content-Length")) > maxBytes) return null;
  const reader = request.body.getReader();
  const bytes = new Uint8Array(maxBytes);
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (length + value.length > maxBytes) {
        await reader.cancel();
        return null;
      }
      bytes.set(value, length);
      length += value.length;
    }
    const input = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, length)));
    if (!input || !uuid.test(input.id) || !["bug", "request"].includes(input.kind) ||
        typeof input.title !== "string" || typeof input.detail !== "string") return null;
    const title = input.title.replace(/\s+/g, " ").trim();
    const detail = input.detail.replace(/\r\n?/g, "\n").trim();
    if (title.length < 3 || title.length > 100 || detail.length < 10 || detail.length > 3000) return null;
    return { id: input.id, kind: input.kind, title, detail };
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/submit") return json(404, { error: "Page not found." });
    const origin = request.headers.get("Origin");
    if (origin !== env.SITE_ORIGIN) return json(403, { error: "Open the feedback form on the Portage site." });
    const cors = { "Access-Control-Allow-Origin": origin, "Vary": "Origin", "Cache-Control": "no-store" };
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type" } });
    }
    let response;
    if (request.method !== "POST") response = json(405, { error: "Use the feedback form to send a message." });
    else if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) response = json(415, { error: "This form requires JSON." });
    else if (!env.GITHUB_ISSUES_TOKEN) response = json(503, { error: "The form is unavailable. You can still use the issue board below." });
    else {
      const input = await readSubmission(request);
      if (!input) response = json(400, { error: "Add a short title and describe your feedback in 10 to 3,000 characters." });
      else {
        const inbox = env.INBOX.getByName("public-form");
        try {
          response = await inbox.fetch("https://inbox.local/submit", { method: "POST", headers: { "X-Feedback-Client": request.headers.get("CF-Connecting-IP") || "unknown" }, body: JSON.stringify(input) });
        } catch {
          response = json(503, { error: "The form could not confirm delivery. Try again with the same message." });
        }
      }
    }
    const result = new Response(response.body, response);
    for (const [k,v] of Object.entries(cors)) result.headers.set(k,v);
    return result;
  }
};

async function hash(value) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, "0")).join("");
}

export class FeedbackInbox {
  constructor(state, env) {
    this.state = state;
    this.sql = state.storage.sql;
    this.env = env;
    this.sql.exec("CREATE TABLE IF NOT EXISTS submissions (id TEXT PRIMARY KEY, digest TEXT, client TEXT, created INTEGER, checked INTEGER, num INTEGER)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS feedback_created ON submissions(created)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS config (name TEXT PRIMARY KEY, value TEXT)");
    this.sql.exec("INSERT OR IGNORE INTO config VALUES ('salt', ?)", crypto.randomUUID());
    this.salt = this.sql.exec("SELECT value FROM config WHERE name = 'salt'").one().value;
  }
  async github(path, options = {}) {
    return fetch(api + path, { ...options, signal: AbortSignal.timeout(8500), headers: {
      "Authorization": "Bearer " + this.env.GITHUB_ISSUES_TOKEN, "Accept": "application/vnd.github+json",
      "Content-Type": "application/json", "User-Agent": "Portage-Feedback",
    } });
  }
  posted(id, num) {
    this.sql.exec("UPDATE submissions SET num=? WHERE id=?", num, id);
    return json(201, { url: board + "/" + num });
  }
  async fetch(request) {
    const input = await request.json();
    const now = Date.now();
    const [digest,client] = await Promise.all([
      hash(JSON.stringify([input.kind,input.title,input.detail])),
      hash(this.salt + Math.floor(now / 86400000) + request.headers.get("X-Feedback-Client"))
    ]);
    const result = this.state.storage.transactionSync(() => {
      const row = this.sql.exec("SELECT * FROM submissions WHERE id=?",input.id).toArray()[0];
      if (row) {
        if (row.digest !== digest) return { error:409 };
        if (row.num) return { num:row.num };
        if (now - row.checked < 30_000) return { pending:true };
        this.sql.exec("UPDATE submissions SET checked=? WHERE id=?", now,input.id);
        return { reconcile:true };
      }
      const totals = this.sql.exec("SELECT COUNT(*) AS allCount, COUNT(CASE WHEN client=? AND created>=? THEN 1 END) AS personal FROM submissions WHERE created>=?",client,now-tenMinutes,now-6*tenMinutes).one();
      if (totals.personal >= 3 || totals.allCount >= 30) return { error:429 };
      this.sql.exec("INSERT INTO submissions VALUES(?,?,?,?,?,NULL)",input.id,digest,client,now,now);
      return { create:true };
    });
    if (result.num) return json(200, { url: board + "/" + result.num });
    if (result.error === 409) return json(409, { error:"This submission has different text. Start a new message." });
    if (result.error === 429) return json(429, { error:"The form is receiving several messages. Please try again later." });
    const pending = () => json(202, { pending:true, error:"Delivery is being confirmed. Check this submission again in a moment." });
    if (result.pending) return pending();
    if (result.create && await this.state.storage.getAlarm() === null) await this.state.storage.setAlarm(now + 2*86400000);
    const marker = "portage-form-" + input.id;
    try {
      if (result.reconcile) {
        const q = "repo:" + repo + " is:issue in:body " + marker;
        const response = await this.github("/search/issues?q=" + encodeURIComponent(q) + "&per_page=5");
        if (response.ok) {
          const data = await response.json();
          const item = data.items.find(issue => issue.body?.includes("<!-- " + marker + " -->"));
          if (item) return this.posted(input.id,item.number);
        }
        // GitHub may have created the issue before a connection broke. Never issue a second POST for this ID.
        return pending();
      }
      // Indented plain text prevents submitted Markdown from pinging people or embedding remote media.
      const body = "Submitted through the Portage website.\n\n" + input.detail.split("\n").map(line => "    " + line).join("\n") + "\n\n<!-- " + marker + " -->";
      const response = await this.github("/repos/" + repo + "/issues", { method:"POST", body:JSON.stringify({ title:input.title.replace(/@/g,"＠"), body, labels:[input.kind] }) });
      if (response.status === 201) return this.posted(input.id,(await response.json()).number);
      if ([401,403,404,410,422,429].includes(response.status)) {
        this.sql.exec("DELETE FROM submissions WHERE id=?",input.id);
        return json(503, { error:"GitHub could not accept this message. Try again later or use the issue board below." });
      }
    } catch { /* An uncertain upstream response is reconciled by its marker on retry. */ }
    return pending();
  }
  async alarm() {
    this.sql.exec("DELETE FROM submissions WHERE created<=?",Date.now()-2*86400000);
    const next = this.sql.exec("SELECT MIN(created) AS first FROM submissions").one().first;
    if (next != null) await this.state.storage.setAlarm(next+2*86400000+1000);
  }
}
