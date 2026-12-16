/* A focused view of the live Sudak card, including its original study controls. */
(function () {
  'use strict';

  // Keep the same stage keys in progress and sync. Both card sizes use this artwork.
  var grades = {
    look: ['Read', '읽기'], work: ['Review', '복습'], learn: ['Learn', '암기'],
    done: ['Got it', '완료'], '': ['Clear 2s', '초기화 2초'],
    glass: ['Glass', '유리'], close: ['Close', '닫기']
  };
  var art = {
    look:
      '<path fill="#69b2a5" d="M2 10q9-3 18 2 8-6 18-2v23q-10-2-18 2-8-4-18-2Z"/>' +
      '<path fill="#fff3cd" d="M5 6q8-2 15 4 6-5 15-4v22q-8-1-15 4-8-5-15-4Z"/>' +
      '<path d="M20 10v21M9 13l6 2m-6 4 6 2m10-1 6-2m-6 7 6-2" stroke-width="1.6"/>' +
      '<path fill="#f27058" d="M25 7q2-1 6-1v10l-3-2-3 3Z"/>',
    work:
      '<path d="M5 35c9-4 11 3 17-1s8-1 13-3" stroke-width="2.4"/>' +
      '<g transform="rotate(39 20 19)"><path fill="#fc8678" d="M15 10V4q0-3 5-3t5 3v6"/>' +
      '<path fill="#fff1c7" d="M15 27l5 11 5-11"/><path fill="#ffab4d" d="M15 10h10v18l-5-2-5 2Z"/>' +
      '<path d="M20 11v15" stroke="#fff2a3"/><path d="M19 35h2"/>' +
      '<path fill="#a6ddd6" d="M14 7h12v5H14Z"/></g>',
    learn:
      '<rect x="4" y="7" width="23" height="27" rx="4" fill="#8cd6ca" transform="rotate(-12 15 20)"/>' +
      '<rect x="10" y="5" width="24" height="28" rx="4" fill="#fff5d2" transform="rotate(10 22 19)"/>' +
      '<path fill="#ffc440" d="M24 10l-8 10 5 1-2 7 10-11-6-1Z"/>',
    done:
      '<path fill="#ef705b" d="M12 20 6 35l7-2 4 5 4-14 4 14 4-6 6 1-7-14Z"/>' +
      '<circle cx="20" cy="16" r="13.5" fill="#ffbe40"/>' +
      '<path fill="#fff0a4" d="m20 6 3.2 6.4 6.8 1-5 5 1.3 6.6-6.3-3.3-6.2 3.3 1.3-6.6-5-5 6.8-1Z" stroke-width="1.8"/>',
    '':
      '<path d="M16 33h18M28 28l2-2M34 22h2" stroke="#fff1d9"/>' +
      '<path fill="#ff9289" d="M5 22 21 5q3-3 6 0l8 7q2 2 0 5L19 33h-6l-8-7q-2-2 0-4Z"/>' +
      '<path fill="#fff2d4" d="m5 22 7-8 13 13-6 6h-6l-8-7q-2-2 0-4Z"/>' +
      '<path d="m18 13 5-5" stroke="#ffdcd5"/>',
    glass:
      '<rect x="11" y="10" width="24" height="26" rx="5" fill="#639ccb"/>' +
      '<rect x="5" y="4" width="24" height="26" rx="5" fill="#d6ffff" fill-opacity=".76"/>' +
      '<path d="m10 14 5-5m-4 12L22 10" stroke="#fff" stroke-width="3"/>' +
      '<path fill="#fff7b3" d="M28 15q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9Z" stroke-width="1.8"/>',
    close:
      '<rect x="5" y="5" width="30" height="30" rx="7" fill="#e5ffff"/>' +
      '<path d="m13 13 14 14m0-14L13 27" stroke-width="4"/>'
  };
  var active = null;

  function picture(stage) {
    return '<span class="sg-picture sg-' + (stage || 'clear') + '" aria-hidden="true">' +
      '<svg viewBox="0 0 40 40" fill="none" stroke="#38261e" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" focusable="false">' +
      art[stage] + '</svg></span>';
  }

  function drawButton(button, stage) {
    var names = grades[stage];
    button.lang = 'en';
    button.removeAttribute('title');
    button.setAttribute('aria-label', stage === '' ? 'Hold 2 seconds to clear · 2초간 눌러 초기화' : names.join(' · '));
    button.innerHTML = picture(stage) + '<span>' + names[0] + '</span><span lang="ko">' + names[1] + '</span>';
  }

  function paintMarker(marker, stage) {
    var selected = Boolean(stage && Object.prototype.hasOwnProperty.call(grades, stage));
    marker.style.visibility = selected ? 'visible' : 'hidden';
    marker.removeAttribute('title');
    marker.setAttribute('role', 'img');
    marker.setAttribute('aria-label', selected ? grades[stage].join(' · ') : '');
    marker.innerHTML = selected ? picture(stage) : '';
  }

  function focusQuietly(el) {
    if (el && el.isConnected) {
      try { el.focus({preventScroll: true}); } catch (e) { el.focus(); }
    }
  }

  function configureToggle(button, opened) {
    drawButton(button, opened ? 'close' : 'glass');
    button.setAttribute('aria-expanded', String(opened));
  }

  function updateGrade(row, stage) {
    row.classList.toggle('sg-has-stage', Boolean(stage && grades[stage]));
    row.querySelectorAll('[data-word-stage]').forEach(function (button) {
      var value = button.getAttribute('data-word-stage');
      if (!value) return;
      var current = value === stage;
      button.classList.toggle('on', current);
      button.setAttribute('aria-pressed', String(current));
    });
  }

  function bindHold(button, duration, onHold) {
    var timer = null, pointer = null, key = null, x = 0, y = 0;
    button.onclick = null;
    function stop() {
      if (timer === null) return;
      clearTimeout(timer);
      timer = null;
      key = null;
      var captured = pointer;
      pointer = null;
      if (captured !== null && button.hasPointerCapture && button.hasPointerCapture(captured)) {
        button.releasePointerCapture(captured);
      }
      button.classList.remove('sg-holding');
      window.removeEventListener('blur', stop);
      window.removeEventListener('pagehide', stop);
      window.removeEventListener('hashchange', stop);
      document.removeEventListener('visibilitychange', stop);
      window.removeEventListener('pointerdown', otherPointer, true);
    }
    function otherPointer(event) {
      if (event.pointerId !== pointer) stop();
    }
    function start() {
      button.classList.add('sg-holding');
      window.addEventListener('blur', stop);
      window.addEventListener('pagehide', stop);
      window.addEventListener('hashchange', stop);
      document.addEventListener('visibilitychange', stop);
      window.addEventListener('pointerdown', otherPointer, true);
      timer = setTimeout(function () {
        stop();
        if (button.isConnected && button.getClientRects().length && !document.hidden) onHold(button);
      }, duration);
    }
    button.addEventListener('pointerdown', function (event) {
      if (!event.isPrimary || event.button !== 0 || timer !== null) return;
      pointer = event.pointerId;
      x = event.clientX;
      y = event.clientY;
      try { button.setPointerCapture(pointer); } catch (e) {}
      start();
    });
    button.addEventListener('pointermove', function (event) {
      if (pointer !== event.pointerId) return;
      var bounds = button.getBoundingClientRect();
      if (Math.hypot(event.clientX - x, event.clientY - y) > 12 ||
          event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) stop();
    });
    ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture'].forEach(function (name) {
      button.addEventListener(name, function (event) { if (event.pointerId === pointer) stop(); });
    });
    button.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { stop(); return; }
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (timer !== null || event.repeat) return;
      key = event.key;
      start();
    });
    button.addEventListener('keyup', function (event) {
      if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
      if (event.key === key) stop();
    });
    button.addEventListener('blur', stop);
    button.addEventListener('contextmenu', function (event) { event.preventDefault(); });
    // A hold never uses a click. Suppress the emulated tap after touch release,
    // especially when the hold has revealed a new control under the finger.
    button.addEventListener('touchend', function (event) {
      if (event.cancelable) event.preventDefault();
    }, {passive:false});
    button.addEventListener('click', function (event) {
      // Activation requires a continuous hold, including with a keyboard.
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }

  function enhance(box, applyGrade) {
    if (!box) return;
    var cards = Array.from(box.querySelectorAll('.apack[data-apcode], .v9-story-only[data-v9-code]'));
    cards.forEach(function (card) {
      var row = card.querySelector('.word-stage-marks');
      if (!row || row.classList.contains('sg-grade-row')) return;
      row.classList.add('sg-grade-row');
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', 'Learning stage · 학습 단계');
      var selected = row.querySelector('[data-word-stage].on');
      row.querySelectorAll('[data-word-stage]').forEach(function (button) {
        var stage = button.getAttribute('data-word-stage');
        if (!Object.prototype.hasOwnProperty.call(grades, stage)) return;
        drawButton(button, stage);
        if (!stage) bindHold(button, 2000, applyGrade);
        else button.onclick = function () { applyGrade(button); };
      });
      updateGrade(row, selected ? selected.getAttribute('data-word-stage') : '');
      if (card.classList.contains('v9-story-only')) {
        row.style.gridTemplateColumns = 'repeat(5, minmax(0, 1fr))';
        return;
      }
      var button = document.createElement('button');
      button.className = 'word-stage-btn sudak-glass-toggle';
      button.type = 'button';
      button.setAttribute('aria-haspopup', 'dialog');
      configureToggle(button, false);
      button.addEventListener('click', function () {
        if (active && active.card === card) close(true);
        else open(card, button, true);
      });
      row.appendChild(button);
    });
    // A full Sudak refresh can replace an open card, such as when starting a recall check.
    if (active && !active.dialog.isConnected) {
      var code = active.code, stage = active.lastStage;
      close(false);
      var card = cards.find(function (item) { return item.getAttribute('data-apcode') === code; });
      var toggle = card && card.querySelector('.sudak-glass-toggle');
      if (toggle) {
        open(card, toggle, false);
        if (stage != null) focusQuietly(card.querySelector('[data-word-stage="' + stage + '"]'));
      }
    }
  }

  function fit() {
    if (!active) return;
    var a = active, viewport = window.visualViewport;
    a.frame = 0;
    var dialog = a.dialog, stage = a.stage, canvas = a.canvas, card = a.card;
    // iOS may change the visual viewport as the keyboard or browser bars move.
    if (viewport) {
      dialog.style.width = viewport.width + 'px';
      dialog.style.height = viewport.height + 'px';
      dialog.style.top = viewport.offsetTop + 'px';
      dialog.style.left = viewport.offsetLeft + 'px';
    }
    var padding = getComputedStyle(dialog);
    var availWidth = Math.max(1, dialog.clientWidth - parseFloat(padding.paddingLeft) - parseFloat(padding.paddingRight) - 2);
    var availHeight = Math.max(1, dialog.clientHeight - parseFloat(padding.paddingTop) - parseFloat(padding.paddingBottom) - 2);
    var natural = Math.min(680, availWidth), words = card.querySelector('.v11-word-list');
    var count = words ? words.children.length : 0, best = null;
    // For a long subdivision, try columns before shrinking the type. Reading order stays vertical.
    var maxColumns = Math.min(4, Math.max(1, Math.ceil(count / 9)));
    function setLayout(width, columns) {
      canvas.style.width = width + 'px';
      if (words) words.style.columnCount = String(columns);
    }
    for (var columns = 1; columns <= maxColumns; columns++) {
      var width = columns === 1 ? natural : Math.max(natural, columns * 292);
      setLayout(width, columns);
      var usedWidth = Math.max(canvas.offsetWidth, card.scrollWidth), height = canvas.offsetHeight;
      var scale = Math.min(1, availWidth / usedWidth, availHeight / Math.max(1, height));
      if (!best || scale > best.scale * 1.025) best = {width: width, used: usedWidth, height: height, columns: columns, scale: scale};
      if (scale >= .999) break;
    }
    setLayout(best.width, best.columns);
    stage.style.width = (best.used * best.scale) + 'px';
    stage.style.height = (best.height * best.scale) + 'px';
    canvas.style.transform = 'scale(' + best.scale + ')';
  }

  function requestFit() {
    if (active && !active.frame) active.frame = requestAnimationFrame(fit);
  }

  function close(restoreFocus) {
    var a = active;
    if (!a) return;
    active = null;
    if (a.frame) cancelAnimationFrame(a.frame);
    if (a.observer) a.observer.disconnect();
    window.removeEventListener('resize', requestFit);
    if (window.visualViewport) {
      visualViewport.removeEventListener('resize', requestFit);
      visualViewport.removeEventListener('scroll', requestFit);
    }
    if (a.dialog.open && a.dialog.close) a.dialog.close();
    var list = a.card.querySelector('.v11-word-list');
    if (list) list.style.removeProperty('column-count');
    if (a.themeMeta) a.themeMeta.content = a.themeBefore;
    configureToggle(a.button, false);
    if (a.placeholder.isConnected) a.placeholder.replaceWith(a.card);
    a.dialog.remove();
    document.documentElement.classList.remove('sg-view-open');
    if (restoreFocus) focusQuietly(a.button);
  }

  function open(card, button, animate) {
    if (active) close(false);
    var origin = card.getBoundingClientRect(), parent = card.parentNode;
    var placeholder = document.createElement('div');
    placeholder.style.height = card.offsetHeight + 'px';
    placeholder.setAttribute('aria-hidden', 'true');
    var dialog = document.createElement('dialog');
    dialog.id = 'sudak-glass-dialog';
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', 'Glass · 유리 · ' + (card.querySelector('.v11-section-name') || card.querySelector('.kh .tt')).textContent + ' · ' + card.getAttribute('data-apcode'));
    var stage = document.createElement('div'), canvas = document.createElement('div');
    stage.className = 'sg-fit-stage';
    canvas.className = 'sg-fit-canvas';
    stage.appendChild(canvas);
    dialog.appendChild(stage);
    parent.insertBefore(placeholder, card);
    parent.appendChild(dialog);
    canvas.appendChild(card);
    var a = active = {card: card, button: button, code: card.getAttribute('data-apcode'), dialog: dialog, placeholder: placeholder, stage: stage, canvas: canvas, frame: 0};
    a.themeMeta = document.querySelector('meta[name="theme-color"]');
    if (a.themeMeta) { a.themeBefore = a.themeMeta.content; a.themeMeta.content = '#000000'; }
    document.documentElement.classList.add('sg-view-open');
    configureToggle(button, true);
    // This stays in #allBox so note expansion, inputs and original event handlers keep working.
    if (dialog.showModal) dialog.showModal();
    else { dialog.setAttribute('open', ''); dialog.setAttribute('role', 'dialog'); }
    focusQuietly(button);
    fit();
    if (animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && stage.animate) {
      var end = stage.getBoundingClientRect();
      var dx = origin.left + origin.width / 2 - end.left - end.width / 2;
      var dy = origin.top + origin.height / 2 - end.top - end.height / 2;
      // A tall pack can start several screens above its own button. Keep its lift visible.
      dx = Math.max(-30, Math.min(30, dx * .2));
      dy = Math.max(-40, Math.min(40, dy * .2));
      var initial = Math.max(.85, Math.min(1, origin.width / Math.max(1, end.width))) * .96;
      stage.animate([
        {transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + initial + ')', opacity: .22},
        {transform: 'translate(0,0) scale(1)', opacity: 1}
      ], {duration: 460, easing: 'cubic-bezier(.19,.82,.25,1)'});
      card.classList.add('sg-forming');
      card.addEventListener('animationend', function done() { card.classList.remove('sg-forming'); }, {once: true});
    }
    if (window.ResizeObserver) {
      a.observer = new ResizeObserver(requestFit);
      a.observer.observe(card);
    }
    window.addEventListener('resize', requestFit);
    if (window.visualViewport) {
      visualViewport.addEventListener('resize', requestFit);
      visualViewport.addEventListener('scroll', requestFit);
    }
    dialog.addEventListener('cancel', function (event) { event.preventDefault(); close(true); });
    dialog.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); }
    });
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) { close(true); return; }
      var grade = event.target.closest('[data-word-stage]');
      a.lastStage = grade ? grade.getAttribute('data-word-stage') : null;
      if (grade) return;
      // Return the card to its siblings before the existing list handles reordering.
      if (event.target.closest('[data-v9-step]')) close(false);
      else requestFit();
    }, true);
    dialog.addEventListener('pointerdown', function (event) {
      if (event.target.closest('[data-v9-grab]')) close(false);
    }, true);
  }

  window.addEventListener('hashchange', function () { if (active && location.hash !== '#/all') close(false); });
  window.SudakGlass = {enhance: enhance, drawButton: drawButton, updateGrade: updateGrade, paintMarker: paintMarker,
    gradeName: function (stage) { return grades[stage].slice(); },
    bindHold: bindHold, close: function () { close(true); }};
})();
