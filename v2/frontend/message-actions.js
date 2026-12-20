'use strict';
(() => {
  const CLEAN_BAR_CLASS = 'v2-clean-action-bar';

  const COPY = {
    zh: {
      copy: '复制',
      copied: '已复制',
      retry: '↻',
      retryTitle: '重新生成',
      like: '👍',
      likeTitle: '有帮助',
      dislike: '👎',
      dislikeTitle: '需改进',
      more: '⋯',
      moreTitle: '更多操作',
      longImage: '生成长图',
      speak: '朗读回复',
      stopSpeak: '停止朗读',
      likedToast: '已记录反馈：有帮助',
      dislikedToast: '已记录反馈：需改进',
      copyFail: '复制失败，请手动选择文本',
    },
    en: {
      copy: 'Copy',
      copied: 'Copied',
      retry: '↻',
      retryTitle: 'Regenerate',
      like: '👍',
      likeTitle: 'Helpful',
      dislike: '👎',
      dislikeTitle: 'Needs work',
      more: '⋯',
      moreTitle: 'More actions',
      longImage: 'Export Long Image',
      speak: 'Read Aloud',
      stopSpeak: 'Stop Reading',
      likedToast: 'Feedback recorded: helpful',
      dislikedToast: 'Feedback recorded: needs improvement',
      copyFail: 'Copy failed; please select text manually',
    },
  };

  let activeSpeakUtterance = null;
  let activeSpeakBtn = null;
  let openMenuEl = null;

  function getStrings() {
    const lang = window.V2I18n?.getLang?.() === 'en' ? 'en' : 'zh';
    return COPY[lang] || COPY.zh;
  }

  function showToast(msg) {
    if (!msg) return;
    if (typeof window.showToast === 'function') {
      window.showToast(msg);
      return;
    }
    let toast = document.getElementById('v2ActionToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'v2ActionToast';
      toast.className = 'v2-action-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.append(toast);
    }
    toast.textContent = msg;
    toast.classList.add('is-visible');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.remove('is-visible'), 1800);
  }

  function extractBubbleText(bubble) {
    if (!bubble) return '';
    const clone = bubble.cloneNode(true);
    clone.querySelectorAll('.' + CLEAN_BAR_CLASS + ', .v2-answer-time, .v2-answer-process, .v2-action-menu').forEach((n) => n.remove());
    return (clone.innerText || clone.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
  }

  async function copyText(text) {
    const str = String(text || '').trim();
    if (!str) return false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(str);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = str;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  function stopSpeech() {
    if (typeof window.speechSynthesis !== 'undefined') {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    activeSpeakUtterance = null;
    if (activeSpeakBtn) {
      activeSpeakBtn.dataset.speaking = 'false';
      activeSpeakBtn.textContent = getStrings().speak;
      activeSpeakBtn = null;
    }
  }

  function toggleSpeech(text, menuBtn) {
    const s = getStrings();
    if (activeSpeakBtn === menuBtn && activeSpeakUtterance) {
      stopSpeech();
      return;
    }
    stopSpeech();
    if (typeof window.speechSynthesis === 'undefined' || typeof window.SpeechSynthesisUtterance !== 'function') {
      showToast(isEnSpeech() ? 'Speech synthesis unavailable' : '当前浏览器不支持朗读');
      return;
    }
    const u = new window.SpeechSynthesisUtterance(String(text || '').slice(0, 2000));
    u.lang = /[\u4e00-\u9fff]/.test(text) ? 'zh-CN' : 'en-US';
    u.onend = () => stopSpeech();
    u.onerror = () => stopSpeech();
    activeSpeakUtterance = u;
    activeSpeakBtn = menuBtn;
    menuBtn.dataset.speaking = 'true';
    menuBtn.textContent = s.stopSpeak;
    try {
      window.speechSynthesis.speak(u);
    } catch {
      stopSpeech();
    }
  }

  function isEnSpeech() {
    return window.V2I18n?.getLang?.() === 'en';
  }

  function closeOpenMenu() {
    if (openMenuEl) {
      openMenuEl.remove();
      openMenuEl = null;
    }
  }

  function exportLongImage(bubble, row) {
    const text = extractBubbleText(bubble);
    const lines = text.split('\n');
    const canvas = document.createElement('canvas');
    const width = 880;
    const lineHeight = 28;
    const pad = 36;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      showToast(isEnSpeech() ? 'Canvas unavailable' : '无法生成长图');
      return;
    }
    ctx.font = '16px "Microsoft YaHei", "PingFang SC", sans-serif';
    const wrapped = [];
    for (const rawLine of lines) {
      if (!rawLine.trim()) {
        wrapped.push('');
        continue;
      }
      let cur = '';
      for (const ch of rawLine) {
        const test = cur + ch;
        if (ctx.measureText(test).width > width - pad * 2) {
          wrapped.push(cur);
          cur = ch;
        } else {
          cur = test;
        }
      }
      if (cur) wrapped.push(cur);
    }
    const height = Math.max(180, pad * 2 + 44 + wrapped.length * lineHeight);
    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 18px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(isEnSpeech() ? 'Xiaohuiji AI Reply' : '小灰机 AI 回复快照', pad, pad + 14);
    ctx.strokeStyle = '#e5e7eb';
    ctx.beginPath();
    ctx.moveTo(pad, pad + 28);
    ctx.lineTo(width - pad, pad + 28);
    ctx.stroke();

    ctx.font = '16px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillStyle = '#111827';
    let y = pad + 58;
    for (const l of wrapped) {
      ctx.fillText(l, pad, y);
      y += lineHeight;
    }
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'xiaohuiji-reply-' + Date.now() + '.png';
    document.body.append(a);
    a.click();
    a.remove();
    row?.setAttribute('data-long-image-exported', '1');
    showToast(isEnSpeech() ? 'Long image exported' : '长图已生成并下载');
  }

  function findPrecedingUserQuery(row) {
    let cur = row?.previousElementSibling;
    while (cur) {
      if (cur.classList?.contains('ai-msg-user') || cur.classList?.contains('user-msg')) {
        return (cur.innerText || cur.textContent || '').trim();
      }
      cur = cur.previousElementSibling;
    }
    return '';
  }

  function attachActionBar(bubble, opts = {}) {
    if (!bubble || bubble.dataset.cleanBarAttached === '1') return;
    bubble.dataset.cleanBarAttached = '1';

    const bar = document.createElement('div');

    // Remove any legacy multi-button bars inside the bubble/row (including WeChat-copy / old toolbars)
    const row = opts.row || bubble.closest('.ai-msg, .chat-msg, [data-role="assistant"]');
    const legacySelectors = [
      '.v2-msg-actions',
      '.msg-action-bar',
      '.v2-legacy-actions',
      '.v2-answer-actions',
      '.ai-msg-actions',
      '.wechat-copy-bar',
      '.v2-message-actions',
      '[class*="action-bar"]',
      '[class*="msg-actions"]',
    ];
    const purgeLegacy = (root) => {
      if (!root || typeof root.querySelectorAll !== 'function') return;
      root.querySelectorAll(legacySelectors.join(',')).forEach((el) => {
        if (el === bar || el.classList?.contains(CLEAN_BAR_CLASS) || el.contains(bar)) return;
        const txt = (el.textContent || '').trim();
        if (
          el.matches?.('.v2-msg-actions, .msg-action-bar, .v2-legacy-actions, .v2-answer-actions, .ai-msg-actions, .wechat-copy-bar, .v2-message-actions') ||
          /复制转微信|生成长图/.test(txt)
        ) {
          el.remove();
        }
      });
      // Also remove standalone legacy buttons directly inside row/bubble
      root.querySelectorAll('button, a').forEach((btn) => {
        if (btn.closest('.' + CLEAN_BAR_CLASS)) return;
        const t = (btn.textContent || '').trim();
        if (t === '复制转微信' || (t === '生成长图' && !btn.closest('.v2-cab-menu'))) {
          const holder = btn.parentElement;
          btn.remove();
          if (holder && holder !== bubble && holder !== row && holder.children.length === 0 && !(holder.textContent || '').trim()) {
            holder.remove();
          }
        }
      });
    };
    purgeLegacy(bubble);
    purgeLegacy(row);

    const s = getStrings();
    bar.className = CLEAN_BAR_CLASS;
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', isEnSpeech() ? 'Message actions' : '消息操作');

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'v2-cab-btn v2-cab-copy';
    copyBtn.textContent = s.copy;
    copyBtn.addEventListener('click', async () => {
      const ok = await copyText(opts.text || extractBubbleText(bubble));
      if (ok) {
        copyBtn.textContent = s.copied;
        setTimeout(() => {
          copyBtn.textContent = getStrings().copy;
        }, 1400);
      } else {
        showToast(s.copyFail);
      }
    });

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'v2-cab-btn v2-cab-retry';
    retryBtn.textContent = s.retry;
    retryBtn.title = s.retryTitle;
    retryBtn.setAttribute('aria-label', s.retryTitle);
    retryBtn.addEventListener('click', () => {
      const prompt = opts.prompt || findPrecedingUserQuery(row);
      if (typeof opts.onRetry === 'function') opts.onRetry(prompt);
      else if (prompt) {
        window.dispatchEvent(new CustomEvent('v2-regenerate-message', { detail: { prompt, row, bubble } }));
      }
    });

    const likeBtn = document.createElement('button');
    likeBtn.type = 'button';
    likeBtn.className = 'v2-cab-btn v2-cab-like';
    likeBtn.textContent = s.like;
    likeBtn.title = s.likeTitle;
    likeBtn.setAttribute('aria-pressed', 'false');
    likeBtn.addEventListener('click', () => {
      const active = likeBtn.getAttribute('aria-pressed') === 'true';
      likeBtn.setAttribute('aria-pressed', String(!active));
      likeBtn.classList.toggle('is-selected', !active);
      dislikeBtn.setAttribute('aria-pressed', 'false');
      dislikeBtn.classList.remove('is-selected');
      if (!active) showToast(getStrings().likedToast);
    });

    const dislikeBtn = document.createElement('button');
    dislikeBtn.type = 'button';
    dislikeBtn.className = 'v2-cab-btn v2-cab-dislike';
    dislikeBtn.textContent = s.dislike;
    dislikeBtn.title = s.dislikeTitle;
    dislikeBtn.setAttribute('aria-pressed', 'false');
    dislikeBtn.addEventListener('click', () => {
      const active = dislikeBtn.getAttribute('aria-pressed') === 'true';
      dislikeBtn.setAttribute('aria-pressed', String(!active));
      dislikeBtn.classList.toggle('is-selected', !active);
      likeBtn.setAttribute('aria-pressed', 'false');
      likeBtn.classList.remove('is-selected');
      if (!active) showToast(getStrings().dislikedToast);
    });

    const moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.className = 'v2-cab-btn v2-cab-more';
    moreBtn.textContent = s.more;
    moreBtn.title = s.moreTitle;
    moreBtn.setAttribute('aria-haspopup', 'menu');
    moreBtn.setAttribute('aria-expanded', 'false');
    moreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (openMenuEl && openMenuEl.dataset.ownerId === bar.dataset.barId) {
        closeOpenMenu();
        moreBtn.setAttribute('aria-expanded', 'false');
        return;
      }
      closeOpenMenu();
      const cur = getStrings();
      const menu = document.createElement('div');
      menu.className = 'v2-cab-menu';
      menu.setAttribute('role', 'menu');
      menu.dataset.ownerId = bar.dataset.barId || (bar.dataset.barId = 'b_' + Math.random().toString(36).slice(2, 9));

      const imgItem = document.createElement('button');
      imgItem.type = 'button';
      imgItem.className = 'v2-cab-menu-item';
      imgItem.setAttribute('role', 'menuitem');
      imgItem.textContent = cur.longImage;
      imgItem.addEventListener('click', () => {
        closeOpenMenu();
        exportLongImage(bubble, row);
      });

      const speakItem = document.createElement('button');
      speakItem.type = 'button';
      speakItem.className = 'v2-cab-menu-item';
      speakItem.setAttribute('role', 'menuitem');
      speakItem.textContent = activeSpeakBtn === speakItem ? cur.stopSpeak : cur.speak;
      speakItem.addEventListener('click', () => {
        toggleSpeech(opts.text || extractBubbleText(bubble), speakItem);
        closeOpenMenu();
      });

      menu.append(imgItem, speakItem);
      bar.append(menu);
      openMenuEl = menu;
      moreBtn.setAttribute('aria-expanded', 'true');
    });

    bar.append(copyBtn, retryBtn, likeBtn, dislikeBtn, moreBtn);
    bubble.append(bar);
  }

  document.addEventListener('click', (e) => {
    if (openMenuEl && !openMenuEl.contains(e.target)) {
      closeOpenMenu();
    }
  });

  window.addEventListener('xhj-ui-lang-change', () => {
    stopSpeech();
    document.querySelectorAll('.' + CLEAN_BAR_CLASS).forEach((bar) => {
      const s = getStrings();
      const copyBtn = bar.querySelector('.v2-cab-copy');
      const retryBtn = bar.querySelector('.v2-cab-retry');
      const likeBtn = bar.querySelector('.v2-cab-like');
      const dislikeBtn = bar.querySelector('.v2-cab-dislike');
      const moreBtn = bar.querySelector('.v2-cab-more');
      if (copyBtn && copyBtn.textContent !== s.copied) copyBtn.textContent = s.copy;
      if (retryBtn) {
        retryBtn.title = s.retryTitle;
        retryBtn.setAttribute('aria-label', s.retryTitle);
      }
      if (likeBtn) likeBtn.title = s.likeTitle;
      if (dislikeBtn) dislikeBtn.title = s.dislikeTitle;
      if (moreBtn) moreBtn.title = s.moreTitle;
    });
  });

  window.V2MessageActions = {
    attachActionBar,
    extractBubbleText,
    stopSpeech,
    closeOpenMenu,
  };

  const messages = document.getElementById('aiMessages');
  if (messages) {
    const decorate = row => {
      if (!row.matches?.('.ai-msg-assistant') || row.id === 'aiLoading' || row.classList.contains('v2-welcome-msg')) return;
      const bubble = row.querySelector('.ai-msg-bubble');
      if (!bubble || !extractBubbleText(bubble)) return;
      attachActionBar(bubble, { row });
      row.querySelectorAll('.v2-message-actions').forEach(node => node.remove());
    };
    messages.querySelectorAll('.ai-msg-assistant').forEach(decorate);
    new MutationObserver(records => {
      const rows = new Set();
      for (const record of records) {
        const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
        if (target?.closest('.v2-clean-action-bar')) continue;
        const row = target?.closest('.ai-msg-assistant');
        if (row) rows.add(row);
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.matches('.ai-msg-assistant')) rows.add(node);
          node.querySelectorAll('.ai-msg-assistant').forEach(child => rows.add(child));
        }
      }
      rows.forEach(decorate);
    }).observe(messages, { childList: true, subtree: true });
    window.addEventListener('v2-message-promoted', event => {
      if (event.detail?.row) decorate(event.detail.row);
    });
  }

  window.addEventListener('v2-regenerate-message', event => {
    const input = document.getElementById('aiInput');
    const send = document.getElementById('aiSendBtn');
    if (!input || !send || !event.detail?.prompt || send.disabled) return;
    input.value = event.detail.prompt;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    send.click();
  });
})();
