'use strict';
(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[<>&"']/g, ch => ({'<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;', "'":'&#39;'}[ch]));
  const root = new URL('../', location.href);
  const siteUrl = (s, fallback = '') => {
    if (!s) return fallback;
    try {
      const u = new URL(s.startsWith(root.pathname) ? s : s.replace(/^\/+/, ''), root);
      return u.origin === root.origin && u.pathname.startsWith(root.pathname) ? u.href : fallback;
    } catch { return fallback; }
  };
  const paths = {
    arrow: 'M4 12h16m-6-6 6 6-6 6',
    open: 'M14 4h6v6m0-6L10 14M9 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3',
    banner:'M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 5M14 9a1 1 0 1 1 0 .1',
    page:'M4 21V4l10-2v19M14 8h6v13M2 21h20M8 7h2m-2 4h2m-2 4h2',
    solution:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
    product:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
    case:'M3 7h18v13H3zM8 7V4h8v3M3 12h18m-11 0v3h4v-3',
    news:'M4 20h15a2 2 0 0 0 2-2V7h-4M4 20a2 2 0 0 1-2-2V4h15v14a2 2 0 0 0 2 2M6 8h3v4H6zM12 8h2m-2 4h2m-8 4h8',
    exit:'M10 4H4v16h6m5-13 5 5-5 5m5-5H9',
    undo:'M4 4v6h6M4 10a8 8 0 1 1 1 7',
    search:'M17 17l4 4m-2-10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    down:'m6 9 6 6 6-6',
    check:'m5 12 4 4L19 6',
    copy:'M8 8h12v13H8zM4 16H3V3h12v1',
    publish:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
    eye:'M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    hide:'M3 3l18 18M9 5q8-1 13 7l-3 4M6 7l-4 5q6 10 15 6m-7-8q-2 5 4 4',
    lock:'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
    user:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 7 0 0 1 16 0',
    shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5Zm-3 10 2 2 4-5',
    close:'M6 6l12 12M6 18 18 6',
    edit:'M5 19l1-5L17 3l4 4-11 11-5 1Zm9-13 4 4m-5 10h8'
  };
  const icon = k => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
  const labels = {banner:'首页轮播', page:'公司介绍', solution:'解决方案', product:'产品中心', case:'服务案例', news:'新闻中心'};
  const app = $('#app');
  const dialog = $('#confirm');
  const mobile = matchMedia('(max-width: 900px)');
  const visit = (url, label, cls = 'link') => `<a class="${cls}" href="${esc(siteUrl(url,root.href))}" target="_blank" rel="noopener noreferrer">${esc(label)}${icon('open')}</a>`;
  let records = [], kinds = [], current, session, dirty = false, busy = false, conflict = false;
  const title = value => document.title = value + ' · 天感智能演示站';
  const inKind = k => records.filter(r => r.kind === k);
  const field = key => current.fields.findIndex(x => x.key === key);
  const box = index => $('#field' + index);
  const thumb = (r, cls = '') => r.image && siteUrl(r.image)
    ? `<img alt="" class="${cls}" src="${esc(siteUrl(r.image))}" loading="lazy" decoding="async">` : icon(r.kind);
  const trimValue = f => String(f.value ?? '');
  const wait = text => { app.innerHTML = `<div class="wait" role="status"><span class="spinner"></span>${esc(text)}</div>`; };
  function ask(heading, body, yes) {
    if (typeof dialog.showModal !== 'function') return Promise.resolve(window.confirm(heading + '\n' + body));
    if (dialog.open) return Promise.resolve(false);
    $('#confirmTitle').textContent = heading;
    $('#confirmText').textContent = body;
    $('#accept').textContent = yes;
    dialog.returnValue = '';
    return new Promise(resolve => {
      dialog.addEventListener('close', () => resolve(dialog.returnValue === 'accept'), {once:true});
      dialog.showModal();
      $('#cancel').focus();
    });
  }
  $('#cancel').onclick = () => dialog.close('cancel');
  $('#accept').onclick = () => dialog.close('accept');
  const leave = () => !dirty || ask('还有未发布的修改', '离开会丢失当前输入，已发布的内容不会改变。', '放弃修改');
  window.addEventListener('beforeunload', e => {
    if (dirty || busy) { e.preventDefault(); e.returnValue = ''; }
  });
  async function request(path, data) {
    if (!window.SkyAdmin) throw new Error('演示后台加载失败，请刷新页面重试。');
    let result;
    try {
      result = await window.SkyAdmin.request(path, data);
    } catch (e) {
      if (!e.status && (navigator.onLine === false || e.name === 'AbortError' || e.name === 'TimeoutError' || /failed to fetch|load failed|networkerror/i.test(e.message))) {
        throw new Error(['publish','restore'].includes(path) ? '网络连接中断，尚未确认更新。请保留输入，恢复联网后查看效果再重试。' : '暂时无法连接演示服务，请检查网络后重试。');
      }
      throw e;
    }
    if (result?.ok === false) {
      const error = new Error(result.error || '操作失败，请重试。');
      error.status = result.status;
      throw error;
    }
    return result;
  }
  const shareDialog = $('#shareDialog'), address = $('#shareAddress');
  const selectAddress = () => {
    address.focus();
    address.select();
    address.setSelectionRange(0,address.value.length);
  };
  $('#selectAddress').onclick = selectAddress;
  $('#closeShare').onclick = () => shareDialog.close();
  shareDialog.onclose = () => { address.value = ''; };
  let noticeTimer;
  function notify(text) {
    const notice = $('#copyNotice');
    clearTimeout(noticeTimer);
    notice.textContent = text;
    notice.hidden = false;
    noticeTimer = setTimeout(() => {notice.hidden = true;}, 3000);
  }
  function manualCopy(url) {
    if (typeof shareDialog.showModal !== 'function') {
      window.prompt('请复制查看链接',url);
      return;
    }
    address.value = url;
    shareDialog.showModal();
    selectAddress();
    try {
      if (document.execCommand('copy')) {
        shareDialog.close();
        notify('已复制查看链接，可直接发送给对方。');
      }
    } catch { /* 保留已选中的链接供用户手动复制。 */ }
  }
  async function copyLink(event) {
    if (busy || conflict || dirty) return;
    const button = event.currentTarget, record = current;
    button.disabled = true;
    try {
      const link = Promise.resolve(window.SkyAdmin.share(record.url)).then(url=>{
        if (!siteUrl(url)) throw new Error('无法生成查看链接，请刷新页面后再试。');
        return url;
      });
      // Safari 要求在点击事件内开始写入，链接生成可稍后完成。
      if (window.ClipboardItem && navigator.clipboard?.write) {
        const blob = link.then(text=>new Blob([text], {type:'text/plain'}));
        blob.catch(()=>{});
        try {
          await navigator.clipboard.write([new ClipboardItem({'text/plain':blob})]);
          notify('已复制查看链接，可直接发送给对方。');
          return;
        } catch { /* 继续尝试文本复制。 */ }
      }
      const url = await link;
      try {
        await navigator.clipboard.writeText(url);
        notify('已复制查看链接，可直接发送给对方。');
      } catch { if (record === current) manualCopy(url); }
    } catch (e) {
      if (record === current) status(e.message || '暂时无法复制，请稍后再试。','error');
    } finally {
      if (button.isConnected) button.disabled = busy || conflict || dirty;
    }
  }
  function login(message = '') {
    session = current = null;
    records = []; kinds = []; dirty = busy = conflict = false;
    title('登录');
    app.innerHTML = `<main class="login">
      <section class="loginPic">
        <div class="brand"><img alt="天感智能" src="../assets/inverse.png"><span>官网演示站</span></div>
        <div class="caption"><strong>天感智能</strong><p>智慧食堂数字智能产品服务商</p></div>
      </section>
      <section class="loginArea">
        <form id="login">
          <h1>登录演示后台</h1>
          <p class="intro">登录后可修改演示内容。发布后，所有访客都能看到更新。</p>
          <label for="account">账号</label>
          <div class="credential">${icon('user')}<input id="account" required name="username" autocomplete="username" placeholder="请输入账号" autocapitalize="none" spellcheck="false" maxlength="128"></div>
          <label for="secret">密码</label>
          <div class="credential">${icon('lock')}<input id="secret" required type="password" name="password" autocomplete="current-password" placeholder="请输入密码" maxlength="256">
          <button id="reveal" aria-label="显示密码" type="button">${icon('eye')}</button></div>
          <div class="loginError" role="alert">${esc(message)}</div>
          <button class="primary enter" type="submit">登录${icon('arrow')}</button>
          <div class="entryFoot">仅修改演示内容${visit('/', '查看演示站')}</div>
        </form>
      </section></main>`;
    $('#reveal').onclick = e => {
      const input = $('#secret'), show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      e.currentTarget.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
      e.currentTarget.innerHTML = icon(show ? 'hide' : 'eye');
    };
    $('#login').onsubmit = async e => {
      e.preventDefault();
      const btn = $('.enter');
      if (btn.disabled) return;
      btn.disabled = true; btn.textContent = '正在登录…'; $('.loginError').textContent = '';
      try {
        session = await request('login',{username:$('#account').value.trim(),password:$('#secret').value});
        $('#secret').value = '';
        await loadRecords();
      } catch (e) {
        $('.loginError').textContent = e.message;
        $('#secret').value = ''; $('#secret').focus();
        btn.disabled = false; btn.innerHTML = '登录' + icon('arrow');
      }
    };
  }
  function failed(e) {
    if (e.status === 401) return login('登录已过期，请重新登录。');
    app.innerHTML = `<main class="wait failed"><h1>暂时无法加载</h1><p>${esc(e.message)}</p><button class="primary" id="retry">重新加载</button></main>`;
    $('#retry').onclick = boot;
  }
  async function boot() {
    wait('正在检查登录状态…');
    try {
      session = await request('session');
      if (!session.user) return login();
      await loadRecords();
    } catch (e) { failed(e); }
  }
  async function loadRecords(id) {
    dirty = busy = conflict = false;
    wait('正在读取演示内容…');
    try {
      records = (await request('records')).records.filter(x => Object.hasOwn(labels,x.kind) && x.fields?.length);
      if (!records.length) throw new Error('目前没有可编辑的内容。');
      kinds = Object.keys(labels).filter(k => inKind(k).length);
      current = records.find(x => x.id === id) || records.find(x => x.id === 'banner:banner-0') || inKind(kinds[0])[0];
      workspace();
    } catch (e) { failed(e); }
  }
  function workspace() {
    app.innerHTML = `<div class="workspace">
      <aside>
        <div class="brand"><img src="../assets/inverse.png" alt="天感智能"></div>
        <nav aria-label="选择栏目"><div class="sectionLabel">内容管理</div>
          ${kinds.map(k => `<button data-kind="${k}">${icon(k)}${labels[k]}<small>${inKind(k).length}</small></button>`).join('')}
        </nav>
        <div class="sideNote"><b>${icon('shield')}独立演示环境</b><p>修改仅供预览，不影响正式官网。请勿填写内部资料。</p></div>
      </aside>
      <main class="dashboard">
        <header>
          <h1>演示站管理</h1>
          <div class="headTools">${visit('/','查看演示站')}<span class="user">${icon('user')}${esc(session.user)}</span>
          <button class="logout" id="logout">${icon('exit')}退出</button></div>
        </header>
        <div class="scopeNote" role="status">${icon('shield')}<span></span></div>
        <div class="mobileTools">
          <div class="select"><select id="category" aria-label="选择栏目">${kinds.map(k=>`<option value="${k}">${labels[k]}</option>`).join('')}</select>${icon('down')}</div>
          <button id="choose" aria-expanded="false" aria-controls="directory"><span></span>${icon('down')}</button>
        </div>
        <div class="workArea">
          <section id="directory" aria-label="选择编辑内容">
            <div class="dirHead">
              <div><h2></h2><span id="total"></span><button type="button" class="closeList" aria-label="关闭列表">${icon('close')}</button></div>
              <label class="search">${icon('search')}<input type="search" id="search" aria-label="搜索本栏目" placeholder="搜索本栏目" autocomplete="off"></label>
            </div>
            <div class="items"></div>
          </section>
          <section id="editor" aria-label="编辑内容"></section>
        </div>
      </main></div>`;
    networkStatus();
    $$('nav button').forEach(b => b.onclick = () => changeKind(b.dataset.kind));
    $('#category').onchange = e => {
      const value = e.target.value;
      e.target.value = current.kind;
      changeKind(value);
    };
    $('#search').oninput = () => list(false);
    $('#choose').onclick = () => openPicker(!$('.workArea.picking'));
    $('.closeList').onclick = () => openPicker(false);
    $('#logout').onclick = async () => {
      if (busy || !(await leave())) return;
      lock(true);
      try { await request('logout',{}); login(); }
      catch (e) {
        if (e.status === 401) return login();
        lock(false); status(e.message,'error');
      }
    };
    openRecord(true);
  }
  function networkStatus() {
    const note = $('.scopeNote');
    if (!note) return;
    const offline = navigator.onLine === false;
    note.classList.toggle('offline', offline);
    $('span',note).textContent = offline ? '当前已离线，请保留输入，恢复联网后再发布。' : '发布后演示站所有访客可见，不影响正式官网。';
  }
  window.addEventListener('online',networkStatus);
  window.addEventListener('offline',networkStatus);
  function openPicker(on) {
    $('.workArea').classList.toggle('picking',on);
    $('#choose').setAttribute('aria-expanded',String(on));
    if (on) highlight(); else $('#choose').focus({preventScroll:true});
  }
  function highlight() {
    const item = $('.items [aria-current=true]');
    if (item) item.scrollIntoView({block:'nearest'});
  }
  document.addEventListener('keydown',e=>{
    if (!dialog.open && e.key === 'Escape' && $('.workArea.picking')) openPicker(false);
  });
  mobile.addEventListener('change',()=>{ if ($('.workArea.picking')) openPicker(false); });
  async function changeKind(kind) {
    if (kind === current.kind || busy || !(await leave())) return;
    current = inKind(kind)[0];
    if ($('.workArea.picking')) openPicker(false);
    openRecord(true);
  }
  function list(scroll = true) {
    const all = inKind(current.kind), query = $('#search').value.trim().toLowerCase();
    const entries = all.filter(x => x.title.toLowerCase().includes(query));
    $('#total').textContent = entries.length + (query ? ' / ' + all.length : '') + ' 项';
    const host = $('.items');
    host.innerHTML = entries.map((r,i) =>
      `<button data-index="${i}" aria-current="${r === current}" title="${esc(r.title)}">
          <span class="thumb ${r.kind}">${thumb(r)}</span><span class="itemText"><span>${esc(r.title)}</span>${r.modified?'<small>已调整</small>':''}</span>
        </button>`).join('') || '<p class="none">没有找到匹配内容。</p><button class="clear">清空搜索</button>';
    host.onclick = async e => {
      const b = e.target.closest('button');
      if (busy || !b) return;
      if (b.classList.contains('clear')) { $('#search').value=''; list(); return; }
      const next = entries[Number(b.dataset.index)];
      if (next !== current && !(await leave())) return;
      if ($('.workArea.picking')) openPicker(false);
      if (next === current) return;
      current = next; openRecord();
    };
    if (scroll) highlight(); else host.scrollTop = 0;
  }
  function feature(r) {
    if (r.kind !== 'banner') return `<div class="detailHead">${r.image ? `<span class="recordThumb ${r.kind}">${thumb(r)}</span>` : ''}<div><small>${labels[r.kind]}</small><h2>${esc(r.title)}</h2></div></div>`;
    return `<section class="bannerPreview" aria-label="轮播文案预览">
      ${r.image?thumb(r):''}<div><h2></h2><p></p><span></span></div>
      <small>文字预览</small></section>`;
  }
  function preview() {
    if (current.kind !== 'banner') return;
    for (const [key,node] of [['title','h2'],['subtitle','p'],['button','span']]) {
      const el = $('.bannerPreview ' + node);
      el.textContent = box(field(key))?.value || (key === 'title' && field(key)<0 ? current.title : '');
      el.hidden = !el.textContent;
    }
  }
  function input(f,i) {
    const val = trimValue(f);
    const attr = `id="field${i}" data-i="${i}" ${f.required ? 'required':''} ${f.max>0 ? `maxlength="${Number(f.max)}"`:''}`;
    const rows = val.length > 190 ? 6 : val.length > 75 ? 4 : 2;
    return `<div class="row">
      <div><label for="field${i}">${esc(f.label)}${f.required?'<b aria-hidden="true">*</b>':''}</label>
      ${f.max>0?`<small><span id="count${i}">${val.length}</span> / ${Number(f.max)}</small>`:''}</div>
      ${f.multiline ? `<textarea ${attr} rows="${rows}">${esc(val)}</textarea>` : `<input ${attr} value="${esc(val)}">`}</div>`;
  }
  function openRecord(reset = false, message = '') {
    const r = current;
    dirty = busy = conflict = false;
    title(labels[r.kind]);
    for (const b of $$('nav button')) b.setAttribute('aria-pressed',String(b.dataset.kind===r.kind));
    $('#category').value = r.kind;
    $('#choose span').textContent = r.title;
    $('#choose').disabled = inKind(r.kind).length < 2;
    if (reset) $('#search').value = '';
    $('.dirHead h2').textContent = labels[r.kind];
    list();
    $('#editor').innerHTML = `<div class="editorHead">
      <div><h2>编辑内容</h2><span id="state"></span></div>
      <div class="editorLinks">${visit(r.url,'查看效果')}<button type="button" class="link" id="sharePreview">${icon('copy')}复制查看链接</button></div>
      </div>
      <form id="editForm">
        <div class="sheet">
          ${feature(r)}
          ${r.kind==='news'?'<p class="note">可逐段修改正文，原文中的图片及排版会保留。</p>':''}
          ${r.fields.map(input).join('')}
        </div>
        <div class="publishBar">
          <div id="status" role="status" aria-live="polite" hidden></div>
          <div class="barRow">
            <button type="button" id="restore" class="restore" title="恢复演示原稿">${icon('undo')}恢复原稿</button>
            <button type="button" id="discard" class="discard">撤销修改</button>
            <button type="submit" id="publish" class="primary">${icon('publish')}发布到演示站</button>
          </div>
        </div>
      </form>`;
    $('#sharePreview').onclick = copyLink;
    $('#editForm').oninput = e => {
      e.target.setCustomValidity('');
      const count = $('#count'+e.target.dataset.i);
      if (count) count.textContent = e.target.value.length;
      if (!conflict) status('');
      preview(); controls();
    };
    $('#editForm').onsubmit = e => {e.preventDefault(); save('publish');};
    $('#restore').onclick = () => save('restore');
    $('#discard').onclick = async () => {
      if (!busy && await leave()) {
        if (conflict) loadRecords(r.id); else openRecord();
      }
    };
    preview();
    lock(false);
    if (message) status(message,'success');
  }
  function controls() {
    dirty = current.fields.some((f,i) => box(i).value !== trimValue(f));
    $('#publish').disabled = busy || !dirty || conflict;
    $('#sharePreview').disabled = busy || dirty || conflict;
    $('#sharePreview').title = dirty ? '请先发布到演示站' : '复制当前页面的演示链接';
    $('#restore').disabled = busy || !current.modified || conflict;
    $('#discard').disabled = busy || !dirty;
    const state = $('#state');
    state.textContent = dirty ? '未发布' : current.modified ? '已发布' : '演示原稿';
    state.className = dirty ? 'pending' : current.modified ? 'published' : '';
  }
  function lock(on) {
    busy = on;
    for (const el of $$('button, input, select, textarea',app)) el.disabled = on;
    $('#choose').disabled = on || inKind(current.kind).length < 2;
    $('#editForm').setAttribute('aria-busy',String(on)); controls();
  }
  function status(text, kind = '') {
    const box = $('#status');
    box.hidden = !text; box.className = kind;
    box.textContent = text;
    $('.editorLinks').hidden = kind === 'success';
    if (kind === 'success') {
      box.insertAdjacentHTML('beforeend', visit(current.url,'查看效果')+'<button type="button" id="copyLink">复制查看链接</button>');
      $('#copyLink').onclick = copyLink;
    }
    if (kind === 'conflict') {
      box.insertAdjacentHTML('beforeend','<button type="button" id="reloadRecord">载入最新版本</button>');
      $('#reloadRecord').onclick = async () => { if (!busy && await leave()) loadRecords(current.id); };
    }
  }
  async function save(action) {
    if (busy || conflict) return;
    const restore = action === 'restore', r = current;
    if (restore && !r.modified || !restore && !dirty) return;
    const body = {id:r.id, version:r.version};
    if (!restore) {
      body.values = Object.create(null);
      for (const [i,f] of r.fields.entries()) {
        const el = box(i);
        if (f.required && !el.value.trim()) {
          el.setCustomValidity('请填写'+f.label); el.reportValidity(); return;
        }
        body.values[f.key] = el.value;
      }
    }
    if (navigator.onLine === false) return status('当前已离线，请保留输入并在恢复联网后重试。','error');
    const prompt = restore ? '将这条内容恢复为原稿，放弃当前输入。所有访客都能看到恢复后的内容。' : '发布后所有访客都能看到这次修改，正式官网不受影响。请勿发布内部资料。';
    if (!(await ask(restore?'恢复这一条原稿？':'发布到演示站？', prompt,restore?'确认恢复':'确认发布'))) return;
    lock(true);
    status(restore?'正在恢复…':'正在发布…');
    try {
      const {record} = await request(action, body);
      if (!record || record.id!==r.id) throw new Error('未收到更新结果，请刷新后核对。');
      records[records.indexOf(r)] = current = record;
      if (!record.title.toLowerCase().includes($('#search').value.trim().toLowerCase())) $('#search').value = '';
      openRecord(false,restore?'已恢复原稿。':'已更新，可打开演示站查看。');
    } catch (e) {
      if (e.status === 401) return login('登录已过期，请重新登录。');
      conflict = e.status === 409;
      lock(false);
      status(conflict?'内容已在其他窗口修改。请保留需要的文字，再载入最新版本。':e.message,conflict?'conflict':'error');
    }
  }
  boot();
})();
