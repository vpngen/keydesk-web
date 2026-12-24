#!/usr/bin/env python3
"""Offline stand-in for a brigade keydesk, enough for the regular layout.

Serves the handful of endpoints the free/VIP cabinet calls and issues an
unsigned-looking JWT whose claims the frontend decodes client side. Used to
look at partner skins locally without a stage keydesk:

    python3 dev/mock-keydesk.py --country kg        # 127.0.0.1:8090
    npx vite --mode mock                             # reads .env.mock.local

Adding and deleting keys answer 501 on purpose, which doubles as a check of the
themed error dialog.
"""
import argparse
import base64
import json
import time
import uuid
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

NOW = datetime.now(timezone.utc)


def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def make_token(country: str, vip: bool, pro: bool = False, pro_state: str = "") -> str:
    header = {"alg": "ES256", "typ": "JWT", "kid": "mock"}
    now = int(time.time())
    payload = {
        "iss": "mock-keydesk",
        "sub": "0b131356-0000-4000-8000-000000000000",
        "aud": ["keydesk"],
        "exp": now + 3600,
        "nbf": now - 60,
        "iat": now - 60,
        "jti": str(uuid.uuid4()),
        "external_ip": "127.0.0.1",
        "vip": vip,
        "pro": pro,
    }
    # PRO claims of keydesk feature/pro-tier: pro = features on, pro_state the
    # subscription state, pro_until the end of the period (trial: 14 days).
    if pro_state:
        payload["pro_state"] = pro_state
        payload["pro"] = pro_state in ("trial", "paid")
        if pro_state != "paid":
            # trial: started five days ago, nine left (so the invoice estimate has accrued days to show)
            payload["pro_until"] = (NOW + timedelta(days=9 if pro_state == "trial" else -2)).strftime("%Y-%m-%dT%H:%M:%SZ")
    if vip:
        payload["vip_url"] = f"http://127.0.0.1:{Handler.port}/vip"
    payload["country"] = country or "ru"
    return ".".join([
        b64url(json.dumps(header).encode()),
        b64url(json.dumps(payload).encode()),
        b64url(b"mock-signature"),
    ])


def user(name, status, hours_ago, person, desc, link, quota=100.0, sold=0, label="", note=""):
    return {
        "ProLabel": label,
        "ProNote": note,
        "SoldForCents": sold,
        "ProConfigs": {"vless": "vless://mock@127.0.0.1:443#" + name, "link": "https://vpn.works/c/mock-" + str(abs(hash(name)) % 100000)},
        "Blocked": status == "black",
        "UserID": str(uuid.uuid5(uuid.NAMESPACE_URL, name)),
        "UserName": name,
        "Status": status,
        "CreatedAt": (NOW - timedelta(days=90)).isoformat(),
        "LastVisitHour": (NOW - timedelta(hours=hours_ago)).isoformat() if hours_ago is not None else None,
        "MonthlyQuotaRemainingGB": quota,
        "PersonName": person,
        "PersonDesc": desc,
        "PersonDescLink": link,
    }


WIKI = "https://ru.wikipedia.org/wiki/"
NETWORK_LABELS = {}
# PRO keys "issued" by the keydesk button during this run (POST /pro/network-keys).
# Each carries ready_at: with --issue-delay the key shows up in the list only after that
# moment and the POST answers 202 queued, like the real spool -> ministry -> partner path.
NETWORK_ISSUED = []
# PRO keys switched off from the keydesk during this run (DELETE /pro/network-keys/<id>):
# id -> {"at": datetime, "key": the key as it was}. Listed as going for REVOKE_LINGER
# seconds, then dropped as the partner would; the invoice still bills the lived days.
NETWORK_REVOKED = {}
REVOKE_LINGER = 8
ISSUE_DELAY = 0

PRO_PRICES = {"subscription_cents": 2000, "first_month_cents": 1000, "extra_basic_cents": 200, "extra_unlim_cents": 400, "included_keys": 3, "currency": "EUR"}
TRIAL_MAX = 20  # extra keys of one kind a trial may hold (PRO_TRIAL_MAX_BASIC / _UNLIM on the node and the ministry)


def _iso(d):
    return d.strftime("%Y-%m-%dT%H:%M:%SZ")


def network_keys():
    """The partner's PRO goods as the node serves them: two Basic taken three
    days ago, one Unlim without an expiry, one Unlim taken ten days ago; the
    newest Basic is the one billed on top."""
    keys = [
        {"id": "mock-network-1", "kind": "basic", "product_id": "6483dac0-72a3-43b5-9e9b-85e55ed19bdb", "expires_at": _iso(NOW + timedelta(days=27)),
         "content": "https://s3.amazonaws.com/storage-current/g19n.html?search=mocknetworkkey1"},
        {"id": "mock-network-2", "kind": "basic", "product_id": "6483dac0-72a3-43b5-9e9b-85e55ed19bdb", "expires_at": _iso(NOW + timedelta(days=27)),
         "content": "https://s3.amazonaws.com/storage-current/g19n.html?search=mocknetworkkey2"},
        {"id": "mock-network-3", "kind": "unlim", "product_id": "fb920f9a-c967-42dd-a452-7d7f568b4eea",
         "content": "https://s3.amazonaws.com/storage-current/g19n.html?search=mocknetworkkey3"},
        {"id": "mock-network-4", "kind": "unlim", "product_id": "fb920f9a-c967-42dd-a452-7d7f568b4eea", "expires_at": _iso(NOW + timedelta(days=20)),
         "content": "https://s3.amazonaws.com/storage-current/g19n.html?search=mocknetworkkey4"},
        # the partner's own key of the VIP subscription (kind vip): listed read-only, outside caps and the invoice
        {"id": "mock-network-vip-1", "kind": "vip", "product_id": "fafe1be0-79c8-4c1c-8351-a4c3947e5e50", "expires_at": _iso(NOW + timedelta(days=12)),
         "content": "https://s3.amazonaws.com/storage-current/g19n.html?search=mockvipkey1"},
    ]
    now = datetime.now(timezone.utc)
    # ready_at is bookkeeping only: never in the answer (datetime is not JSON)
    keys.extend({f: v for f, v in k.items() if f != "ready_at"} for k in NETWORK_ISSUED if k.get("ready_at") is None or k["ready_at"] <= now)
    keys = [k for k in keys if k["id"] not in NETWORK_REVOKED or (now - NETWORK_REVOKED[k["id"]]["at"]).total_seconds() < REVOKE_LINGER]
    for k in keys:
        k["label"] = NETWORK_LABELS.get(k["id"], {}).get("label", "")
        k["sold_for_cents"] = NETWORK_LABELS.get(k["id"], {}).get("sold_for_cents", 0)
        if k["id"] in NETWORK_REVOKED:
            k["revoke_requested_at"] = _iso(NETWORK_REVOKED[k["id"]]["at"])
    return keys


def network_keys_for_invoice():
    """The listed keys plus the switched-off ones the partner already dropped
    (keydesk/proinvoice.go takes those from the node's meta): each with its
    switch-off time, so the estimate bills them up to that day."""
    keys = [k for k in network_keys() if k["kind"] != "vip"]  # the partner's VIP keys are not billed here
    listed = {k["id"] for k in keys}
    for kid, rev in NETWORK_REVOKED.items():
        if kid not in listed:
            k = dict(rev["key"])
            k["revoke_requested_at"] = _iso(rev["at"])
            keys.append(k)
    return keys


def invoices(state):
    """Mirror of keydesk/proinvoice.go on the mock's data: the subscription line
    (first month in trial) plus the keys beyond the included three, each for
    the days it lives inside the period out of the days of the month."""
    to = NOW + timedelta(days=9 if state == "trial" else 30)  # trial: same pro_until as the status claim
    frm = to - timedelta(days=14) if state == "trial" else to - timedelta(days=30)
    month_days = 30
    if state == "trial":
        lines = [{"kind": "subscription", "variant": "first_month", "amount_cents": PRO_PRICES["first_month_cents"], "accrued_cents": 0}]
    else:
        lines = [{"kind": "subscription", "variant": "month", "amount_cents": PRO_PRICES["subscription_cents"], "accrued_cents": 0}]
    lives = []
    for k in network_keys_for_invoice():
        exp = datetime.strptime(k["expires_at"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc) if k.get("expires_at") else None
        lives.append((exp is not None, exp - timedelta(days=30) if exp else None, exp, k))
    lives.sort(key=lambda x: (x[0], x[1] or NOW, x[3]["id"]))
    extra = 0
    for known, issue, exp, k in lives[PRO_PRICES["included_keys"]:]:
        ceil_days = lambda delta: max(0, -(-delta.total_seconds() // 86400))
        ended = datetime.strptime(k["revoke_requested_at"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc) if k.get("revoke_requested_at") else None
        days, so_far = month_days, ceil_days(NOW - frm)
        start, end = frm, to
        if known:
            start, end = max(issue, frm), min(exp, to)
        if ended is not None and ended < end:
            end = ended
        if known or ended is not None:
            days = min(month_days, ceil_days(end - start))
            so_far = ceil_days(min(end, NOW) - start)
        if days <= 0:
            continue
        so_far = min(so_far, days)
        cents = PRO_PRICES["extra_unlim_cents"] if k["kind"] == "unlim" else PRO_PRICES["extra_basic_cents"]
        if state == "trial":
            cents = 0  # decision 39: extra keys are free in the trial
        price = lambda d: cents if d >= month_days else round(cents * d / month_days)
        line = {"kind": "key", "variant": k["kind"], "key_id": k["id"], "label": k.get("label", ""), "days": int(days), "period_days": month_days,
                "amount_cents": int(price(days)), "accrued_days": int(so_far), "accrued_cents": int(price(so_far))}
        if ended is not None:
            line["ended_at"] = _iso(ended)
        if state == "trial":
            line["free"] = True
        lines.append(line)
        extra += 1
    return {
        "preliminary": True,
        "keys_known": True,
        "prices": PRO_PRICES,
        "next": {"state": state, "date": _iso(to), "period_from": _iso(frm), "period_to": _iso(to), "lines": lines,
                 "total_cents": sum(l["amount_cents"] for l in lines), "included_keys": PRO_PRICES["included_keys"], "extra_keys": extra,
                 "accrued_at": _iso(NOW), "accrued_cents": sum(l.get("accrued_cents", 0) for l in lines)},
        "history": [],
    }
USERS = [
    user("тест # 1234", "green", 1, "Чингиз Айтматов", "Писатель.", WIKI + "Айтматов,_Чингиз_Торекулович"),
    user("Хитрый Илбирс", "green", 3, "Снежный барс", "Илбирс - снежный барс.", WIKI + "Ирбис"),
    user("233 Соответствующий Сатьяртхи", "green", 12, "Кайлаш Сатьяртхи", "Лауреат Нобелевской премии мира.", WIKI + "Сатьяртхи,_Кайлаш"),
    user("Быстрый Кулан", "green", 26, "Кулан", "Дикий осёл.", WIKI + "Кулан", sold=500, label="Сосед, роутер", note="Платит раз в месяц."),
    user("Тихий Беркут", "yellow", 50, "Беркут", "Орёл.", WIKI + "Беркут"),
    user("Смелый Архар", "grey", 800, "Архар", "Горный баран.", WIKI + "Архар"),
    user("Мудрый Улар", "black", None, "Улар", "Горная индейка.", WIKI + "Улары"),
    user("Ловкий Сурок", "red", 5, "Сурок", "Сурок Мензбира.", WIKI + "Сурок_Мензбира", quota=0.0),
    user("Зоркий Сапсан", "green", 12, "Сапсан", "Сокол.", WIKI + "Сапсан", sold=700, label="Мастерская"),
    user("Добрый Марал", "green", 7, "Марал", "Благородный олень.", WIKI + "Марал"),
    user("Шустрый Козерог", "yellow", 30, "Козерог", "Сибирский горный козёл.", WIKI + "Сибирский_горный_козёл"),
]


def stats():
    active = [3, 4, 4, 6, 7, 9, 9, 10, 11, 12, 12, 8]
    total = [4, 5, 6, 7, 8, 10, 10, 11, 12, 12, 13, 13]
    traffic = [120.5, 150.2, 180.0, 210.4, 260.1, 320.9, 380.0, 420.3, 470.2, 510.8, 542.0, 160.3]
    month = (NOW.month % 12)  # chart expects 12 months ending with the current one
    months = [((month + i) % 12) + 1 for i in range(1, 13)]
    return {
        "ActiveUsers": [{"Month": m, "Value": v} for m, v in zip(months, active)],
        "TotalUsers": [{"Month": m, "Value": v} for m, v in zip(months, total)],
        "TotalTrafficGB": [{"Month": m, "Value": v} for m, v in zip(months, traffic)],
        "FreeSlots": 240,
        "TotalSlots": 250,
    }


def analytics():
    """GET /pro/analytics in the shape of keydesk feature/pro-tier (PRO_STATE_TRIAL.md 6.1)."""
    paying = [u for u in USERS[1:] if u["SoldForCents"] > 0 and not u["Blocked"]]
    cents = sum(u["SoldForCents"] for u in paying)
    month = NOW.replace(day=1)
    months = []
    for i in range(5, -1, -1):
        m = (month.month - i - 1) % 12 + 1
        y = month.year - ((i + 12 - month.month) // 12 if m > month.month else 0)
        months.append({"Month": f"{y:04d}-{m:02d}", "Available": i < 3, "Reconstructed": i == 2, "ExpectedCents": cents if i == 0 else max(0, cents - 300 * i)})
    return {
        "Period": {"Start": month.strftime("%Y-%m-%dT%H:%M:%S.000Z"), "End": (month + timedelta(days=31)).replace(day=1).strftime("%Y-%m-%dT%H:%M:%S.000Z"), "Index": 1},
        "Economics": {"ExpectedRevenueCents": cents},
        "PaidUsers": {"Active": len(paying), "New": 1, "StoppedPaying": 0, "NetGrowth": 1, "AverageSellingCents": cents // len(paying) if paying else 0},
        "Renewals": {"Status": "final", "Eligible": 2, "Renewed": 2, "RatePct": 100, "ChangePp": 0, "Good": True},
        "Recommendations": {"NotRenewed": {"Count": 0, "IDs": []}, "InactivePaid": {"Count": 1, "IDs": [USERS[3]["UserID"]]}},
        "Thresholds": {"InactiveDays": 14, "GoodRenewalPct": 75},
        "Months": months,
    }


class Handler(BaseHTTPRequestHandler):
    country = "ru"
    vip = False
    pro = False
    pro_state = ""
    port = 8090

    def _cors(self):
        origin = self.headers.get("Origin", "*")
        self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type, Accept")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
        self.send_header("Vary", "Origin")

    def _json(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code)
        self._cors()
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/user":
            return self._json(200, USERS)
        if path == "/users/stats":
            return self._json(200, stats())
        if path == "/messages":
            return self._json(200, {"messages": [], "total": 0})
        if path == "/pro/analytics":
            return self._json(200, analytics())
        if path == "/pro/network-keys":
            # keydesk GET /pro/network-keys: the node's view of the partner's PRO goods
            if self.pro_state not in ("trial", "paid"):
                return self._json(403, {"message": "network keys are a PRO feature"})
            return self._json(200, {"keys": network_keys()})
        if path == "/pro/invoices":
            # keydesk GET /pro/invoices: the node's preliminary estimate of the next invoice
            if self.pro_state not in ("trial", "paid"):
                return self._json(403, {"message": "invoices are a PRO feature"})
            return self._json(200, invoices(self.pro_state))
        return self._json(404, {"message": f"mock: no route for GET {path}"})

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(n) if n else b""
        try:
            return json.loads(raw.decode() or "{}")
        except ValueError:
            return {}

    def do_PATCH(self):
        path = self.path.split("?", 1)[0]
        parts = path.strip("/").split("/")
        if len(parts) == 3 and parts[0] == "user":
            uid, action = parts[1], parts[2]
            body = self._body()
            for u in USERS:
                if u["UserID"] != uid:
                    continue
                if action == "pro":
                    if "Label" in body:
                        u["ProLabel"] = body["Label"]
                    if "Note" in body:
                        u["ProNote"] = body["Note"]
                    if "SoldForCents" in body:
                        u["SoldForCents"] = int(body["SoldForCents"])
                    return self._json(200, u)
                if action in ("block", "unblock"):
                    u["Blocked"] = action == "block"
                    return self._json(200, u)
            return self._json(404, {"message": "mock: no such user"})
        if len(parts) == 3 and parts[0] == "pro" and parts[1] == "network-keys":
            if any(k["id"] == parts[2] and k["kind"] == "vip" for k in network_keys()):
                return self._json(409, {"message": "a VIP key is the partner's, it cannot be annotated here"})
            body = self._body()
            cur = NETWORK_LABELS.setdefault(parts[2], {})
            if "label" in body:
                cur["label"] = str(body.get("label", "")).strip()[:60]
            if "sold_for_cents" in body:
                cur["sold_for_cents"] = max(0, int(body.get("sold_for_cents") or 0))
            if not cur.get("label") and not cur.get("sold_for_cents"):
                NETWORK_LABELS.pop(parts[2], None)
            return self._json(200, {"id": parts[2], "label": cur.get("label", ""), "sold_for_cents": cur.get("sold_for_cents", 0)})
        return self._json(404, {"message": f"mock: no route for PATCH {path}"})

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        if path == "/token":
            return self._json(201, {"Token": make_token(self.country, self.vip, self.pro, self.pro_state)})
        if path == "/vip":
            return self._json(200, {"data": [{"user_id": "vip-demo-1", "good_content": "http://127.0.0.1:8090/vgc://demo-vip-key"}]})
        if path.startswith("/messages/") and path.endswith("/read"):
            return self._json(200, {})
        if path == "/pro/network-keys":
            # keydesk POST /pro/network-keys {kind}: the node asks the ministry through its
            # issuer helper and passes the ministry's answer through (PRO_STATE_TRIAL.md 10)
            if self.pro_state not in ("trial", "paid"):
                return self._json(403, {"code": 403, "status": "not_pro"})
            length = int(self.headers.get("Content-Length") or 0)
            try:
                body = json.loads(self.rfile.read(length) or b"{}")
            except ValueError:
                body = {}
            kind = body.get("kind")
            if kind not in ("basic", "unlim"):
                return self._json(400, {"code": 400, "status": "bad_args", "message": "kind must be basic or unlim"})
            if self.pro_state == "trial":
                # decision 39: free in the trial within TRIAL_MAX per kind beyond the included three Unlim
                active = sum(1 for k in network_keys() if k["kind"] == kind)
                extra = max(0, active - (3 if kind == "unlim" else 0))
                if extra >= TRIAL_MAX:
                    return self._json(423, {"code": 423, "status": "cap_reached", "kind": kind, "active": active, "max": TRIAL_MAX,
                                            "message": f"a trial may hold {TRIAL_MAX} extra {kind} keys, this brigade has {extra}"})
            n = 5 + len(NETWORK_ISSUED)
            product = "6483dac0-72a3-43b5-9e9b-85e55ed19bdb" if kind == "basic" else "fb920f9a-c967-42dd-a452-7d7f568b4eea"
            ready_at = datetime.now(timezone.utc) + timedelta(seconds=ISSUE_DELAY)
            NETWORK_ISSUED.append({"id": f"mock-network-{n}", "kind": kind, "product_id": product, "expires_at": _iso(NOW + timedelta(days=30)),
                                   "content": f"https://s3.amazonaws.com/storage-current/g19n.html?search=mocknetworkkey{n}", "ready_at": ready_at})
            if ISSUE_DELAY > 0:
                return self._json(202, {"code": 202, "status": "queued", "kind": kind, "message": "queued for the ministry"})
            return self._json(200, {"code": 200, "status": "issued", "kind": kind, "key_name": f"VPN_{n}_1", "stored": True, "active": 4 + len(NETWORK_ISSUED)})
        if path == "/user":
            n = len(USERS)
            u = user(f"Новый Ключ {n}", "black", None, "", "", "")
            u["Blocked"] = False
            u["CreatedAt"] = NOW.isoformat()
            USERS.append(u)
            return self._json(201, u)
        return self._json(404, {"message": f"mock: no route for POST {path}"})

    def do_DELETE(self):
        path = self.path.split("?", 1)[0]
        parts = path.strip("/").split("/")
        if len(parts) == 2 and parts[0] == "user":
            before = len(USERS)
            USERS[:] = [u for u in USERS if u["UserID"] != parts[1]]
            return self._json(204 if len(USERS) < before else 404, {})
        if len(parts) == 3 and parts[0] == "pro" and parts[1] == "network-keys":
            # keydesk DELETE /pro/network-keys/<id>: the brigadier switches a PRO key off (decision 39);
            # the node queues it for the ministry (202) and lists the key as going for a few seconds
            if self.pro_state not in ("trial", "paid"):
                return self._json(403, {"status": "not_pro", "message": "PRO keys are a PRO feature"})
            key = next((k for k in network_keys() if k["id"] == parts[2]), None)
            if key is None:
                return self._json(404, {"status": "not_found", "message": "no such key of this brigade"})
            if key["kind"] == "vip":
                return self._json(409, {"code": 409, "status": "vip_key", "kind": "vip", "message": "a VIP key is the partner's, it is not switched off from the keydesk"})
            NETWORK_REVOKED.setdefault(parts[2], {"at": datetime.now(timezone.utc), "key": {f: v for f, v in key.items() if f not in ("label", "sold_for_cents", "revoke_requested_at")}})
            return self._json(202, {"code": 202, "status": "queued", "kind": key["kind"], "message": "switch-off queued for the ministry"})
        return self._json(404, {"message": f"mock: no route for DELETE {path}"})

    def log_message(self, fmt, *args):
        print(f"{self.command} {self.path} -> {args[1] if len(args) > 1 else ''}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--country", default="ru", help="value of the `country` claim: ru (default look) or kg")
    parser.add_argument("--vip", action="store_true", help="issue a VIP token")
    parser.add_argument("--pro", action="store_true", help="issue a PRO token (country must still win)")
    parser.add_argument("--pro-state", default="", choices=["", "trial", "paid", "expired", "cancelled"],
                        help="PRO claims of keydesk feature/pro-tier: pro_state (+ pro_until); trial/paid also set pro=true")
    parser.add_argument("--port", type=int, default=8090)
    parser.add_argument("--issue-delay", type=int, default=0,
                        help="seconds before a PRO key requested with POST /pro/network-keys appears in the list (0 = at once, >0 answers 202 queued)")
    args = parser.parse_args()
    global ISSUE_DELAY
    ISSUE_DELAY = max(0, args.issue_delay)

    Handler.country = args.country
    Handler.vip = args.vip
    Handler.pro = args.pro
    Handler.pro_state = args.pro_state
    Handler.port = args.port
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    print(f"mock keydesk on http://127.0.0.1:{args.port} country={args.country!r} vip={args.vip}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
