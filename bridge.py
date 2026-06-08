import os
import json
import threading
import webview
from collections import defaultdict
from datetime import datetime, timezone, timedelta
from src.exporter.markdown import html_to_markdown, sanitize_filename
from src.exporter import api

TZ_CN = timezone(timedelta(hours=8))


class Bridge:

    # ── 单篇导出 ──────────────────────────────────────────────

    def export_markdown(self, html: str, filename: str) -> str:
        try:
            md_content = html_to_markdown(html)
            safe_name = sanitize_filename(filename) or f"zsxq_{datetime.now().strftime('%Y%m%d%H%M%S')}"
            save_path = webview.windows[0].create_file_dialog(
                webview.SAVE_DIALOG,
                save_filename=f"{safe_name}.md",
                file_types=("Markdown (*.md)", "All files (*.*)")
            )
            if not save_path:
                return ""
            path = save_path[0] if isinstance(save_path, (list, tuple)) else save_path
            with open(path, "w", encoding="utf-8") as f:
                f.write(md_content)
            return f"已导出：{os.path.basename(path)}"
        except Exception as e:
            return f"导出失败：{e}"

    def export_pdf(self, filename: str) -> None:
        webview.windows[0].evaluate_js("window.print()")

    # ── 批量导出 ──────────────────────────────────────────────

    def batch_export(self, group_id: str, group_name: str, mode: str, start_date: str, end_date: str, menu: dict = None, split_by_date: bool = False) -> None:
        """异步批量导出，split_by_date=True 时按日期生成多个文件。"""
        threading.Thread(
            target=self._do_batch_export,
            args=(group_id, group_name, mode, start_date, end_date, menu or {}, split_by_date),
            daemon=True,
        ).start()

    def _get_full_cookie(self) -> str:
        """获取浏览器所有 Cookie，拼接为请求头格式。"""
        parts: dict = {}
        try:
            for sc in (webview.windows[0].get_cookies() or []):
                if hasattr(sc, 'items'):
                    for name, morsel in sc.items():
                        parts[name] = morsel.value if hasattr(morsel, 'value') else str(morsel)
        except Exception:
            pass
        return "; ".join(f"{k}={v}" for k, v in parts.items())

    def _progress(self, current: int, total: int, msg: str) -> None:
        try:
            webview.windows[0].evaluate_js(
                f"typeof updateBatchProgress==='function'&&"
                f"updateBatchProgress({current},{total},{json.dumps(msg, ensure_ascii=False)})"
            )
        except Exception:
            pass

    def _do_batch_export(self, group_id: str, group_name: str, mode: str, start_date: str, end_date: str, menu: dict = None, split_by_date: bool = False) -> None:
        try:
            cookie = self._get_full_cookie()
            if not cookie:
                self._progress(-1, 0, "未获取到登录状态，请回到知识星球主页后重试")
                return

            now = datetime.now(TZ_CN)
            if mode == "today":
                start_ts = now.replace(hour=0, minute=0, second=0, microsecond=0).timestamp()
                end_ts = now.timestamp()
            elif mode == "all":
                start_ts = 0.0
                end_ts = now.timestamp()
            else:
                start_ts = datetime.fromisoformat(start_date).replace(tzinfo=TZ_CN).timestamp()
                end_ts = datetime.fromisoformat(end_date).replace(
                    hour=23, minute=59, second=59, tzinfo=TZ_CN
                ).timestamp()

            menu = menu or {}
            kind = menu.get("kind", "preset")
            scope = menu.get("scope", "all")
            hashtag_id = menu.get("id", "")

            self._progress(0, -1, "正在获取帖子列表…")
            topics = []
            if kind == "hashtag" and hashtag_id:
                for topic in api.iter_hashtag_topics(cookie, hashtag_id, start_ts, end_ts):
                    topics.append(topic)
                    self._progress(len(topics), -1, f"已获取 {len(topics)} 条…")
            else:
                for topic in api.iter_topics(cookie, group_id, start_ts, end_ts, scope):
                    topics.append(topic)
                    self._progress(len(topics), -1, f"已获取 {len(topics)} 条…")

            total = len(topics)
            if total == 0:
                self._progress(0, 0, "该时间范围内没有内容")
                return

            # 按时间倒序（最新在前），API 已按时间降序返回，此处保险排一次
            topics.sort(key=lambda t: t.get("create_time", ""), reverse=True)

            self._progress(total, total, f"已获取 {total} 条，请选择保存位置…")

            menu_title = menu.get("title", "").strip() if menu else ""

            def _range_str():
                if mode == "today":
                    return datetime.now(TZ_CN).strftime("%Y%m%d")
                elif mode == "all":
                    return "全部"
                return f"{start_date.replace('-', '')}至{end_date.replace('-', '')}"

            def _name_parts(suffix):
                parts = [group_name, menu_title, suffix] if menu_title else [group_name, suffix]
                return sanitize_filename("-".join(parts))

            if split_by_date:
                # 按日期分组，每天一个文件
                day_map: dict = defaultdict(list)
                for t in topics:
                    day = t.get("create_time", "")[:10]
                    day_map[day].append(t)

                # 选择保存目录
                save_dir = webview.windows[0].create_file_dialog(webview.FOLDER_DIALOG)
                if not save_dir:
                    self._progress(-2, 0, "已取消")
                    return
                folder = save_dir[0] if isinstance(save_dir, (list, tuple)) else save_dir

                days = sorted(day_map.keys(), reverse=True)
                for i, day in enumerate(days):
                    day_topics = sorted(day_map[day], key=lambda t: t.get("create_time", ""), reverse=True)
                    blocks = [api.topic_to_markdown(t) for t in day_topics]
                    fname = _name_parts(day.replace("-", "")) + ".md"
                    with open(os.path.join(folder, fname), "w", encoding="utf-8") as f:
                        f.write("\n\n---\n\n".join(blocks))
                    self._progress(i + 1, len(days), f"已生成 {i+1}/{len(days)}：{fname}")

                self._progress(len(days), len(days), f"完成！共生成 {len(days)} 个文件 → {folder}")
            else:
                # 合并为单个文件
                default_name = _name_parts(_range_str()) + ".md"
                save_path = webview.windows[0].create_file_dialog(
                    webview.SAVE_DIALOG,
                    save_filename=default_name,
                    file_types=("Markdown (*.md)", "All files (*.*)")
                )
                if not save_path:
                    self._progress(-2, 0, "已取消")
                    return
                path = save_path[0] if isinstance(save_path, (list, tuple)) else save_path

                blocks = []
                for i, topic in enumerate(topics):
                    blocks.append(api.topic_to_markdown(topic))
                    self._progress(i + 1, total, f"正在生成 {i+1}/{total}…")

                with open(path, "w", encoding="utf-8") as f:
                    f.write("\n\n---\n\n".join(blocks))

                self._progress(total, total, f"完成！共 {total} 篇 → {os.path.basename(path)}")

        except Exception as e:
            self._progress(-1, 0, f"导出出错：{e}")

