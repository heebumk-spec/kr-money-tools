/* 초대한장 공유 초대장(view.html?d=IV1.…) — 링크 해독 · 카드 렌더 · 복사/캘린더/QR */
(function () {
  'use strict';

  var I = window.Invite;
  if (!I) return;
  var $ = function (id) { return document.getElementById(id); };
  var state = null;
  var code = '';

  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = text;
  }

  function setStatus(message) {
    var el = $('viewPolicy');
    if (el && message) el.textContent = message;
  }

  function currentUrl() {
    var loc = window.location || {};
    if (loc.href) return loc.href;
    return '';
  }

  function copy(text, message) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(String(text));
      setStatus(message);
      return;
    }
    var ta = document.createElement('textarea');
    ta.value = String(text);
    document.body.appendChild(ta);
    try {
      if (ta.select) ta.select();
      document.execCommand('copy');
      setStatus(message);
    } catch (e) {
      setStatus('복사하지 못했습니다. 주소를 직접 선택해 주세요.');
    }
    if (ta.remove) ta.remove();
  }

  function downloadFile(name, content, type) {
    try {
      var blob = new Blob([content], { type: type || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      return true;
    } catch (e) {
      return false;
    }
  }

  function showError(message) {
    var box = $('errorBox');
    var root = $('inviteRoot');
    var bar = $('viewBar');
    if (root) root.innerHTML = '';
    if (root) root.setAttribute('hidden', '');
    if (box) box.removeAttribute('hidden');
    if (bar) bar.setAttribute('hidden', '');
    setText('errorMsg', message || '링크가 손상되었거나 일부가 빠졌습니다. 보낸 사람에게 새 링크를 요청하세요.');
  }

  function render(state, shareHref) {
    var root = $('inviteRoot');
    if (root) root.innerHTML = I.renderCard(state, { qrText: shareHref, interactive: true, heading: 'h1' });
    var css = $('cardCss');
    if (css) css.textContent = I.cardCss();
    var qr = $('qrBox');
    if (qr) {
      try { qr.innerHTML = I.qrSvg(shareHref, { ecc: 'L', quiet: 2 }); } catch (e) { qr.innerHTML = ''; }
    }
    try {
      document.title = state.title + ' · 초대장';
      var meta = document.querySelector ? document.querySelector('meta[name="description"]') : null;
      if (meta && state.subtitle) meta.setAttribute('content', state.subtitle);
    } catch (e) { /* ignore */ }
    var edit = $('btnEdit');
    if (edit) edit.setAttribute('href', 'studio.html?d=' + code);
  }

  function onClick(e) {
    var el = e.target;
    if (!el || !el.closest) return;
    var copyBtn = el.closest('[data-copy]');
    if (copyBtn) {
      var which = copyBtn.getAttribute('data-copy');
      copy(I.copyText(state, which), which === 'account' ? '계좌번호를 복사했습니다.' : '주소를 복사했습니다.');
      return;
    }
    var id = el.getAttribute('id');
    if (id === 'btnCopyLink') { copy(currentUrl(), '초대장 링크를 복사했습니다.'); return; }
    if (id === 'btnIcs') {
      var ics = I.buildICS(state, currentUrl());
      if (!ics) { setStatus('초대장에 날짜가 없어 캘린더 파일을 만들 수 없습니다.'); return; }
      if (downloadFile(I.fileName(state, 'ics'), ics, 'text/calendar;charset=utf-8')) {
        setStatus('캘린더 파일(.ics)을 내려받았습니다. 열면 일정에 등록됩니다.');
      }
      return;
    }
    if (id === 'btnQr') {
      var panel = $('qrPanel');
      if (panel) {
        if (panel.hasAttribute('hidden')) panel.removeAttribute('hidden');
        else panel.setAttribute('hidden', '');
      }
      return;
    }
    if (id === 'btnPrint') {
      if (typeof window.print === 'function') window.print();
    }
  }

  function boot() {
    var search = (window.location && window.location.search) || '';
    var m = /[?&]d=([^&]+)/.exec(search);
    var raw = m ? decodeURIComponent(m[1]) : '';
    var result = I.decodeInvite(raw);
    if (!result.ok) {
      showError(result.error);
      return;
    }
    state = result.state;
    code = raw;
    var href = currentUrl() || ('view.html?d=' + raw);
    render(state, href);
    var host = document.body || document;
    if (host && host.addEventListener) host.addEventListener('click', onClick);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
