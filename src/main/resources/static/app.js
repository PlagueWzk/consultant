(() => {
  'use strict';

  const stage = document.getElementById('stage');
  const thread = document.getElementById('thread');
  const input = document.getElementById('input');
  const sendBtn = document.getElementById('send');
  const statusEl = document.getElementById('status');
  const statusLabel = statusEl.querySelector('.label');

  const STATUS_TEXT = {
    online: '在线',
    thinking: '正在思考',
    writing: '正在撰写',
    error: '连接中断',
  };

  // 思考期心跳标记(与后端 ChatController 一致):NUL 包裹,正文不可能出现
  const HEARTBEAT = String.fromCharCode(0) + 'HB' + String.fromCharCode(0);

  let streaming = false;
  let controller = null;
  let memoryId = newSessionId(); // 当前会话的 memoryId,后端用它隔离对话记忆

  /* ---------------- 工具 ---------------- */

  function nowTime() {
    return new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }

  function setStatus(state) {
    statusEl.dataset.state = state;
    statusLabel.textContent = STATUS_TEXT[state] || '在线';
  }

  // 用户是否停留在底部附近（决定是否自动跟随滚动）
  function isStuck() {
    return stage.scrollHeight - stage.scrollTop - stage.clientHeight < 90;
  }

  function scrollDown() {
    if (isStuck()) stage.scrollTop = stage.scrollHeight;
  }

  /* ---------------- 会话记录 DOM ---------------- */

  function addDivider() {
    const div = document.createElement('div');
    div.className = 'divider';
    const span = document.createElement('span');
    span.textContent = '会话开始 · ' + nowTime();
    div.appendChild(span);
    thread.appendChild(div);
  }

  function addUserTurn(q) {
    if (!thread.childElementCount) addDivider();
    const turn = document.createElement('article');
    turn.className = 'turn turn-user';
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = '问';
    const msg = document.createElement('div');
    msg.className = 'user-msg';
    msg.textContent = q;
    turn.append(tag, msg);
    thread.appendChild(turn);
    scrollDown();
  }

  function addAiTurn(q) {
    const turn = document.createElement('article');
    turn.className = 'turn turn-ai';
    turn.dataset.q = q;
    turn.innerHTML =
      '<div class="ai-msg drafting">' +
      '  <div class="thinking">顾问正在思考…</div>' +
      '  <div class="raw"></div>' +
      '  <span class="caret" hidden aria-hidden="true"></span>' +
      '  <div class="meta"></div>' +
      '</div>';
    thread.appendChild(turn);
    scrollDown();
    return turn;
  }

  /* ---------------- 发送与流式接收 ---------------- */

  function updateSendBtn() {
    if (streaming) {
      sendBtn.textContent = '停止';
      sendBtn.classList.add('stop');
      sendBtn.disabled = false;
    } else {
      sendBtn.textContent = '发送';
      sendBtn.classList.remove('stop');
      sendBtn.disabled = input.value.trim() === '';
    }
  }

  function autoGrow() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 168) + 'px';
  }

  function newSessionId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  function startNewSession() {
    if (controller) controller.abort(); // 中止进行中的回答
    memoryId = newSessionId();
    thread.replaceChildren();
    document.body.classList.remove('started');
    input.value = '';
    autoGrow();
    setStatus('online');
    if (!streaming) updateSendBtn(); // 若有进行中的请求,交给它的 finally 刷新按钮
    if (window.innerWidth > 640) input.focus();
  }

  async function send(text) {
    if (streaming) return;
    const q = (text ?? input.value).trim();
    if (!q) return;

    input.value = '';
    autoGrow();
    document.body.classList.add('started');
    addUserTurn(q);
    const turn = addAiTurn(q);
    const raw = turn.querySelector('.raw');
    const meta = turn.querySelector('.meta');
    const caret = turn.querySelector('.caret');

    streaming = true;
    controller = new AbortController();
    setStatus('thinking');
    updateSendBtn();

    let full = '';
    let rendered = 0;
    let outcome = 'done';
    let thinkingSec = 0;
    // 思考期本地计时:仅"思考中"状态下更新状态栏
    const hbTimer = setInterval(() => {
      thinkingSec++;
      if (statusEl.dataset.state === 'thinking') {
        statusLabel.textContent = '正在思考(已 ' + thinkingSec + 's)';
      }
    }, 1000);
    try {
      const res = await fetch(
        '/streamingChat?memoryId=' + encodeURIComponent(memoryId) + '&message=' + encodeURIComponent(q),
        { signal: controller.signal },
      );
      if (!res.ok || !res.body) throw new Error('bad response: ' + res.status);

      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let started = false;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        full += decoder.decode(value, { stream: true });
        // 只把未渲染的新增部分追加进 DOM,避免大文本下全量重写导致渲染跟不上网络
        const piece = full.slice(rendered).replaceAll(HEARTBEAT, '');
        rendered = full.length;
        if (!started && piece.trim() !== '') {
          started = true;
          clearInterval(hbTimer);
          turn.querySelector('.thinking').remove();
          caret.hidden = false;
          setStatus('writing');
        }
        if (piece) {
          raw.appendChild(document.createTextNode(piece));
          scrollDown();
        }
      }
    } catch (err) {
      outcome = err.name === 'AbortError' ? 'stopped' : 'error';
    } finally {
      clearInterval(hbTimer);
      streaming = false;
      controller = null;
      setStatus(outcome === 'error' ? 'error' : 'online');
      updateSendBtn();
      finish(turn, full.replaceAll(HEARTBEAT, ''), outcome);
    }
  }

  function finish(turn, full, state) {
    const msg = turn.querySelector('.ai-msg');
    const meta = turn.querySelector('.meta');
    msg.classList.remove('drafting');
    turn.querySelector('.thinking')?.remove();
    turn.querySelector('.caret')?.remove();
    turn.querySelector('.raw')?.remove();

    if (full) {
      const body = document.createElement('div');
      body.className = 'body';
      body.innerHTML = renderMarkdown(full);
      msg.insertBefore(body, meta);
    }

    if (state === 'done') {
      meta.innerHTML = '<span class="seal" aria-hidden="true">咨</span><time>' + nowTime() + '</time>';
    } else if (state === 'stopped') {
      meta.innerHTML = '<span class="note">已停止 · ' + nowTime() + '</span>';
    } else {
      meta.innerHTML = '<span class="err">连接中断</span><button class="retry">重试</button>';
      meta.querySelector('.retry').addEventListener('click', () => send(turn.dataset.q));
    }
    scrollDown();
  }

  /* ---------------- Markdown 渲染 ---------------- */

  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderInline(s) {
    // 先占位行内代码，避免其中的 ** 被加粗规则误伤
    const codes = [];
    s = s.replace(/`([^`\n]+)`/g, (m, c) => {
      codes.push(escapeHtml(c));
      return '\u0000' + (codes.length - 1) + '\u0000';
    });
    s = escapeHtml(s);
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\u0000(\d+)\u0000/g, (m, i) => '<code>' + codes[+i] + '</code>');
    return s;
  }

  function renderMarkdown(md) {
    const lines = md.replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const t = lines[i].trim();

      // 围栏代码块
      if (/^```/.test(t)) {
        const buf = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i].trim())) {
          buf.push(lines[i]);
          i++;
        }
        i++; // 跳过结束栅栏
        out.push('<pre class="codeblock"><code>' + escapeHtml(buf.join('\n')) + '</code></pre>');
        continue;
      }

      if (t === '') { i++; continue; }

      // 标题
      const heading = t.match(/^(#{1,4})\s+(.+)$/);
      if (heading) {
        const level = heading[1].length;
        out.push('<h' + level + ' class="md-h' + level + '">' + renderInline(heading[2]) + '</h' + level + '>');
        i++;
        continue;
      }

      // 分隔线
      if (/^(-{3,}|\*{3,})$/.test(t)) {
        out.push('<hr class="md-hr">');
        i++;
        continue;
      }

      // 无序列表
      if (/^[-*•]\s+/.test(t)) {
        const buf = [];
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          buf.push('<li>' + renderInline(lines[i].trim().replace(/^[-*•]\s+/, '')) + '</li>');
          i++;
        }
        out.push('<ul class="md-ul">' + buf.join('') + '</ul>');
        continue;
      }

      // 有序列表
      if (/^\d+[.、]\s+/.test(t)) {
        const buf = [];
        while (i < lines.length && /^\d+[.、]\s+/.test(lines[i].trim())) {
          buf.push('<li>' + renderInline(lines[i].trim().replace(/^\d+[.、]\s+/, '')) + '</li>');
          i++;
        }
        out.push('<ol class="md-ol">' + buf.join('') + '</ol>');
        continue;
      }

      // 引用
      if (t.startsWith('>')) {
        const buf = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          buf.push(lines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        out.push('<blockquote class="md-quote">' + renderInline(buf.join('\n')).replace(/\n/g, '<br>') + '</blockquote>');
        continue;
      }

      // 普通段落
      const buf = [];
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !/^```/.test(lines[i].trim()) &&
        !/^#{1,4}\s/.test(lines[i].trim()) &&
        !/^[-*•]\s+/.test(lines[i].trim()) &&
        !/^\d+[.、]\s+/.test(lines[i].trim()) &&
        !lines[i].trim().startsWith('>')
      ) {
        buf.push(lines[i]);
        i++;
      }
      out.push('<p class="md-p">' + renderInline(buf.join('\n')).replace(/\n/g, '<br>') + '</p>');
    }

    return out.join('');
  }

  /* ---------------- 事件绑定 ---------------- */

  input.addEventListener('input', () => {
    autoGrow();
    updateSendBtn();
  });

  input.addEventListener('keydown', (e) => {
    // isComposing：中文输入法确认候选词时的 Enter 不应发送
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      send();
    }
  });

  sendBtn.addEventListener('click', () => {
    if (streaming) {
      controller?.abort();
    } else {
      send();
    }
  });

  document.getElementById('newSession').addEventListener('click', startNewSession);

  document.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => send(chip.dataset.q));
  });

  /* ---------------- 初始化 ---------------- */

  setStatus('online');
  updateSendBtn();
  if (window.innerWidth > 640) input.focus();
})();
