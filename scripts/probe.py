import gzip, json, sys, time, urllib.error, urllib.parse, urllib.request
sys.path.insert(0, "scripts")
import update_data as u
tok = u.tdx_token()
F = urllib.parse.quote
D = "2027-01-04"
for p in ["/v3/Rail/TRA/DailyTrainTimetable/TrainDate/" + D + "?$filter=" + F("StopTimes/any(s: s/StationID eq '1000')") + "&$format=JSON",
          "/v3/Rail/TRA/DailyTrainTimetable/TrainDate/" + D + "?$select=" + F("TrainInfo,StopTimes") + "&$top=2&$format=JSON",
          "/v3/Rail/TRA/DailyTrainTimetable/OD/1000/to/1020/" + D + "?$format=JSON",
          "/v2/Rail/Metro/News/NTMC?$top=10&$format=JSON",
          "/v2/Rail/Metro/News/TRTC?$format=JSON"]:
    time.sleep(13)
    print("==", p)
    try:
        r = urllib.request.urlopen(urllib.request.Request(u.TDX + "/api/basic" + p, headers={**u.UA, "Authorization": "Bearer " + tok, "Accept-Encoding": "gzip"}), timeout=60)
        b = r.read(); raw = len(b)
        if r.headers.get("Content-Encoding") == "gzip": b = gzip.decompress(b)
        print(raw, len(b), {k: v for k, v in r.headers.items() if k.lower() not in ("set-cookie",)})
        d = json.loads(b); k = [x for x in d if isinstance(d[x], list)] if isinstance(d, dict) else []
        l = d[k[0]] if k else d
        print(len(l)); print(json.dumps(l[0], ensure_ascii=False)[:900])
        if "News" in p: print([(x.get("PublishTime"), x.get("UpdateTime"), x.get("Title")[:12]) for x in l[:12]])
    except urllib.error.HTTPError as e:
        print(e.code, e.read()[:300])
