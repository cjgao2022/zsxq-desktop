import sys
import os
import webview
from bridge import Bridge


def resource(relative_path: str) -> str:
    base = getattr(sys, '_MEIPASS', os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base, relative_path)


def load_text(path: str) -> str:
    with open(resource(path), encoding="utf-8") as f:
        return f.read()


def on_loaded(window: webview.Window) -> None:
    css = load_text("src/injected/inject.css")
    js = load_text("src/injected/inject.js")

    window.evaluate_js(f"""
        (function() {{
            var existing = document.getElementById('__zsxq_style');
            if (existing) existing.remove();
            var style = document.createElement('style');
            style.id = '__zsxq_style';
            style.textContent = {repr(css)};
            document.head.appendChild(style);
        }})();
    """)

    window.evaluate_js(f"""
        (function() {{
            window.__zsxqInjected = false;
            {js}
        }})();
    """)


def main():
    bridge = Bridge()

    window = webview.create_window(
        title="知识星球",
        url="https://wx.zsxq.com/",
        js_api=bridge,
        width=1280,
        height=800,
        min_size=(900, 600),
    )

    window.events.loaded += lambda: on_loaded(window)

    webview.start(debug=False, gui='edgechromium')


if __name__ == "__main__":
    main()
