(() => {
  if (location.hostname !== '127.0.0.1' || location.protocol !== 'http:') return;
  const header = document.querySelector('header .header-right') || document.querySelector('header');
  if (!header) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.title = '检查并更新';
  button.setAttribute('aria-label', button.title);
  button.style.cssText = 'display:grid;place-items:center;flex:0 0 28px;width:28px;min-width:0;height:28px;padding:0;border:1px solid #b59a664d;border-radius:6px;background:transparent;color:#bf995b;cursor:pointer';
  button.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h14M5 13l7-7 7 7M12 6v15"/></svg>';
  header.append(button);
  const notice = document.createElement('div');
  notice.setAttribute('role', 'status');
  notice.style.cssText = 'position:fixed;top:64px;right:14px;max-width:85vw;background:#302920;color:#fff4df;font:13px/1.6 sans-serif;padding:7px 12px;border-radius:6px;box-shadow:0 4px 14px #0003;z-index:99999';
  let timer;
  button.onclick = async event => {
    event.stopPropagation();
    clearTimeout(timer);
    button.disabled = true;
    button.style.opacity = '.45';
    notice.textContent = '正在检查并更新…';
    document.body.append(notice);
    try {
      const response = await fetch('/api/update', {method:'POST', headers:{'X-TRPG':'update-v1'}});
      if ([404,405,501].includes(response.status)) {
        notice.textContent = '请使用新版 TRPG典籍检索.exe 启动';
        return;
      }
      const result = await response.json();
      if (!response.ok) {
        notice.textContent = result.error || '更新失败，请稍后重试';
      } else if (result.changed) {
        notice.textContent = '已更新 ' + result.changed + ' 个文件，保存编辑后 ';
        const refresh = document.createElement('a');
        refresh.href = location.href;
        refresh.textContent = '刷新页面';
        refresh.style.color = '#ffda90';
        refresh.onclick = e => { e.preventDefault(); location.reload(); };
        notice.append(refresh);
      } else {
        notice.textContent = '已是最新版本 · ' + result.revision;
      }
    } catch {
      notice.textContent = '无法连接更新服务，请检查启动器';
    } finally {
      button.disabled = false;
      button.style.opacity = '';
      timer = setTimeout(() => notice.remove(), 7000);
    }
  };
})();
