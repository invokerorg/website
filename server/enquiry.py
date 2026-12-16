#!/usr/bin/env python3
"""Enquiry endpoint for invokertech.com. Python standard library only.

POST /api/enquiry (JSON) saves the enquiry to disk, then emails every MAIL_TO address.
Unsent mail stays queued and is retried, including when SMTP is not configured yet.
Settings (see enquiry.env.example): PORT DATA_DIR MAIL_TO MAIL_FROM SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS
AUTO_REPLY=1 also sends the visitor a short receipt, at most one a day per address.
"""
import json, os, re, smtplib, sys, threading, time, uuid
from email.message import EmailMessage
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ENV = os.environ.get
PORT = int(ENV("PORT", "8210"))
DATA = Path(ENV("DATA_DIR", "/var/lib/invoker-enquiry"))
QUEUE, SENT = DATA / "queue", DATA / "sent"
MAIL_TO = [a.strip() for a in ENV("MAIL_TO", "").split(",") if a.strip()]
USER, PASSWORD = ENV("SMTP_USER", ""), ENV("SMTP_PASS", "")
KINDS = {
         "AI agent brief", "Agencies and IT firms brief", "Blockchain prototype brief",
         "Clinics and aesthetics brief", "Collective introduction", "Demo request",
         "Embedded engineer brief", "Food and manufacturing brief", "General enquiry",
         "IT partner opportunity brief", "Landing page brief", "Lead generation brief",
         "Product build brief", "Product team brief", "Referral introduction",
         "Small-business project brief", "Startups and product companies brief", "Technical project brief",
         "Technology lead brief", "Trade, export and distribution brief", "Travel, retreats and wellness brief",
         "Updates signup"}
EMAIL = re.compile(r"[^@\s<>,;:\"]+@[^@\s<>,;:\"]+\.[^@\s<>,;:\"]+")
KEEP_SENT_DAYS = 90
hits, acked, lock, wake = {}, {}, threading.Lock(), threading.Event()


def limited(ip):
    now = time.time()
    with lock:
        for key in [k for k, v in hits.items() if v[-1] < now - 3600]:
            del hits[key]
        blocked = False
        for key, limit in ((ip, 6), ("all", 200)):
            recent = [t for t in hits.get(key, []) if t > now - 3600]
            blocked |= len(recent) >= limit
            hits[key] = recent[-limit:] + [now]
        return blocked


def save(path, rec):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(rec, ensure_ascii=False))
    tmp.replace(path)


def acknowledge(s, rec):
    """One short receipt. It never repeats what the form contained, so it cannot be used to send someone else's words."""
    body = ("Thank you for joining Invoker updates. We will write about once a month.\n\n"
            "If you did not ask for this, reply \"remove\" and we will take you off the list.\n"
            if rec["kind"] == "Updates signup" else
            "Thank you for writing to Invoker. We have your message, and a person will read it and reply.\n\n"
            "To add something, reply to this email. If you did not write to us, you can ignore it.\n")
    m = EmailMessage()
    m["Subject"] = "You are on the Invoker updates list" if rec["kind"] == "Updates signup" else "We have your message"
    m["From"], m["To"] = f"Invoker <{ENV('MAIL_FROM') or USER}>", rec["contact"]
    m["Auto-Submitted"] = "auto-replied"
    m.set_content(body + "\nInvoker Technologies\nhttps://invokertech.com\n")
    try:
        s.send_message(m)
    except (smtplib.SMTPException, OSError) as e:
        print("receipt not sent", rec["id"], type(e).__name__, flush=True)


def first_today(address):
    with lock:
        now = time.time()
        for key in [k for k, v in acked.items() if v < now - 86400]:
            del acked[key]
        fresh = address not in acked and len(acked) < 100
        if fresh:
            acked[address] = now
        return fresh


def deliver(path):
    rec = json.loads(path.read_text())
    port = int(ENV("SMTP_PORT", "465"))
    connect = smtplib.SMTP_SSL if port == 465 else smtplib.SMTP
    with connect(ENV("SMTP_HOST", "smtp.mx.cloudflare.net"), port, timeout=20) as s:
        if ENV("SMTP_TLS", "1") == "1":
            if port != 465:
                s.starttls()
            s.login(USER, PASSWORD)
        for to in list(rec["pending"]):  # one message each, so one bad address cannot block the other
            m = EmailMessage()
            m["Subject"] = " ".join(f"{rec['kind']}: {rec['organization'] or rec['name']}".split())
            m["From"], m["To"] = ENV("MAIL_FROM") or USER, to
            if EMAIL.fullmatch(rec["contact"]):
                m["Reply-To"] = rec["contact"]
            m.set_content(f"{rec['brief']}\n\nCame from: {rec.get('source') or 'direct or unknown'}\nReceived: {rec['at']}\nReference: {rec['id']}\n")
            try:
                s.send_message(m)
            except smtplib.SMTPRecipientsRefused:
                print("recipient refused; will retry", rec["id"], flush=True)
                continue
            rec["pending"].remove(to)
            save(path, rec)
        if rec.pop("ack", False):  # removed first, so a failure can never cause repeat emails
            save(path, rec)
            acknowledge(s, rec)
    if not rec["pending"]:
        path.replace(SENT / path.name)


def mailer():
    while True:
        if USER and PASSWORD and MAIL_TO:
            for path in sorted(QUEUE.glob("*.json")):
                try:
                    deliver(path)
                except Exception as e:
                    print("mail failed; will retry:", type(e).__name__, flush=True)
        for old in SENT.glob("*.json"):
            if old.stat().st_mtime < time.time() - KEEP_SENT_DAYS * 86400:
                old.unlink()
        wake.wait(300)
        wake.clear()


class Handler(BaseHTTPRequestHandler):
    timeout = 15

    def reply(self, code, ok):
        body = json.dumps({"ok": ok}).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self.reply(*((200, True) if self.path == "/api/health" else (404, False)))

    def do_POST(self):
        if self.path != "/api/enquiry":
            return self.reply(404, False)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 20000 or "application/json" not in self.headers.get("Content-Type", ""):
                raise ValueError
            d = json.loads(self.rfile.read(size))
            rec = {k: str(d.get(k) or "").replace("\x00", "").strip()[:n]
                   for k, n in {"kind": 60, "name": 120, "contact": 200, "organization": 160, "source": 240, "brief": 12000}.items()}
        except (ValueError, AttributeError):
            return self.reply(400, False)
        if d.get("website"):  # hidden field, filled only by bots
            return self.reply(200, True)
        if rec["kind"] not in KINDS or not (rec["name"] and rec["contact"] and rec["brief"]):
            return self.reply(400, False)
        if limited(self.headers.get("CF-Connecting-IP") or self.client_address[0]):
            return self.reply(429, False)
        rec.update(id=uuid.uuid4().hex[:10], at=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), pending=MAIL_TO)
        if ENV("AUTO_REPLY") == "1" and EMAIL.fullmatch(rec["contact"]) and first_today(rec["contact"].lower()):
            rec["ack"] = True
        try:
            save(QUEUE / f"{int(time.time())}-{rec['id']}.json", rec)
        except OSError as e:
            print("save failed:", type(e).__name__, flush=True)
            return self.reply(500, False)
        wake.set()
        self.reply(200, True)

    def log_message(self, *args):  # no visitor details in logs
        pass


if __name__ == "__main__":
    if not MAIL_TO:
        sys.exit("MAIL_TO is required")
    for folder in (QUEUE, SENT):
        folder.mkdir(parents=True, exist_ok=True)
    threading.Thread(target=mailer, daemon=True).start()
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
