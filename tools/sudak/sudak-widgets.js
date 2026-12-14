/* Export the active Sudak words to an iScreen photo widget or a private Scriptable widget. */
(() => {
  'use strict';
  const scriptSource = __STUDY_SCRIPTABLE_SOURCE__;
  const format = 'study-sudak-widget/1';
  const scriptName = 'Study-Sudak';

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (Array.isArray(text)) node.append(text[0], korean(text[1]));
    else if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function korean(text) {
    const node = element('small', text, 'swid-ko');
    node.lang = 'ko';
    return node;
  }
  function action(label, handler, className = 'btn sec') {
    const node = element('button', label, className);
    node.type = 'button';
    node.addEventListener('click', handler);
    return node;
  }
  function link(label, url, className) {
    const node = element('a', label, className);
    node.href = url;
    return node;
  }

  function lines(ctx, text, width) {
    const result = [];
    let line = '';
    for (const word of text.trim().split(/\s+/u)) {
      if (!word) continue;
      const next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width <= width) { line = next; continue; }
      if (line) result.push(line);
      line = '';
      for (const ch of word) {
        if (line && ctx.measureText(line + ch).width > width) {
          result.push(line);
          line = '';
        }
        line += ch;
      }
    }
    if (line) result.push(line);
    return result;
  }
  function drawText(ctx, text, x, y, width, height, weight, size, minSize, ink) {
    let rows, leading, allowed;
    for (;;) {
      ctx.font = weight + ' ' + size + 'px -apple-system, BlinkMacSystemFont, Arial, sans-serif';
      leading = Math.ceil(size * 1.16);
      allowed = Math.max(1, Math.floor(height / leading));
      rows = lines(ctx, text, width);
      if (rows.length <= allowed || size <= minSize) break;
      size = Math.max(minSize, size - 2);
    }
    if (rows.length > allowed) {
      rows = rows.slice(0, allowed);
      const chars = [...rows[rows.length - 1]];
      while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop();
      rows[rows.length - 1] = chars.join('') + '…';
    }
    ctx.fillStyle = ink;
    rows.forEach((value, i) => ctx.fillText(value, x, y + i * leading));
    return rows.length * leading;
  }
  function paint(canvas, row, wide) {
    const w = wide ? 1280 : 880, h = wide ? 600 : 880, pad = wide ? 66 : 64;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.textBaseline = 'top';
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#2d2823'); bg.addColorStop(1, '#151412');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const width = w - 2 * pad;
    drawText(ctx, row[2] || 'Судак', pad, pad, width, h * 0.09, 600, wide ? 38 : 36, 27, '#e2bc8c');
    const divider = pad + (wide ? 65 : 68);
    ctx.fillStyle = '#665746';
    ctx.fillRect(pad, divider, width, 2);
    const top = divider + (wide ? 35 : 57);
    const used = drawText(ctx, row[0], pad, top, width, h * 0.34, 700, wide ? 91 : 88, 44, '#fbf3df');
    const next = top + used + (wide ? 16 : 28);
    drawText(ctx, row[1], pad, next, width, h - pad - next, 400, wide ? 51 : 49, 29, '#e4d7c1');
  }
  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = link('', url);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function copy(text, status, label) {
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('manual');
      await navigator.clipboard.writeText(text);
      status.replaceChildren(element('span', label));
    } catch (_) {
      const field = element('textarea');
      field.value = text;
      field.readOnly = true;
      field.setAttribute('aria-label', 'Text to copy · 복사할 텍스트');
      status.replaceChildren(field);
      field.focus();
      field.select();
      if (document.execCommand && document.execCommand('copy')) status.replaceChildren(element('span', label));
      else status.append(element('p', ['Tap Copy to copy the selection.', '선택한 텍스트를 복사하려면 복사를 누르세요.']));
    }
  }

  function showPhotos(host, words) {
    if (!words.length) {
      host.append(element('p', ['Add a lesson with words to today’s plan in Packs, then reopen iPhone widgets in Cloud.', '팩에서 오늘 일정에 단어가 있는 수업을 추가한 뒤 클라우드에서 iPhone 위젯을 다시 여세요.']));
      return;
    }
    const controls = element('div', '', 'swid-fields');
    const wordLabel = element('label', ['Card', '카드']), sizeLabel = element('label', ['Widget size', '위젯 크기']);
    const choice = element('select'), size = element('select');
    const groups = new Map();
    words.forEach((row, index) => {
      const section = row[2] || 'Sudak · 수다크';
      if (!groups.has(section)) {
        const group = element('optgroup'); group.label = section;
        groups.set(section, group); choice.append(group);
      }
      const option = element('option', row[0]);
      option.value = String(index);
      groups.get(section).append(option);
    });
    [['small','Square · 정사각형'],['medium','Medium · 중간']].forEach(([id,title]) => {
      const option = element('option', title); option.value = id; size.append(option);
    });
    wordLabel.append(choice); sizeLabel.append(size); controls.append(wordLabel, sizeLabel);
    const canvas = element('canvas', '', 'swid-preview');
    canvas.setAttribute('role', 'img');
    const status = element('p', '', 'swid-status');
    status.setAttribute('role', 'status');
    let revision = 0, blob, file, canShare;
    const save = action(['Save card as PNG', '카드를 PNG로 저장'], async () => {
      if (!blob) return;
      if (canShare) {
        try { await navigator.share({files: [file], title: words[Number(choice.value)][0]}); return; }
        catch (e) { if (e.name === 'AbortError') return; }
      }
      saveBlob(blob, 'Sudak-' + (Number(choice.value) + 1) + '-' + size.value + '.png');
      status.replaceChildren(element('span', [
        'On iPhone, open the downloaded PNG in Files and save it to Photos.',
        '아이폰의 파일 앱에서 다운로드한 PNG를 열어 사진 앱에 저장하세요.'
      ]));
    }, 'btn');
    function redraw() {
      const token = ++revision, index = Number(choice.value) || 0, row = words[index];
      save.disabled = true; blob = null;
      status.textContent = '';
      paint(canvas, row, size.value === 'medium');
      canvas.setAttribute('aria-label', row[0] + ' — ' + row[1]);
      canvas.toBlob(result => {
        if (token !== revision || !host.isConnected) return;
        if (!result) { status.replaceChildren(element('span', ['Couldn’t create the PNG. Select the card again.', 'PNG를 만들 수 없습니다. 카드를 다시 선택하세요.'])); return; }
        blob = result;
        canShare = false;
        if (typeof File === 'function' && navigator.share && navigator.canShare) {
          file = new File([result], 'Sudak-' + (index + 1) + '-' + size.value + '.png', {type:'image/png'});
          try { canShare = navigator.canShare({files: [file]}); } catch (_) {}
        }
        save.disabled = false;
      }, 'image/png');
    }
    const guide = element('ol', '', 'swid-guide');
    for (const text of [
      ['Save the card to Photos. For an album, save several cards one at a time.',
       '카드를 사진 앱에 저장하세요. 앨범을 만들려면 카드를 한 장씩 여러 장 저장하세요.'],
      ['In iScreen, open Photos or Album, choose your cards and tap Save to My Widgets.',
       'iScreen에서 Photos 또는 Album을 열고 카드를 선택한 뒤 Save to My Widgets를 누르세요.'],
      ['Touch and hold an empty area of the Home Screen. Add an iScreen widget of the same size and choose your saved template in its settings.',
       '홈 화면의 빈 곳을 길게 누르세요. 같은 크기의 iScreen 위젯을 추가하고 위젯 설정에서 저장한 템플릿을 선택하세요.']
    ]) guide.append(element('li', text));
    host.append(controls, canvas, save, status, guide);
    choice.onchange = size.onchange = redraw;
    redraw();
  }

  function showScript(host, words) {
    const how = element('details', '', 'swid-install');
    how.append(element('summary', ['Set up Scriptable on iPhone', '아이폰에서 Scriptable 설정하기']));
    const steps = element('ol', '', 'swid-guide');
    const install = element('li');
    const app = link('Scriptable', 'https://apps.apple.com/app/id1405459188');
    app.target = '_blank'; app.rel = 'noopener';
    install.append('Install ', app, ' and open it once.', korean('Scriptable을 설치하고 한 번 실행하세요.'));
    const make = element('li');
    make.append('Copy the code, ', link('create a script', 'scriptable:///add'), ', paste the code and save as Study-Sudak.',
      korean('코드를 복사한 뒤 새 스크립트에 붙여넣고 Study-Sudak이라는 이름으로 저장하세요.'));
    steps.append(install, make, element('li', [
      'Return here to import the words below. Add a Scriptable widget to your Home Screen and select Study-Sudak in its settings. On the Lock Screen, use the inline or rectangular widget.',
      '여기로 돌아와 아래 버튼으로 단어를 가져오세요. 홈 화면에 Scriptable 위젯을 추가하고 설정에서 Study-Sudak을 선택하세요. 잠금 화면에서는 한 줄 또는 직사각형 위젯을 사용하세요.'
    ]));
    const codeStatus = element('div', '', 'swid-status'); codeStatus.setAttribute('role', 'status');
    const getCode = action(['Copy code', '코드 복사'], () => copy(scriptSource, codeStatus, ['Code copied.', '코드를 복사했습니다.']));
    how.append(steps, getCode, codeStatus);
    const caption = element('p', words.length ? [
      'The widget cycles through these words and translations. iOS decides when to refresh it.',
      '위젯에 단어와 번역이 번갈아 표시됩니다. 새로 고침 시점은 iOS에서 결정합니다.'
    ] : [
      'No words selected. Importing an empty list clears the widget.',
      '선택한 단어가 없습니다. 빈 목록을 가져오면 위젯의 단어가 모두 삭제됩니다.'
    ]);
    const copyStatus = element('div', '', 'swid-status'); copyStatus.setAttribute('role', 'status');
    const push = action(['1. Copy words (' + words.length + ')', '단어 복사'], () => copy(JSON.stringify({format, words}), copyStatus,
      ['Words copied. Import them in Scriptable.', '단어를 복사했습니다. Scriptable에서 가져오세요.']), 'btn');
    const open = link(['2. Import into Scriptable', 'Scriptable로 가져오기'], 'scriptable:///run/' + scriptName + '?import=1', 'btn sec');
    const actions = element('div', '', 'swid-actions'); actions.append(push, open);
    host.append(how, caption, actions, copyStatus, element('p', [
      'Repeat these steps when you change your lessons. Tap the widget to open Sudak.',
      '수업을 변경하면 단어를 다시 가져오세요. 위젯을 누르면 수다크가 열립니다.'
    ]));
  }

  function mount(entries) {
    const wallpapers = document.getElementById('cloudWallpapers');
    if (document.getElementById('cloudWidgets')) return;
    const title = ['iPhone widgets', 'iPhone 위젯'];
    const launcher = action('', () => {
      // Resolve today's active lessons on every open, even before the first
      // visit to Sudak. Safari doesn't always focus buttons tapped by touch.
      launcher.focus({preventScroll:true});
      const words = entries().filter(e => e && String(e.answer || '').trim()).map(e =>
        [studyPairedWord(String(e.answer), e.ba), String(e.clue || ''), String(e.section || '')]);
      v7OpenDialog(title[0], '');
      document.getElementById('v7DialogTitle').append(korean(title[1]));
      const root = document.getElementById('v7DialogBody');
      const tabbar = element('div', '', 'swid-tabs');
      tabbar.setAttribute('role', 'group');
      tabbar.setAttribute('aria-label', 'Widget app · 위젯 앱');
      const host = element('div', '', 'swid-content');
      const tabs = [action(['iScreen', '사진 위젯'], () => select(0)), action(['Scriptable', '단어 위젯'], () => select(1))];
      function select(idx) {
        tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === idx)));
        host.replaceChildren();
        if (idx === 0) showPhotos(host, words); else showScript(host, words);
      }
      tabbar.append(...tabs); root.append(tabbar, host); select(0);
    }, 'swid-launch');
    launcher.id = 'cloudWidgets';
    launcher.setAttribute('aria-haspopup', 'dialog');
    launcher.setAttribute('aria-controls', 'v7Dialog');
    const icon = element('span', '', 'cloud-w-mark');
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
      '<rect x="2" y="3" width="20" height="10" rx="2.5"/><path d="m3 12 5-5 4 4 3-3 6 4"/>' +
      '<rect x="2" y="16.5" width="8" height="5" rx="1.5"/><path d="M14 17h8m-8 4h5"/></svg>';
    const caption = element('span');
    caption.append(element('b', title[0]), korean(title[1]));
    launcher.append(icon, caption, wallpapers.querySelector('svg').cloneNode(true));
    wallpapers.after(launcher);
  }
  window.SudakWidgets = Object.freeze({mount});
})();
