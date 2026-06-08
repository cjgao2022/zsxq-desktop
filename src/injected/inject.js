/* 知识星球桌面端 — 注入脚本 */
(function () {
  'use strict';

  if (window.__zsxqInjected) return;
  window.__zsxqInjected = true;

  // 跨注入周期缓存（SPA 路由切换后 inject 重跑，缓存不清空）
  window.__zsxqCache = window.__zsxqCache || { groups: null, menus: {} };

  // ── Toast ────────────────────────────────────────────────
  function showToast(msg) {
    let el = document.getElementById('__zsxq_toast');
    if (!el) {
      el = document.createElement('div');
      el.id = '__zsxq_toast';
      el.setAttribute('style',
        'position:fixed!important;bottom:90px!important;left:50%!important;' +
        'transform:translateX(-50%)!important;background:rgba(0,0,0,0.75)!important;' +
        'color:#fff!important;padding:8px 20px!important;border-radius:6px!important;' +
        'font-size:13px!important;z-index:2147483647!important;pointer-events:none!important;' +
        'transition:opacity 0.3s!important;');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(el.__timer);
    el.__timer = setTimeout(() => { el.style.opacity = '0'; }, 2500);
  }

  // ── 工具 ─────────────────────────────────────────────────
  function getDateStr() {
    const d = new Date();
    return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
  }

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  const CONTENT_SELECTORS = ['.content', '.post-article', '.topic-richtext', '.topic-content', '.richtext'];
  const TITLE_SELECTORS   = ['.title', '.post-topic-head', '.topic-title', 'h1'];

  function extractCurrentPost() {
    let title = '知识星球内容';
    for (const sel of TITLE_SELECTORS) {
      const el = document.querySelector(sel);
      if (el && el.innerText.trim()) { title = el.innerText.trim().slice(0, 60); break; }
    }
    for (const sel of CONTENT_SELECTORS) {
      const el = document.querySelector(sel);
      if (el && el.innerText.trim().length > 10) return { title, html: el.innerHTML };
    }
    return { title: null, html: '' };
  }

  // ── 顶部导航条 ───────────────────────────────────────────
  function createNavBar() {
    if (document.getElementById('__zsxq_navbar')) return;
    const nav = document.createElement('div');
    nav.id = '__zsxq_navbar';
    nav.setAttribute('style',
      'position:fixed!important;top:8px!important;left:8px!important;' +
      'display:flex!important;align-items:center!important;gap:2px!important;' +
      'background:rgba(255,255,255,0.92)!important;backdrop-filter:blur(6px)!important;' +
      'border:1px solid #e5e7eb!important;border-radius:8px!important;' +
      'padding:3px 6px!important;z-index:2147483645!important;box-shadow:0 1px 6px rgba(0,0,0,0.10)!important;');

    const btnStyle =
      'display:inline-flex!important;align-items:center!important;justify-content:center!important;' +
      'width:26px!important;height:26px!important;border:none!important;border-radius:5px!important;' +
      'background:transparent!important;cursor:pointer!important;font-size:15px!important;' +
      'color:#374151!important;';

    const back = document.createElement('button');
    back.setAttribute('style', btnStyle); back.textContent = '←'; back.title = '后退';
    back.onclick = () => history.back();

    const forward = document.createElement('button');
    forward.setAttribute('style', btnStyle); forward.textContent = '→'; forward.title = '前进';
    forward.onclick = () => history.forward();

    const home = document.createElement('button');
    home.setAttribute('style', btnStyle + 'font-size:12px!important;width:auto!important;padding:0 6px!important;');
    home.textContent = '🏠'; home.title = '回到首页';
    home.onclick = () => { location.href = 'https://wx.zsxq.com/'; };

    nav.appendChild(back); nav.appendChild(forward); nav.appendChild(home);
    document.body.appendChild(nav);
  }

  // ── 右下角浮动按钮 ───────────────────────────────────────
  function createFloatBar() {
    if (document.getElementById('__zsxq_floatbar')) return;

    const bar = document.createElement('div');
    bar.id = '__zsxq_floatbar';
    bar.setAttribute('style',
      'position:fixed!important;right:24px!important;bottom:32px!important;' +
      'display:flex!important;flex-direction:column!important;gap:8px!important;' +
      'z-index:2147483646!important;');

    const base =
      'display:flex!important;align-items:center!important;gap:6px!important;' +
      'padding:8px 16px!important;font-size:13px!important;font-weight:500!important;' +
      'color:#fff!important;border:none!important;border-radius:8px!important;' +
      'cursor:pointer!important;box-shadow:0 2px 8px rgba(0,0,0,0.25)!important;' +
      'white-space:nowrap!important;font-family:system-ui,sans-serif!important;';

    const btnMd = document.createElement('button');
    btnMd.setAttribute('style', base + 'background:#6366f1!important;');
    btnMd.textContent = '⬇ 导出当前页 MD';
    btnMd.onclick = () => {
      const { title, html } = extractCurrentPost();
      if (!title) { showToast('请先点进文章详情页再导出'); return; }
      if (window.pywebview && window.pywebview.api) {
        showToast('正在准备导出…');
        window.pywebview.api.export_markdown(html, `${title}_${getDateStr()}`)
          .then(r => { if (r) showToast(r); })
          .catch(() => showToast('导出失败，请重试'));
      }
    };

    const btnPdf = document.createElement('button');
    btnPdf.setAttribute('style', base + 'background:#0ea5e9!important;');
    btnPdf.textContent = '🖨 导出当前页 PDF';
    btnPdf.onclick = () => {
      if (window.pywebview && window.pywebview.api) window.pywebview.api.export_pdf('');
    };

    const btnBatch = document.createElement('button');
    btnBatch.setAttribute('style', base + 'background:#10b981!important;');
    btnBatch.textContent = '📦 批量导出';
    btnBatch.onclick = () => openBatchModal();

    bar.appendChild(btnMd);
    bar.appendChild(btnPdf);
    bar.appendChild(btnBatch);
    document.body.appendChild(bar);
  }

  // ── 直接通过浏览器 fetch 调知识星球 API（带真实 Cookie，不走 bridge）───
  function zsxqFetch(path) {
    return fetch('https://api.zsxq.com/v2' + path, { credentials: 'include' })
      .then(r => r.json());
  }

  function parseGroups(raw) {
    return (raw || []).map(g => ({ id: String(g.group_id), name: g.name }));
  }

  function parseMenus(raw) {
    return (raw || []).map(m => {
      const title = m.title.replace(/^#+|#+$/g, '');
      if (m.preset) return { id: String(m.menu_id), title, kind: 'preset', scope: m.preset_type || 'all' };
      if (m.hashtag) return { id: String(m.hashtag.hashtag_id), title, kind: 'hashtag', scope: '' };
      return null;
    }).filter(Boolean);
  }

  function fetchGroups() {
    if (window.__zsxqCache.groups) {
      return Promise.resolve(parseGroups(window.__zsxqCache.groups));
    }
    return zsxqFetch('/groups').then(function(d) {
      if (!d.succeeded) return [{ error: d.info || '获取失败，请确认已登录' }];
      const groups = (d.resp_data && d.resp_data.groups) || [];
      window.__zsxqCache.groups = groups;
      return parseGroups(groups);
    }).catch(function(e) { return [{ error: String(e) }]; });
  }

  function fetchMenus(groupId) {
    // 优先用 XHR 缓存
    if (window.__zsxqCache.menus[groupId]) {
      return Promise.resolve(parseMenus(window.__zsxqCache.menus[groupId]));
    }
    return zsxqFetch('/groups/' + groupId + '/menus').then(d => {
      if (!d.succeeded) return null;
      const menus = (d.resp_data && d.resp_data.menus) || [];
      window.__zsxqCache.menus[groupId] = menus;
      return parseMenus(menus);
    }).catch(() => null);
  }

  // ── 批量导出模态框 ───────────────────────────────────────
  function openBatchModal() {
    if (document.getElementById('__zsxq_batch')) return;

    const overlay = document.createElement('div');
    overlay.id = '__zsxq_batch';
    overlay.setAttribute('style',
      'position:fixed!important;inset:0!important;background:rgba(0,0,0,0.4)!important;' +
      'z-index:2147483647!important;display:flex!important;align-items:center!important;' +
      'justify-content:center!important;font-family:system-ui,sans-serif!important;');

    const box = document.createElement('div');
    box.setAttribute('style',
      'background:#fff!important;border-radius:12px!important;padding:24px!important;' +
      'width:420px!important;max-width:90vw!important;box-shadow:0 8px 32px rgba(0,0,0,0.18)!important;');

    box.innerHTML = `
      <h3 style="margin:0 0 20px!important;font-size:16px!important;color:#111827!important;">📦 批量导出 Markdown</h3>

      <div style="margin-bottom:16px!important;">
        <label style="font-size:13px!important;color:#374151!important;font-weight:500!important;">选择星球</label>
        <select id="__zsxq_group_sel" style="display:block!important;width:100%!important;margin-top:6px!important;padding:8px!important;border:1px solid #d1d5db!important;border-radius:6px!important;font-size:13px!important;box-sizing:border-box!important;">
          <option value="">加载中…</option>
        </select>
      </div>

      <div style="margin-bottom:16px!important;">
        <label style="font-size:13px!important;color:#374151!important;font-weight:500!important;">菜单筛选</label>
        <div id="__zsxq_menu_area" style="margin-top:8px!important;font-size:12px!important;color:#9ca3af!important;">请先选择星球…</div>
      </div>

      <div style="margin-bottom:16px!important;">
        <label style="font-size:13px!important;color:#374151!important;font-weight:500!important;">时间范围</label>
        <div style="margin-top:8px!important;display:flex!important;flex-direction:column!important;gap:8px!important;">
          <label style="display:flex!important;align-items:center!important;gap:8px!important;font-size:13px!important;color:#374151!important;cursor:pointer!important;">
            <input type="radio" name="__zsxq_mode" value="today" checked> 今天
          </label>
          <label style="display:flex!important;align-items:center!important;gap:8px!important;font-size:13px!important;color:#374151!important;cursor:pointer!important;">
            <input type="radio" name="__zsxq_mode" value="all"> 全部
          </label>
          <label style="display:flex!important;align-items:center!important;gap:8px!important;font-size:13px!important;color:#374151!important;cursor:pointer!important;">
            <input type="radio" name="__zsxq_mode" value="custom"> 自定义日期
          </label>
          <div id="__zsxq_daterange" style="display:none!important;margin-left:24px!important;display:none!important;gap:8px!important;align-items:center!important;">
            <input type="date" id="__zsxq_start" value="${todayStr()}" style="padding:6px!important;border:1px solid #d1d5db!important;border-radius:4px!important;font-size:12px!important;">
            <span style="color:#6b7280!important;font-size:13px!important;">至</span>
            <input type="date" id="__zsxq_end" value="${todayStr()}" style="padding:6px!important;border:1px solid #d1d5db!important;border-radius:4px!important;font-size:12px!important;">
          </div>
        </div>
      </div>

      <div id="__zsxq_split_area" style="display:none!important;margin-bottom:16px!important;">
        <label style="font-size:13px!important;color:#374151!important;font-weight:500!important;">导出方式</label>
        <div style="margin-top:8px!important;display:flex!important;flex-direction:column!important;gap:6px!important;">
          <label style="display:flex!important;align-items:center!important;gap:8px!important;font-size:13px!important;color:#374151!important;cursor:pointer!important;">
            <input type="radio" name="__zsxq_split" value="single" checked> 合并为单个文件
          </label>
          <label style="display:flex!important;align-items:center!important;gap:8px!important;font-size:13px!important;color:#374151!important;cursor:pointer!important;">
            <input type="radio" name="__zsxq_split" value="daily"> 按日期分文件（每天一个，空日期跳过）
          </label>
        </div>
      </div>

      <div id="__zsxq_progress_area" style="display:none!important;margin-bottom:16px!important;">
        <div style="background:#f3f4f6!important;border-radius:6px!important;height:8px!important;overflow:hidden!important;margin-bottom:8px!important;">
          <div id="__zsxq_pbar" style="background:#10b981!important;height:100%!important;width:0%!important;transition:width 0.3s!important;border-radius:6px!important;"></div>
        </div>
        <div id="__zsxq_pmsg" style="font-size:12px!important;color:#6b7280!important;"></div>
      </div>

      <div style="display:flex!important;justify-content:flex-end!important;gap:10px!important;margin-top:4px!important;">
        <button id="__zsxq_cancel" style="padding:8px 18px!important;border:1px solid #d1d5db!important;border-radius:6px!important;background:#fff!important;font-size:13px!important;cursor:pointer!important;color:#374151!important;">取消</button>
        <button id="__zsxq_btn_start" style="padding:8px 18px!important;border:none!important;border-radius:6px!important;background:#10b981!important;color:#fff!important;font-size:13px!important;font-weight:500!important;cursor:pointer!important;">开始导出</button>
      </div>
    `;

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    // 加载菜单列表（纯 JS fetch，带自动重试和竞争保护）
    let _menuSeq = 0;
    function loadLabels(group_id) {
      const seq = ++_menuSeq;
      const area = document.getElementById('__zsxq_menu_area');
      if (!area) return;
      area.innerHTML = '<span style="color:#9ca3af!important;font-size:12px!important;">加载中…</span>';

      function renderMenus(menus) {
        const el = document.getElementById('__zsxq_menu_area');
        if (!el || seq !== _menuSeq) return;  // modal 已关闭或已被新请求覆盖
        if (!menus || menus.length === 0) {
          el.innerHTML = '<span style="color:#9ca3af!important;font-size:12px!important;">暂无菜单</span>';
          return;
        }
        const tagStyle = 'display:inline-flex!important;align-items:center!important;gap:4px!important;padding:3px 10px!important;border:1px solid #d1d5db!important;border-radius:12px!important;font-size:12px!important;cursor:pointer!important;background:#f9fafb!important;margin-right:6px!important;margin-bottom:6px!important;';
        el.innerHTML = '';
        menus.forEach((m, i) => {
          const lbl = document.createElement('label');
          lbl.setAttribute('style', tagStyle);
          const input = document.createElement('input');
          input.type = 'radio';
          input.name = '__zsxq_menu';
          input.value = JSON.stringify(m);
          input.style.margin = '0';
          if (i === 0) input.checked = true;
          lbl.appendChild(input);
          lbl.appendChild(document.createTextNode(' ' + m.title));
          el.appendChild(lbl);
        });
      }

      fetchMenus(group_id).then(menus => {
        if (seq !== _menuSeq) return;
        if (menus !== null) { renderMenus(menus); return; }
        // 首次失败，800ms 后重试一次
        setTimeout(() => {
          if (seq !== _menuSeq) return;
          const el = document.getElementById('__zsxq_menu_area');
          if (el) el.innerHTML = '<span style="color:#9ca3af!important;font-size:12px!important;">重试中…</span>';
          fetchMenus(group_id).then(menus2 => {
            if (seq !== _menuSeq) return;
            renderMenus(menus2 || []);
          });
        }, 800);
      });
    }

    // 加载星球列表（纯 JS fetch，不走 bridge）
    fetchGroups().then(groups => {
      const sel = document.getElementById('__zsxq_group_sel');
      sel.innerHTML = '';
      if (!groups || groups.length === 0 || groups[0].error) {
        const opt = document.createElement('option');
        opt.textContent = (groups[0] && groups[0].error) || '获取失败，请确认已登录';
        sel.appendChild(opt);
        return;
      }
      groups.forEach(g => {
        const opt = document.createElement('option');
        opt.value = g.id;
        opt.textContent = g.name;
        sel.appendChild(opt);
      });
      if (groups[0] && groups[0].id) loadLabels(groups[0].id);
      sel.onchange = () => { if (sel.value) loadLabels(sel.value); };
    });

    // 判断当前选择是否跨多天
    function isMultiDay() {
      const mode = document.querySelector('input[name="__zsxq_mode"]:checked').value;
      if (mode === 'all') return true;
      if (mode === 'today') return false;
      const s = document.getElementById('__zsxq_start').value;
      const e = document.getElementById('__zsxq_end').value;
      return s && e && s < e;
    }

    function updateSplitVisibility() {
      const area = document.getElementById('__zsxq_split_area');
      if (area) area.style.removeProperty('display');
      if (area) area.style.setProperty('display', isMultiDay() ? 'block' : 'none', 'important');
    }

    // 自定义日期显示/隐藏 + 导出方式可见性
    document.querySelectorAll('input[name="__zsxq_mode"]').forEach(r => {
      r.onchange = () => {
        const dr = document.getElementById('__zsxq_daterange');
        dr.style.display = r.value === 'custom' ? 'flex' : 'none';
        updateSplitVisibility();
      };
    });
    document.getElementById('__zsxq_start').addEventListener('change', updateSplitVisibility);
    document.getElementById('__zsxq_end').addEventListener('change', updateSplitVisibility);

    document.getElementById('__zsxq_cancel').onclick = () => overlay.remove();

    document.getElementById('__zsxq_btn_start').onclick = () => {
      const sel = document.getElementById('__zsxq_group_sel');
      const group_id = sel.value;
      const group_name = sel.options[sel.selectedIndex]?.text || '知识星球';
      if (!group_id) { showToast('请选择星球'); return; }
      const mode = document.querySelector('input[name="__zsxq_mode"]:checked').value;
      const start_date = document.getElementById('__zsxq_start').value;
      const end_date = document.getElementById('__zsxq_end').value;

      document.getElementById('__zsxq_btn_start').disabled = true;
      document.getElementById('__zsxq_cancel').disabled = true;
      document.getElementById('__zsxq_progress_area').style.display = 'block';

      const menuEl = document.querySelector('input[name="__zsxq_menu"]:checked');
      const menu = menuEl ? JSON.parse(menuEl.value) : null;
      const splitEl = document.querySelector('input[name="__zsxq_split"]:checked');
      const split_by_date = isMultiDay() && splitEl && splitEl.value === 'daily';

      if (window.pywebview && window.pywebview.api) {
        window.pywebview.api.batch_export(group_id, group_name, mode, start_date, end_date, menu, split_by_date);
      }
    };
  }

  // JS 全局回调，供 Python 调用
  window.updateBatchProgress = function(current, total, msg) {
    const area = document.getElementById('__zsxq_progress_area');
    const pbar = document.getElementById('__zsxq_pbar');
    const pmsg = document.getElementById('__zsxq_pmsg');
    if (!area) return;

    area.style.display = 'block';

    if (current < 0) {
      // 错误或取消
      if (pbar) pbar.style.background = current === -1 ? '#ef4444' : '#9ca3af';
      if (pmsg) pmsg.textContent = msg;
      const cancelBtn = document.getElementById('__zsxq_cancel');
      if (cancelBtn) { cancelBtn.disabled = false; cancelBtn.textContent = '关闭'; }
      const startBtn = document.getElementById('__zsxq_btn_start');
      if (startBtn) startBtn.disabled = false;
      return;
    }

    if (pmsg) pmsg.textContent = msg;

    if (total === 0) {
      // 没有内容：恢复按钮，让用户可以重新选择
      if (pbar) pbar.style.background = '#f59e0b';
      const cancelBtn = document.getElementById('__zsxq_cancel');
      if (cancelBtn) { cancelBtn.disabled = false; cancelBtn.textContent = '关闭'; }
      const startBtn = document.getElementById('__zsxq_btn_start');
      if (startBtn) startBtn.disabled = false;
    } else if (total > 0) {
      const pct = Math.round((current / total) * 100);
      if (pbar) pbar.style.width = pct + '%';
      // 完成时关闭模态框
      if (current === total) {
        setTimeout(() => {
          const overlay = document.getElementById('__zsxq_batch');
          if (overlay) overlay.remove();
          showToast(msg);
        }, 1500);
      }
    } else {
      // total=-1 表示拉取阶段，进度条跑马灯
      if (pbar) pbar.style.width = '40%';
    }
  };

  // ── 拦截 XHR + fetch，缓存 API 响应供批量导出使用 ─────────
  (function () {
    // XHR 拦截
    const _open = XMLHttpRequest.prototype.open;
    const _send = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (method, url) {
      this.__url = url;
      return _open.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function (body) {
      const url = this.__url || '';
      if (url.includes('api.zsxq.com')) {
        this.addEventListener('load', function () {
          try {
            const j = JSON.parse(this.responseText);
            if (!j.succeeded) return;
            const rd = j.resp_data || {};
            if (/\/v2\/groups(\?|$)/.test(url) && rd.groups) {
              window.__zsxqCache.groups = rd.groups;
            }
            const mm = url.match(/\/v2\/groups\/(\d+)\/menus/);
            if (mm && rd.menus) {
              window.__zsxqCache.menus[mm[1]] = rd.menus;
            }
          } catch (e) {}
        });
      }
      return _send.apply(this, arguments);
    };

    // fetch 拦截：bind(window) 防 strict mode Illegal invocation，同时缓存 API 响应
    const _fetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      const urlStr = typeof input === 'string' ? input : (input && input.url) || '';
      const p = _fetch(input, init);
      if (urlStr.includes('api.zsxq.com')) {
        p.then(function(resp) {
          resp.clone().json().then(function(j) {
            if (!j || !j.succeeded) return;
            const rd = j.resp_data || {};
            if (/\/v2\/groups(\?|$)/.test(urlStr) && rd.groups) {
              window.__zsxqCache.groups = rd.groups;
            }
            const mm = urlStr.match(/\/v2\/groups\/(\d+)\/menus/);
            if (mm && rd.menus) {
              window.__zsxqCache.menus[mm[1]] = rd.menus;
            }
          }).catch(function(){});
        }).catch(function(){});
      }
      return p;
    };
  })();

  // ── 修复 _blank 链接 ─────────────────────────────────────
  function fixBlankLinks() {
    document.querySelectorAll('a[target="_blank"]').forEach(a => { a.target = '_self'; });
  }

  // ── 初始化 ───────────────────────────────────────────────
  createNavBar();
  createFloatBar();
  fixBlankLinks();

  let debounceTimer = null;
  const observer = new MutationObserver(() => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      fixBlankLinks();
    }, 300);
  });
  observer.observe(document.body, { childList: true, subtree: true });
})();
