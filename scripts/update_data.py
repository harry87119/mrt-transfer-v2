#!/usr/bin/env python3
"""Daily data refresh for the MRT transfer page (run by GitHub Actions).

Writes into data/:
  tymc.json      Taoyuan Metro official timetable (www.tymetro.com.tw), train type of every departure
  holidays.json  Government office calendar (行政院人事行政總處, via data.gov.tw dataset 14718)
  tdx/*.json, tt/*.json, fl/*.json   TDX static data, only when TDX_CLIENT_ID / TDX_CLIENT_SECRET are set
  notice.json    special operation (all-night trains, extended hours, suspensions) picked from the operators' news (TDX, same secrets)
  rail.json      TRA and THSR trains that call at two or more of the transfer stations (TDX, same secrets)
  usage.json     this month's TDX calls and bytes used by GitHub Actions (the page shows them next to the phone's own)
  meta.json      when each part was refreshed
TDX gives 3 points a month (1,500 calls = 1 point, and 150 MB = 1 point), so the metro files are refreshed once a week
and each TRA/THSR date is fetched once.
Each part is independent: a failure keeps the previous file.
"""
import csv, glob, gzip, http.cookiejar, io, json, os, re, sys, time, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone

TW = timezone(timedelta(hours=8))
OUT = os.path.join(os.path.dirname(__file__), "..", "data")
UA = {"User-Agent": "Mozilla/5.0 (compatible; daily-timetable-refresh)"}


USED = {"calls": 0, "bytes": 0}  # TDX calls of this run


def get(url, headers=None, data=None, tries=4, opener=None):
    for k in range(tries):
        tdx = "/api/basic/" in url
        USED["calls"] += tdx
        try:
            req = urllib.request.Request(url, data=data, headers={**UA, "Accept-Encoding": "gzip", **(headers or {})} if tdx else {**UA, **(headers or {})})
            with (opener.open(req, timeout=60) if opener else urllib.request.urlopen(req, timeout=60)) as r:
                body = r.read()
                if tdx and r.headers.get("Content-Encoding") == "gzip":
                    body = gzip.decompress(body)
                USED["bytes"] += len(body) * tdx  # unzipped size: TDX does not say which one it counts, so take the larger
                return body
        except Exception as e:  # noqa: BLE001
            code = getattr(e, "code", None)
            print(f"  retry {k + 1} {url[:120]}: {e}", file=sys.stderr)
            if code in (400, 401, 403, 404):
                raise
            # TDX answers 429 even at about one call a second, so back off much longer for it
            time.sleep(15 * (k + 1) if code == 429 else 3 * (k + 1))
    raise RuntimeError("failed: " + url)


def write(name, obj):
    path = os.path.join(OUT, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))


def read(name, default):
    try:
        with open(os.path.join(OUT, name), encoding="utf-8") as f:
            return json.load(f)
    except Exception:  # noqa: BLE001
        return default


# ---------- Taoyuan Metro official timetable ----------
TY_STATIONS = ["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "A11", "A12", "A13",
               "A14a", "A15", "A16", "A17", "A18", "A19", "A20", "A21", "A22"]
TY_BASE = "https://www.tymetro.com.tw/tymetro-new/tw/_pages/travel-guide/"
TY_DAYS = 3  # today and the next two days, so one missed run does not leave a gap
CELL = re.compile(r'>(\d{2})點</div>\s*<span class="[^"]*\bdes(\d{2})\b[^"]*">\s*<i>(\d{2})</i>')


def parse_ty(html):
    html = html.split('class="nav timetable_list"')[0]  # the page repeats the tables for small screens
    out = {}
    for part in re.split(r"<table\b", html)[1:]:
        m = re.search(r'summary="桃園捷運列車時刻表:([^"]*)"', part)
        if not m or m.group(1).strip() in ("", "-"):
            continue
        head = m.group(1).strip()
        trains = [[f"{h}:{mi}", t] for h, t, mi in CELL.findall(part)]
        if trains:
            out[head] = sorted(trains)
    return out


def update_tymc():
    old = read("tymc.json", {"days": {}}).get("days", {})
    today = datetime.now(TW).date()
    days = {}
    for i in range(TY_DAYS):
        ds = (today + timedelta(days=i)).isoformat()
        # the site keeps the chosen date in a session cookie (set by POST station-timetable-date.php)
        opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        get(TY_BASE + "timetable-A1", opener=opener)
        day = {}
        for sid in TY_STATIONS:
            # the chosen date does not stick for long, so set it again before every station page
            get(TY_BASE + "station-timetable-date.php", {"Content-Type": "application/x-www-form-urlencoded", "X-Requested-With": "XMLHttpRequest"},
                urllib.parse.urlencode({"date": ds}).encode(), opener=opener)
            html = get(TY_BASE + "timetable-" + sid, opener=opener).decode("utf-8", "replace")
            shown = re.search(r'id="timetable_date"[^>]*value="([\d-]+)"', html)
            if not shown or shown.group(1) != ds:
                print(f"  {sid}: page shows {shown and shown.group(1)} instead of {ds}, skipped", file=sys.stderr)
                continue
            tables = parse_ty(html)
            if tables:
                day[sid] = tables
            time.sleep(0.8)
        n = sum(len(v) for t in day.values() for v in t.values())
        print(f"tymetro {ds}: {len(day)} stations, {n} departures")
        if len(day) >= 20 and n > 1000:
            days[ds] = day
    # keep earlier files' days that are still useful (yesterday onward) and were not refreshed now
    keep_from = (today - timedelta(days=1)).isoformat()
    for ds, day in old.items():
        if ds >= keep_from and ds not in days:
            days[ds] = day
    if not any(ds >= today.isoformat() for ds in days):
        raise RuntimeError("tymetro: nothing parsed")
    write("tymc.json", {"source": "桃園捷運公司官網時刻表", "url": TY_BASE + "timetable.php",
                        "types": {"01": "直達車", "02": "尖峰增停直達車", "03": "普通車", "04": "增開往機場普通車", "05": "尖峰跳站普通車"},
                        "days": dict(sorted(days.items()))})


# ---------- government office calendar ----------
def update_holidays():
    meta = json.loads(get("https://data.gov.tw/api/v2/rest/dataset/14718"))
    year = datetime.now(TW).year
    want = {f"{year - 1911}年": year, f"{year + 1 - 1911}年": year + 1}
    out = {}
    for res in meta["result"]["distribution"]:
        desc = res.get("resourceDescription", "")
        if res.get("resourceFormat") != "CSV" or "google" in desc.lower() or not any(desc.startswith(k) for k in want):
            continue
        raw = get(res["resourceDownloadUrl"])
        for enc in ("utf-8-sig", "big5", "cp950"):
            try:
                text = raw.decode(enc)
                break
            except UnicodeDecodeError:
                continue
        for row in csv.DictReader(io.StringIO(text)):
            row = {k.strip(): (v or "").strip() for k, v in row.items() if k}
            d, off = row.get("西元日期", ""), row.get("是否放假", "")
            if re.fullmatch(r"\d{8}", d) and off in ("0", "2"):
                out[d] = {"off": off == "2", "note": row.get("備註", "")}
    if len(out) < 300:
        raise RuntimeError(f"holidays: only {len(out)} days parsed")
    print(f"holidays: {len(out)} days")
    write("holidays.json", {"source": "行政院人事行政總處 政府行政機關辦公日曆表（data.gov.tw 14718）", "days": out})


# ---------- TDX ----------
TDX = "https://tdx.transportdata.tw"


def tdx_token():
    body = urllib.parse.urlencode({"grant_type": "client_credentials", "client_id": os.environ["TDX_CLIENT_ID"],
                                   "client_secret": os.environ["TDX_CLIENT_SECRET"]}).encode()
    r = get(TDX + "/auth/realms/TDXConnect/protocol/openid-connect/token", {"Content-Type": "application/x-www-form-urlencoded"}, body)
    return json.loads(r)["access_token"]


def tdx_api():
    tok = tdx_token()

    def api(path):
        time.sleep(13)  # free members get 5 calls a minute
        began = USED["bytes"]
        out = json.loads(get(TDX + "/api/basic" + path + ("&" if "?" in path else "?") + "$format=JSON",
                              {"Authorization": "Bearer " + tok, "Accept": "application/json"}, tries=5))
        print(f"  {path}: {(USED['bytes'] - began) / 1e6:.2f} MB")
        return out
    return api


TDX_EVERY = 7  # days between full refreshes of the metro files


def tdx_due(meta):
    """"all", a list of files that failed last time, or nothing."""
    last = meta.get("tdx")
    if not last or (datetime.now(TW).date() - datetime.fromisoformat(last).date()).days >= TDX_EVERY:
        return "all"
    return meta.get("tdx_failed")


def update_tdx(want="all"):
    """Returns the files TDX kept refusing; they are tried again the next day."""
    api = tdx_api()

    def save_timetable(op, rows):
        by = {}
        for r in rows:
            by.setdefault(r.get("StationID"), []).append(r)
        for sid, rs in by.items():
            if sid:
                write(f"tt/{sid}.json", rs)
        print(f"tdx timetable {op}: {len(by)} stations")

    ops = ["TRTC", "NTMC", "TYMC"]
    jobs = []
    for name in ("StationOfRoute", "LineTransfer", "S2STravelTime", "Frequency"):
        for op in ops:
            jobs.append((f"{name}/{op}", f"/v2/Rail/Metro/{name}/{op}", lambda d, n=name, o=op: write(f"tdx/{n}-{o}.json", d)))
    jobs.append(("Line/NTMC", "/v2/Rail/Metro/Line/NTMC", lambda d: write("tdx/Line-NTMC.json", d)))
    for op in ops:
        jobs.append((f"FirstLast/{op}", f"/v2/Rail/Metro/FirstLastTimetable/{op}", lambda d, o=op: write(f"fl/{o}.json", d)))
        jobs.append((f"StationTimeTable/{op}", f"/v2/Rail/Metro/StationTimeTable/{op}", lambda d, o=op: save_timetable(o, d)))

    if want != "all":
        jobs = [j for j in jobs if j[0] in want]
    # one pass, then a second pass for whatever TDX refused; a failed file keeps the previous day's copy
    for attempt in range(2):
        failed = []
        for label, path, done in jobs:
            try:
                done(api(path))
            except Exception as e:  # noqa: BLE001
                print(f"tdx {label}: {e}", file=sys.stderr)
                failed.append((label, path, done))
        if not failed:
            break
        jobs = failed
        if attempt == 0:
            print(f"tdx: {len(failed)} failed, retrying after a pause", file=sys.stderr)
            time.sleep(90)
    else:
        print("tdx still failed: " + ", ".join(j[0] for j in jobs), file=sys.stderr)
        return [j[0] for j in jobs]
    return []


# ---------- TRA and THSR ----------
RAIL_STATIONS = ["南港", "松山", "台北", "板橋"]  # stations where you can change to the metro
TRA_TAIPEI = "?$filter=" + urllib.parse.quote("StopTimes/any(s: s/StationID eq '1000')")  # every train that calls at 2+ of them calls at 台北; halves the file
RAIL_DAYS = 4  # a few days ahead, so one missed run does not leave a gap


def rail_trains(rows, info_key):
    """[train no, type, terminus, [[station, arrive, depart], ...]] for trains calling at 2+ of RAIL_STATIONS.

    Returns (trains, early): a train that starts after midnight belongs to the previous service day, which runs until 04:00.
    """
    out, early = [], []
    for r in rows:
        info, stops, calls = r[info_key], [], sorted(r["StopTimes"], key=lambda s: s["StopSequence"])
        for s in calls:
            name = s["StationName"]["Zh_tw"].replace("臺", "台")
            if name in RAIL_STATIONS:
                dep = s.get("DepartureTime") or s.get("ArrivalTime")
                stops.append([name, (s.get("ArrivalTime") or dep)[:5], dep[:5]])
        if len(stops) > 1:
            kind = re.sub(r"\(.*", "", (info.get("TrainTypeName") or {}).get("Zh_tw", ""))
            starts = calls[0].get("DepartureTime") or calls[0].get("ArrivalTime")
            (early if starts < "04:00" else out).append([info["TrainNo"].lstrip("0"), kind, info["EndingStationName"]["Zh_tw"].replace("臺", "台"), stops])
    return out, early


def update_rail():
    api = tdx_api()
    old = read("rail.json", {"days": {}}).get("days", {})
    today = datetime.now(TW).date()
    keep_from = (today - timedelta(days=1)).isoformat()
    days = {ds: day for ds, day in old.items() if ds >= keep_from}
    fresh, asked, night = 0, 0, {}
    for i in range(RAIL_DAYS):
        ds = (today + timedelta(days=i)).isoformat()
        day = days.setdefault(ds, {})
        for key, path, least in (("TRA", "/v3/Rail/TRA/DailyTrainTimetable/TrainDate/", 100),
                                 ("THSR", "/v2/Rail/THSR/DailyTimetable/TrainDate/", 50)):
            if key in day:
                continue
            asked += 1
            try:
                d = api(path + ds + (TRA_TAIPEI if key == "TRA" else ""))
                trains, early = rail_trains(d["TrainTimetables"], "TrainInfo") if key == "TRA" else rail_trains(d, "DailyTrainInfo")
                print(f"rail {key} {ds}: {len(trains)} trains, {len(early)} start after midnight")
                if len(trains) >= least:
                    day[key] = trains
                    night[ds, key] = early
                    fresh += 1
            except Exception as e:  # noqa: BLE001
                print(f"rail {key} {ds}: {e}", file=sys.stderr)
    if asked and not fresh:
        raise RuntimeError("rail: nothing refreshed")
    for (ds, key), early in night.items():
        before = days.get((datetime.fromisoformat(ds) - timedelta(days=1)).date().isoformat(), {}).get(key)
        if before is not None:
            before += [t for t in early if t not in before]
    write("rail.json", {"source": "交通部TDX平臺 台鐵、高鐵每日時刻表", "days": dict(sorted(days.items()))})


# ---------- special operation notices ----------
def update_news():
    import notice
    api, feeds = tdx_api(), {}
    for op in notice.OPS:
        try:
            feeds[op] = api(f"/v2/Rail/Metro/News/{op}?$top=50")["Newses"]
        except Exception as e:  # noqa: BLE001
            print(f"  News/{op}: {e}", file=sys.stderr)
    if not feeds:
        raise RuntimeError("news: nothing fetched")
    out = notice.pick(feeds, datetime.now(TW).date(), read("notice.json", None))
    print("notice: " + (", ".join(f"{i['op']} {i['what']} {i['days'][0]}" for i in out["items"]) or "none"))
    write("notice.json", out)


def save_usage(news_runs):
    """Add this run to the month's total. The news-only runs do not write anything (that would be a commit every few hours),
    so the daily run counts their share: news_runs = (calls, bytes) of one news check, times the other four a day."""
    month = datetime.now(TW).strftime("%Y-%m")
    use = read("usage.json", {})
    if use.get("m") != month:
        use = {"m": month, "calls": 0, "bytes": 0}
    use["calls"] += USED["calls"] + 4 * news_runs[0]
    use["bytes"] += USED["bytes"] + 4 * news_runs[1]
    live = [0, 0]  # recordings (record_live.py) keep their own count
    for path in glob.glob(os.path.join(OUT, "live", month.replace("-", "") + "*.json.gz")):
        with gzip.open(path, "rt", encoding="utf-8") as f:
            d = json.load(f)
        live[0] += d.get("calls", len(d["reads"]))
        live[1] += d.get("bytes", 0)
    use["live"] = {"calls": live[0], "bytes": live[1]}
    write("usage.json", use)
    print(f"TDX this run: {USED['calls']} calls, {USED['bytes'] / 1e6:.2f} MB; month: {use}")


def main():
    meta = read("meta.json", {})
    now = datetime.now(TW).isoformat(timespec="seconds")
    jobs = [("tymc", update_tymc), ("holidays", update_holidays)]
    if os.environ.get("TDX_CLIENT_ID") and os.environ.get("TDX_CLIENT_SECRET"):
        jobs += [("tdx", update_tdx), ("rail", update_rail), ("news", update_news)]
    else:
        print("TDX secrets not set; skipping TDX part")
    only = os.environ.get("ONLY")
    news = (0, 0)
    for key, fn in jobs:
        if only and key != only:
            continue
        before = dict(USED)
        try:
            if key == "tdx":
                want = "all" if only else tdx_due(meta)
                if not want:
                    print("tdx: refreshed less than a week ago, skipped")
                    continue
                failed = fn(want)
                meta.pop("tdx_failed", None)
                if failed:
                    meta["tdx_failed"] = failed
                if want != "all":
                    continue
            else:
                fn()
            if key != "news":  # runs several times a day; no time stamp, so nothing is committed when nothing changed
                meta[key] = now
        except Exception as e:  # noqa: BLE001
            print(f"{key} FAILED: {e}", file=sys.stderr)
        if key == "news" and not only:
            news = (USED["calls"] - before["calls"], USED["bytes"] - before["bytes"])
    write("meta.json", meta)
    if only != "news":
        save_usage(news)
    else:
        print(f"TDX this run: {USED['calls']} calls, {USED['bytes'] / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
