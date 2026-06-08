import re
from markdownify import markdownify


def html_to_markdown(html: str) -> str:
    md = markdownify(
        html,
        heading_style="ATX",
        bullets="-",
        strip=["script", "style", "button"],
    )
    # 压缩连续空行（最多保留1个空行）
    md = re.sub(r'\n{3,}', '\n\n', md)
    return md.strip()


def sanitize_filename(name: str) -> str:
    return re.sub(r'[\\/:*?"<>|]', '_', name).strip()
