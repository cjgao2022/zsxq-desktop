import time
import requests
from datetime import datetime, timezone, timedelta

BASE = "https://api.zsxq.com/v2"
TZ_CN = timezone(timedelta(hours=8))


def _hdrs(cookie: str) -> dict:
    return {
        "Cookie": cookie,
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/124.0.0.0 Safari/537.36"
        ),
        "Referer": "https://wx.zsxq.com/",
        "Origin": "https://wx.zsxq.com",
    }


def iter_topics(cookie: str, group_id: str, start_ts: float, end_ts: float, scope: str = "all"):
    """分页拉取话题，scope: all|digested，按 create_time 过滤。"""
    end_time_cursor = None
    while True:
        params = {"count": 20, "scope": scope}
        if end_time_cursor:
            params["end_time"] = end_time_cursor
        r = requests.get(
            f"{BASE}/groups/{group_id}/topics",
            headers=_hdrs(cookie), params=params, timeout=15,
        )
        r.raise_for_status()
        data = r.json()
        if not data.get("succeeded"):
            break
        topics = data.get("resp_data", {}).get("topics", [])
        if not topics:
            break
        for topic in topics:
            ts = _parse_ts(topic.get("create_time", ""))
            if ts > end_ts:
                continue
            if ts < start_ts:
                return
            yield topic
        last_ts = _parse_ts(topics[-1].get("create_time", ""))
        if last_ts < start_ts:
            break
        end_time_cursor = topics[-1].get("create_time")
        time.sleep(0.5)


def iter_hashtag_topics(cookie: str, hashtag_id: str, start_ts: float, end_ts: float):
    """按 hashtag 分页拉取话题，按时间过滤。"""
    end_time_cursor = None
    while True:
        params = {"count": 20}
        if end_time_cursor:
            params["end_time"] = end_time_cursor
        r = requests.get(
            f"{BASE}/hashtags/{hashtag_id}/topics",
            headers=_hdrs(cookie), params=params, timeout=15,
        )
        r.raise_for_status()
        data = r.json()
        if not data.get("succeeded"):
            break
        topics = data.get("resp_data", {}).get("topics", [])
        if not topics:
            break
        for topic in topics:
            ts = _parse_ts(topic.get("create_time", ""))
            if ts > end_ts:
                continue
            if ts < start_ts:
                return
            yield topic
        last_ts = _parse_ts(topics[-1].get("create_time", ""))
        if last_ts < start_ts:
            break
        end_time_cursor = topics[-1].get("create_time")
        time.sleep(0.5)



def _parse_ts(s: str) -> float:
    if not s:
        return 0.0
    try:
        return datetime.fromisoformat(s).timestamp()
    except Exception:
        return 0.0


def topic_to_markdown(topic: dict) -> str:
    lines = []
    t_type = topic.get("type", "")

    if t_type == "article":
        article = topic.get("article", {})
        title = article.get("title", "").strip()
        if title:
            lines.append(f"# {title}")
        content = article.get("text", "").strip()
        if content:
            lines.append(content)
    else:
        talk = topic.get("talk", {})
        text = talk.get("text", "").strip()
        if text:
            lines.append(text)
        for img in talk.get("images", []):
            url = (img.get("original") or img).get("url", "")
            if url:
                lines.append(f"![]({url})")
        for f in talk.get("files", []):
            name = f.get("name", "文件")
            url = f.get("download_url", "")
            if url:
                lines.append(f"📎 [{name}]({url})")

    owner = topic.get("owner", {}).get("name", "")
    date = topic.get("create_time", "")[:10]
    lines.append(f"\n> {owner}  ·  {date}")

    return "\n\n".join(lines).strip()
