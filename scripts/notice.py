"""從三家捷運的官方新聞（TDX News）挑出特別營運，給網頁打開時的通知視窗用。

寧可少說，不要說錯：
- 公告沒有「特別營運」這種分類，所以看標題的字判斷。
- 「N 小時不收班」要讀得到起訖、而且起訖剛好是 N 小時，才寫出時間；否則只給公告標題和連結。
- 讀不出是哪一天就不列；長期的調整（某日起、超過一週）也不列。
"""
import re
from datetime import date, datetime, timedelta

OPS = {"TRTC": "metro.taipei", "NTMC": "ntmetro.com.tw", "TYMC": "tymetro.com.tw"}
# 不是捷運列車的公告（貓空纜車、兒童新樂園、冰上樂園、手機程式…）
OTHER = re.compile(r"貓纜|貓空|兒樂|兒童新樂園|小巨蛋陪|冰上樂園|[Aa][Pp][Pp]|停止服務")
HOURS = re.compile(r"(\d+) ?小時(?:營運)?不(收班|打烊)")
KINDS = [  # (種類, 視窗上的字, 標題裡的字)
    ("stop", "可能停駛", re.compile(r"(?:降速或|可能|若|如|視)[^ ，。！]{0,8}(?:暫停營運|停駛|停運(?!標準))")),
    ("stop", "停駛", re.compile(r"停駛|暫停營運|停止營運|停運(?!標準)")),
    ("time", "通宵營運", re.compile(r"通宵")),
    ("time", "提早收班", re.compile(r"(?:提早|提前)[^ ，。！]{0,6}收班")),
    ("time", "延長營運", re.compile(r"延長(?:[^ ，。！]{0,4})(?:營運|收班|行駛)")),
    ("time", "提早發車", re.compile(r"(?:提早|提前)[^ ，。！]{0,8}(?:發車|營運)")),
    ("time", "調整營運", re.compile(r"調整(?:營運|運行|行駛)")),
]
BACK = re.compile(r"恢復(?:正常)?(?:營運|行駛)|復駛")
AHEAD, LONG = 45, 7  # 公告最多提前幾天；連續超過幾天就當成長期調整

W = r"(?:[（(][^）)\d]{1,4}[）)])?"  # （週四）
D = r"(?:(\d{2,4})年)?(\d{1,2})月(\d{1,2})日" + W
H = r"(凌晨|清晨|早上|上午|中午|下午|傍晚|晚間|晚上|深夜|午夜)?(\d{1,2})(?:時|點)"
PERIOD = re.compile(D + H + r"起?(?:至|到|~|-)" + D + H)
DAYS = re.compile(r"(?:(\d{2,4})年)?(?<!\d)(\d{1,2})(?:月|/)(\d{1,2})(?!\d)日?" + W)
MORE = re.compile(r"(?:、|及|和|與|跟)(\d{1,2})(?![\d/月時點:小])日?" + W)
UNTIL = re.compile(r"起?(?:至|到|~|-)(?=\d)")


def plain(s):
    s = re.sub(r"<[^>]+>|&nbsp;", " ", s or "").translate(str.maketrans("０１２３４５６７８９：～－–／", "0123456789:~--/"))
    return re.sub(r"\s+", " ", s).strip()


def flat(s):
    return re.sub(r"\s", "", re.sub(r"(?<=\d)\s+(?=\d)", "，", plain(s)))


def day_of(y, m, d, ref):
    """沒寫年份的取離公告最近的那一年；民國年轉西元。"""
    try:
        if y:
            y = int(y)
            return date(y + 1911 if y < 1000 else y, int(m), int(d))
        return min((date(ref.year + k, int(m), int(d)) for k in (-1, 0, 1)), key=lambda x: abs((x - ref).days))
    except ValueError:
        return None


def hour_of(word, h):
    h = int(h)
    return h + 12 if word in ("下午", "傍晚", "晚間", "晚上", "深夜") and h <= 12 else h


def dates_in(s, ref):
    """文字裡的日期。回傳 (日期清單, 是不是「某日起」而且沒寫到哪天)。"""
    out, lasting, pos = [], False, 0
    while True:
        m = DAYS.search(s, pos)
        if not m:
            return out, lasting
        pos, d = m.end(), day_of(*m.groups(), ref)
        if not d:
            continue
        group = [d]
        while (k := MORE.match(s, pos)):
            nxt = day_of(d.year, d.month, k.group(1), ref)
            if nxt:
                group.append(nxt)
            pos = k.end()
        u = UNTIL.match(s, pos)
        e = u and DAYS.match(s, u.end())
        if e:  # 12月31日至1月1日
            last, pos = day_of(*e.groups(), group[-1]), e.end()
            if last and 0 <= (last - group[-1]).days:
                group += [group[-1] + timedelta(days=i) for i in range(1, min((last - group[-1]).days, 99) + 1)]
        elif s[pos:pos + 1] == "起":
            lasting = True
        out += group


def rel_day(s, pub, today, fresh):
    """「今（23）日」「明（1）日」「今15時起」。北捷沒有發布時間，要第一次看到、而且括號裡的日子對得上才算。"""
    m = re.search(r"(今|明)(?:天|日)?(?:[（(](\d{1,2})[）)]日?|(?=天|日|晚|早|晨|上午|中午|下午|\d))", s)
    if not m:
        return None
    add, num = m.group(1) == "明", m.group(2)
    for p in ([pub] if pub else [today, today - timedelta(days=1)] if fresh and num else []):
        d = p + timedelta(days=add)
        if not num or d.day == int(num):
            return d
    return None


def full_period(body, hours, ref):
    """「連續 N 小時」的起訖和例外；小時數要對得起來。"""
    for m in PERIOD.finditer(body):
        g = m.groups()
        a = day_of(*g[0:3], ref)
        b = a and day_of(*g[5:8], a)
        if not b:
            continue
        ha, hb = hour_of(*g[3:5]), hour_of(*g[8:10])
        if (b - a).days * 24 + hb - ha != hours:
            continue
        rest = re.split(r"[。；]", body[m.end():])[0]
        note = [c for c in re.split(r"[，,]", rest) if re.search(r"除外|不含|不包括|不在此限|維持(?:原|既有|上午)|照原", c)]
        if re.search(r"普通車連續", rest) and "直達車連續" not in rest:
            note = ["只有普通車"] + ["直達車照原時刻表" if re.match(r"直達車維持原", c) else c for c in note]
        note = "，".join(re.sub(r"線及(?=.*線)", "線、", c) for c in note)
        if len(note) > 36:
            return None
        return a, ha, b, hb, note
    return None


def one(op, n, today, fresh):
    title, body = plain(n.get("Title")), flat(n.get("Description"))
    pub = str(n.get("PublishTime") or "")[:10]
    pub = date.fromisoformat(pub) if pub > "2000" else None
    ref = pub or today
    it = {"op": op, "id": str(n.get("NewsID") or ""), "title": title, "url": str(n.get("NewsURL") or "").strip(), "_pub": str(n.get("PublishTime") or "")}
    if not re.match(r"https://(?:[\w-]+\.)*" + re.escape(OPS[op]) + r"/[^\s\"'<>]*$", it["url"]):
        it["url"] = ""
    clause = [c for c in re.split(r"[ ！，。]", re.sub(r"(?<=\d) (?=小時)", "", title)) if HOURS.search(c) and not OTHER.search(c)]
    if clause:
        h = HOURS.search(clause[0])
        hours = int(h.group(1))
        it.update(kind="hours", what=f"{hours} 小時不{h.group(2)}")
        p = full_period(body, hours, ref)
        if p:
            a, ha, b, hb, note = p
            days = [a + timedelta(days=i) for i in range((b - a).days + 1)]
            it.update({"from": f"{a}T{ha:02}:00", "to": f"{b}T{hb:02}:00"}, **({"note": note} if note else {}))
        else:  # 只知道從哪天開始：24 小時以上一定跨到隔天
            days = (dates_in(title, ref)[0] or dates_in(body, ref)[0])[:1]
            days = [days[0] + timedelta(days=i) for i in range(-(-hours // 24))] if days else []
    else:
        k = None if OTHER.search(title) else next((k for k in KINDS if k[2].search(title)), None)
        if not k:
            return None
        it.update(kind=k[0], what=k[1])
        days, lasting = dates_in(title, ref)
        r = rel_day(title, pub, today, fresh)
        if r:
            days, lasting = [r], False
        night = re.search(r"(?:至|到)" + DAYS.pattern + r"凌晨(\d{1,2})(?:時|點)", title)
        if night and days:  # 「延長到 11/1 凌晨 2 時」說的是 10/31 晚上
            e = day_of(*night.groups()[:3], ref)
            days = sorted({*days, e - timedelta(days=1), e})
            it["to"] = f"{e}T{int(night.group(4)):02}:00"
        if not days and pub:  # 「新北23日停班停課」
            m = re.search(r"(?<![\d/月、])(\d{1,2})日(?!線)", title)
            days = [d for d in (pub + timedelta(days=i) for i in range(-1, 8)) if m and d.day == int(m.group(1))][:1]
        if not days:
            for s in re.split(r"[。；！]", body):
                if k[2].search(s) or re.search(r"營運|行駛|發車|收班", s):
                    days, lasting = dates_in(s, ref)
                    r = rel_day(s, pub, today, fresh)
                    days = days or ([r] if r else [])
                    if days:
                        break
        if not days and pub and k[0] == "stop":
            days = [pub]
        if lasting:
            return None
    days = sorted({d for d in days if -1 <= (d - ref).days <= AHEAD})
    if not days or len(days) > LONG or days[-1] < today:
        return None
    it["days"] = [str(d) for d in days]
    return it


def pick(feeds, today, old=None):
    """feeds: {營運單位: TDX 的 Newses}。回傳要寫進 data/notice.json 的內容。"""
    old = old or {}
    seen, kept, items = old.get("seen"), {(i["op"], i["id"]): i for i in old.get("items", [])}, []
    now_seen = []
    for op in OPS:
        if op not in feeds:  # 這次沒抓到這一家：沿用上次還沒過期的
            items += [i for i in kept.values() if i["op"] == op and i["days"][-1] >= str(today)]
            continue
        mine, back = [], []
        for n in feeds[op]:
            nid, pubd = str(n.get("NewsID") or ""), str(n.get("PublishTime") or "") > "2000"
            title = plain(n.get("Title"))
            if BACK.search(title) and not OTHER.search(title):
                if pubd:
                    back.append(n)
                continue
            if not pubd:
                now_seen.append(nid)
            it = one(op, n, today, seen is not None and nid not in seen)
            prev = kept.get((op, nid))
            if not it and not pubd and prev and prev["days"][-1] >= str(today):
                it = {**prev, "_pub": ""}
            if it:
                mine.append(it)
        # 同一家、日期重疊、同一種：有起訖的優先，再來是比較新的
        mine.sort(key=lambda i: ("from" in i, i["_pub"], i["id"].zfill(12)), reverse=True)
        best = []
        for i in mine:
            if not any(b["kind"] == i["kind"] and set(b["days"]) & set(i["days"]) for b in best):
                best.append(i)
        # 停駛之後同一天又公告恢復：換成恢復那一則
        for i in best:
            for n in back:
                if i["kind"] == "stop" and i["_pub"] < n["PublishTime"] and n["PublishTime"][:10] in i["days"]:
                    i.update(what="恢復營運", id=str(n.get("NewsID") or ""), title=plain(n["Title"]), _pub=n["PublishTime"], days=[n["PublishTime"][:10]],
                             url=n["NewsURL"] if re.match(r"https://(?:[\w-]+\.)*" + re.escape(OPS[op]) + "/", n.get("NewsURL") or "") else "")
        items += sorted((i for i in best if i["days"][-1] >= str(today)), key=lambda i: i["days"])
    items = [{k: v for k, v in i.items() if k != "_pub" and v != ""} for i in items]
    return {"source": "交通部TDX平臺 Metro/News", "items": items, "seen": sorted(set(now_seen))}
