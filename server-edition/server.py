#!/usr/bin/env python3
"""Core shed register: self-hosted server. Python 3.9+, standard library only."""
import argparse, getpass, hashlib, hmac, json, re, secrets, sqlite3, ssl, sys, time
from datetime import datetime, timezone
from http.cookies import SimpleCookie
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DB = ROOT / "data" / "coreshed.db"
ROLES = {"viewer": 0, "editor": 1, "admin": 2}
COLLECTIONS = {"holes": 1, "chunks": 1, "inspections": 1, "racks": 2, "stores": 1}  # minimum role to write
STATIC = {"/": ("index.html", "text/html"), "/app.js": ("app.js", "text/javascript"),
          "/shim.js": ("shim.js", "text/javascript"), "/login.js": ("login.js", "text/javascript"),
          "/qr.js": ("qr.js", "text/javascript")}
ID_RE = re.compile(r"^[A-Za-z0-9_~.-]{1,100}$")
SESSION_HOURS, MAX_BODY = 10, 256 * 1024
FAILS = {}

def connect():
    DB.parent.mkdir(exist_ok=True)
    c = sqlite3.connect(DB, timeout=15)
    c.executescript("""
    CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY, salt BLOB, hash BLOB, role TEXT);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, name TEXT, expires REAL);
    CREATE TABLE IF NOT EXISTS docs(col TEXT, id TEXT, body TEXT, PRIMARY KEY(col,id));
    CREATE TABLE IF NOT EXISTS audit(n INTEGER PRIMARY KEY, at TEXT, name TEXT, col TEXT, id TEXT, patch TEXT);
    CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'append only'); END;
    CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'append only'); END;
    """)
    return c

def pw_hash(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 600_000)

def now():
    return datetime.now(timezone.utc).isoformat()

def merge(old, patch):
    out = dict(old)
    for k, v in patch.items():
        out[k] = merge(out[k], v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
    return out

NUMBERS = {"from", "to", "rec", "rqd", "level", "slot", "no", "levels", "slots", "maxKg", "weight", "packs", "east", "north", "rl", "az", "dip", "planned"}
PERMANENT = {"Moved to another store", "Disposed under approval"}

def flat(d):
    """A record of plain values, with numbers where numbers belong."""
    if not isinstance(d, dict):
        return False
    for k, v in d.items():
        if k in NUMBERS:
            if not (v is None or (isinstance(v, (int, float)) and not isinstance(v, bool))):
                return False
        elif not (v is None or isinstance(v, (bool, int, float)) or (isinstance(v, str) and len(v) <= 2000)):
            return False
    return True

def valid(col, body):
    if col == "stores":
        log = body.get("log", {})
        return isinstance(log, dict) and all(flat(x) for x in log.values()) and flat({k: v for k, v in body.items() if k != "log"})
    if col != "chunks":
        return flat(body)
    trays = body.get("trays")
    if set(body) - {"hole", "trays"} or not isinstance(trays, dict) or not isinstance(body.get("hole", ""), str):
        return False
    for tray in trays.values():
        if not isinstance(tray, dict) or not flat({k: v for k, v in tray.items() if k not in ("log", "samples", "stages", "loan")}):
            return False
        for key in ("log", "samples"):
            if key in tray and not isinstance(tray[key], dict):
                return False
        if not all(flat(x) for x in tray.get("log", {}).values()):
            return False
        for sample in tray.get("samples", {}).values():
            if not isinstance(sample, dict) or not flat({k: v for k, v in sample.items() if k != "results"}):
                return False
            lines = sample.get("results", {})
            if not isinstance(lines, dict) or not all(flat(x) for x in lines.values()):
                return False
        if "stages" in tray and not (isinstance(tray["stages"], dict) and all(x is None or flat(x) for x in tray["stages"].values())):
            return False
        if tray.get("loan") is not None and not flat(tray["loan"]):
            return False
    return True

def refusal(c, doc_id, old, patch, role):
    """Rules that must hold even when two people save at once."""
    others = [(i, k, t) for i, b in c.execute("SELECT id,body FROM docs WHERE col='chunks'")
              for k, t in json.loads(b).get("trays", {}).items() if not t.get("void")]
    for key, p in patch["trays"].items():
        was = (old.get("trays") or {}).get(key)
        new = merge(was or {}, p)
        if was and not was.get("void") and "received" in p:
            return 409, "that tray number is already registered."
        if role != "admin" and (p.get("void") or (p.get("loan") or {}).get("reason") in PERMANENT):
            return 403, ""
        if p.get("rack") or p.get("level") or p.get("slot"):
            spot = (new.get("rack"), new.get("level"), new.get("slot"))
            if spot[0] and any((t.get("rack"), t.get("level"), t.get("slot")) == spot and (i, k) != (doc_id, key) for i, k, t in others):
                return 409, "that rack position was just taken."
        tags = [s.get("tag") for s in (new.get("samples") or {}).values() if not s.get("void")]
        if len(tags) != len(set(tags)):
            return 409, "that sample tag was just used. Add the sample again."
    return None

def store_refusal(c, doc_id, old, patch, role):
    if role != "admin" and (patch.get("void") or patch.get("status") == "Disposed"):
        return 403, ""
    if old.get("status") == "Disposed" and patch.get("status") not in (None, "Disposed"):
        return 409, "disposed material cannot be returned to store."
    if "code" in patch:
        for i, b in c.execute("SELECT id,body FROM docs WHERE col='stores'"):
            o = json.loads(b)
            if i != doc_id and o.get("code") == patch["code"] and not o.get("void"):
                return 409, "that code was just used. Add the item again."
    return None

def stamp_history(old, patch, user):
    """History entries are signed by the server and existing ones cannot be changed."""
    for key, tray in (patch.get("trays") or {}).items():
        if not isinstance(tray, dict) or "log" not in tray:
            continue
        seen = ((old.get("trays") or {}).get(key) or {}).get("log") or {}
        new = tray["log"] if isinstance(tray["log"], dict) else {}
        tray["log"] = {k: {**v, "by": user, "at": now()} for k, v in new.items()
                       if k not in seen and isinstance(v, dict)}

class Handler(BaseHTTPRequestHandler):
    secure = False
    timeout = 30

    def send(self, code, body=b"", ctype="application/json", headers=()):
        if not isinstance(body, bytes):
            body = json.dumps(body).encode()
        self.send_response(code)
        for k, v in (("Content-Type", ctype + "; charset=utf-8"), ("Content-Length", str(len(body))),
                     ("Cache-Control", "no-store"), ("X-Content-Type-Options", "nosniff"),
                     ("X-Frame-Options", "DENY"), ("Referrer-Policy", "no-referrer"),
                     ("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'"),
                     *headers):
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def session(self, c):
        m = SimpleCookie(self.headers.get("Cookie", "")).get("sid")
        if not m:
            return None
        return c.execute("SELECT u.name,u.role FROM sessions s JOIN users u ON u.name=s.name "
                         "WHERE s.token=? AND s.expires>?", (m.value, time.time())).fetchone()

    def do_GET(self):
        c = connect()
        try:
            user = self.session(c)
            path = self.path.split("?")[0]
            if path in STATIC:
                name, ctype = STATIC[path]
                if path == "/" and not user:
                    name = "login.html"
                return self.send(200, (ROOT / "static" / name).read_bytes(), ctype)
            if not user:
                return self.send(401, {"error": "Sign in"})
            if path == "/api/version":
                return self.send(200, {"n": c.execute("SELECT COALESCE(MAX(n),0) FROM audit").fetchone()[0]})
            if path == "/api/me":
                return self.send(200, {"name": user[0], "role": user[1]})
            col = path.removeprefix("/api/")
            if col in COLLECTIONS:
                rows = c.execute("SELECT id,body FROM docs WHERE col=?", (col,)).fetchall()
                return self.send(200, {i: json.loads(b) for i, b in rows})
            self.send(404, {"error": "Not found"})
        finally:
            c.close()

    def do_POST(self):
        # A custom header and JSON body block cross-site form posts.
        if self.headers.get("X-Core-Shed") != "1":
            return self.send(403, {"error": "Refused"})
        try:
            n = int(self.headers.get("Content-Length", 0))
            if not 0 < n <= MAX_BODY:
                return self.send(413, {"error": "Too large"})
            body = json.loads(self.rfile.read(n))
            assert isinstance(body, dict)
        except (ValueError, AssertionError):
            return self.send(400, {"error": "Bad request"})
        c = connect()
        try:
            if self.path == "/api/login":
                return self.login(c, body)
            user = self.session(c)
            if not user:
                return self.send(401, {"error": "Sign in"})
            if self.path == "/api/logout":
                with c:
                    c.execute("DELETE FROM sessions WHERE name=?", (user[0],))
                return self.send(200, {})
            parts = self.path.split("/")
            if len(parts) != 4 or parts[1] != "api" or parts[2] not in COLLECTIONS or not ID_RE.match(parts[3]):
                return self.send(404, {"error": "Not found"})
            col, doc_id = parts[2], parts[3]
            if ROLES[user[1]] < COLLECTIONS[col]:
                return self.send(403, {"error": "Your role cannot change this"})
            if not valid(col, body):
                return self.send(400, {"error": "that entry has an invalid value."})
            with c:
                c.execute("BEGIN IMMEDIATE")
                row = c.execute("SELECT body FROM docs WHERE col=? AND id=?", (col, doc_id)).fetchone()
                old = json.loads(row[0]) if row else {}
                if col == "chunks":
                    no = refusal(c, doc_id, old, body, user[1])
                    if no:
                        return self.send(no[0], {"error": no[1]})
                    stamp_history(old, body, user[0])
                if col == "stores":
                    no = store_refusal(c, doc_id, old, body, user[1])
                    if no:
                        return self.send(no[0], {"error": no[1]})
                    seen = old.get("log") or {}
                    if "log" in body:
                        body["log"] = {k: {**v, "by": user[0], "at": now()} for k, v in body["log"].items() if k not in seen}
                c.execute("INSERT OR REPLACE INTO docs VALUES(?,?,?)", (col, doc_id, json.dumps(merge(old, body))))
                c.execute("INSERT INTO audit(at,name,col,id,patch) VALUES(?,?,?,?,?)",
                          (now(), user[0], col, doc_id, json.dumps(body)))
            self.send(200, {})
        finally:
            c.close()

    def login(self, c, body):
        name, ip = str(body.get("name", "")).lower(), self.client_address[0]
        recent = [t for t in FAILS.get((ip, name), []) if time.time() - t < 900]
        if len(recent) >= 5:
            return self.send(429, {"error": "Too many attempts. Try again in 15 minutes."})
        row = c.execute("SELECT salt,hash FROM users WHERE name=?", (name,)).fetchone()
        digest = pw_hash(str(body.get("password", "")), row[0] if row else b"0" * 16)
        if not row or not hmac.compare_digest(digest, row[1]):
            FAILS[(ip, name)] = recent + [time.time()]
            return self.send(401, {"error": "Wrong name or password"})
        token = secrets.token_urlsafe(32)
        with c:
            c.execute("DELETE FROM sessions WHERE expires<?", (time.time(),))
            c.execute("INSERT INTO sessions VALUES(?,?,?)", (token, name, time.time() + SESSION_HOURS * 3600))
        flags = "; HttpOnly; SameSite=Strict; Path=/" + ("; Secure" if self.secure else "")
        self.send(200, {}, headers=[("Set-Cookie", f"sid={token}{flags}")])

def main():
    p = argparse.ArgumentParser(description=__doc__)
    s = p.add_subparsers(dest="cmd", required=True)
    r = s.add_parser("run"); r.add_argument("--host", default="127.0.0.1"); r.add_argument("--port", type=int, default=8443)
    r.add_argument("--cert"); r.add_argument("--key")
    a = s.add_parser("adduser", help="add a user or reset a password"); a.add_argument("name"); a.add_argument("--role", choices=ROLES, default="viewer")
    d = s.add_parser("deluser"); d.add_argument("name")
    b = s.add_parser("backup"); b.add_argument("file")
    x = p.parse_args()
    c = connect()
    if x.cmd == "adduser":
        pw = getpass.getpass("Password (12+ characters): ")
        if len(pw) < 12 or pw != getpass.getpass("Repeat: "):
            sys.exit("Passwords must match and be at least 12 characters.")
        salt, name = secrets.token_bytes(16), x.name.lower()
        with c:
            c.execute("INSERT OR REPLACE INTO users VALUES(?,?,?,?)", (name, salt, pw_hash(pw, salt), x.role))
            c.execute("DELETE FROM sessions WHERE name=?", (name,))
        print(f"Saved {name} as {x.role}.")
    elif x.cmd == "deluser":
        with c:
            c.execute("DELETE FROM users WHERE name=?", (x.name.lower(),))
            c.execute("DELETE FROM sessions WHERE name=?", (x.name.lower(),))
        print("Removed.")
    elif x.cmd == "backup":
        out = sqlite3.connect(x.file); c.backup(out); out.close(); print("Backup written to", x.file)
    else:
        if x.host not in ("127.0.0.1", "localhost") and not x.cert:
            sys.exit("Refusing to serve the network without HTTPS. Pass --cert and --key.")
        srv = ThreadingHTTPServer((x.host, x.port), Handler)
        if x.cert:
            ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); ctx.load_cert_chain(x.cert, x.key)
            srv.socket = ctx.wrap_socket(srv.socket, server_side=True, do_handshake_on_connect=False); Handler.secure = True
        print(f"Running on {'https' if x.cert else 'http'}://{x.host}:{x.port}")
        srv.serve_forever()

if __name__ == "__main__":
    main()
