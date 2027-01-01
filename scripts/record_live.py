#!/usr/bin/env python3
"""Record the TRTC LiveBoard for a while (run by hand from GitHub Actions, never on a schedule).

Used to measure real run times between stations and how far TDX countdowns are off, per line and direction.
One call a minute for the whole network. Writes data/live/<start>.json.gz:
  {"t0": epoch s, "calls": n, "bytes": n, "reads": [[seconds since t0, [[station, destination, minutes, src seconds since t0], ...]], ...]}
Rows that did not change since the previous read are left out.
Usage: record_live.py MINUTES [START_HH:MM Taiwan time]
"""
import gzip, json, os, sys, time, urllib.error, urllib.request
from datetime import datetime, timedelta

sys.path.insert(0, os.path.dirname(__file__))
from update_data import OUT, TW, UA, tdx_token  # noqa: E402

URL = "https://tdx.transportdata.tw/api/basic/v2/Rail/Metro/LiveBoard/TRTC?$format=JSON"
MAX_MINUTES = 60


def main():
    minutes = min(int(sys.argv[1]), MAX_MINUTES)
    if len(sys.argv) > 2 and sys.argv[2]:
        h, m = map(int, sys.argv[2].split(":"))
        now = datetime.now(TW)
        wait = (now.replace(hour=h, minute=m, second=0, microsecond=0) - now).total_seconds()
        if wait > 0:
            print(f"等 {wait:.0f} 秒", flush=True)
            time.sleep(wait)
    head = {**UA, "Authorization": "Bearer " + tdx_token()}
    t0, reads, seen, bad, calls, size = int(time.time()), [], {}, 0, 0, 0
    end = t0 + minutes * 60
    while time.time() < end and bad < 3:
        began = time.time()
        try:
            calls += 1
            with urllib.request.urlopen(urllib.request.Request(URL, headers=head), timeout=30) as r:
                body = r.read()
            size += len(body)
            rows = json.loads(body)
            bad, new = 0, []
            for x in rows:
                if x.get("EstimateTime") is None or not x.get("SrcUpdateTime"):
                    continue
                src = int(datetime.fromisoformat(x["SrcUpdateTime"]).timestamp()) - t0
                k, v = (x["StationID"], x.get("DestinationStationID") or ""), (x["EstimateTime"], src)
                if seen.get(k) != v:
                    seen[k] = v
                    new.append([*k, *v])
            reads.append([round(time.time() - t0, 1), new])
        except urllib.error.HTTPError as e:
            bad += 1  # 額度是跟手機共用的，連續三次被拒就停
            print("HTTP", e.code, flush=True)
        except Exception as e:  # noqa: BLE001
            print("錯誤", type(e).__name__, flush=True)
        time.sleep(max(1, 60 - (time.time() - began)))
    n = sum(len(r[1]) for r in reads)
    print(f"呼叫 {calls} 次，{len(reads)} 次成功，{n} 筆")
    if not n:
        sys.exit(1)
    d = os.path.join(OUT, "live")
    os.makedirs(d, exist_ok=True)
    name = datetime.fromtimestamp(t0, TW).strftime("%Y%m%d-%H%M") + ".json.gz"
    with gzip.open(os.path.join(d, name), "wt", encoding="utf-8") as f:
        json.dump({"t0": t0, "calls": calls, "bytes": size, "reads": reads}, f, separators=(",", ":"))


if __name__ == "__main__":
    main()
