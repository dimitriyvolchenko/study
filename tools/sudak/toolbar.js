// Keep the existing per-profile Auto and Rain preferences. The two new
// palettes share dark-mode semantics with every embedded lesson template.
// The Sudak word list has its own temporary palette. A save or a profile
// sync while reading must never replace the theme used in the other tabs.
var sudakListTheme = null;
function studyAppearance(){
  return sudakListTheme || (state.rain ? 'rain' : state.theme || 'auto');
}
function isDark(){
  var theme = studyAppearance();
  return theme === 'auto' ? systemDark() : theme !== 'light';
}
function applyStudyPalette(doc, theme){
  var root = doc.documentElement;
  var weather = state.rain ? 'rain' : theme;
  if (doc === document && sudakListTheme) weather = theme = sudakListTheme;
  if (['rain','night','dusk'].includes(weather)) {
    root.dataset.theme = 'dark';
    root.dataset.weather = weather;
    if (doc !== document && doc.head && !doc.getElementById('study-weather-reader')) {
      var style = doc.createElement('style');
      style.id = 'study-weather-reader';
      style.textContent = __RAIN_READER_CSS__;
      doc.head.appendChild(style);
    }
  } else {
    root.removeAttribute('data-weather');
    if (theme === 'auto') root.removeAttribute('data-theme');
    else root.dataset.theme = theme;
  }
}
function dockStudyTheme(host){
  var button = document.getElementById('themeBtn');
  if (host && button.parentNode !== host) {
    host.insertBefore(button, host.querySelector('#ringBtn,.v10-hard-save,#studyFreezeButton'));
  }
}
var studyThemePicker = (function(){
  const button = document.getElementById('themeBtn');
  const controls = Array.from(document.querySelectorAll('#themeSeg button'));
  const layer = document.createElement('div'), menu = document.createElement('div');
  layer.id = 'themeLayer';
  layer.hidden = true;
  menu.id = 'themeMenu';
  menu.setAttribute('role','menu');
  menu.setAttribute('aria-label','Theme · 테마');
  layer.append(menu);
  document.body.append(layer);
  button.type = 'button';
  button.setAttribute('aria-controls',menu.id);
  button.setAttribute('aria-haspopup','menu');
  button.setAttribute('aria-expanded','false');
  const choices = controls.filter(b=>b.dataset.th !== 'auto').map(control=>{
    const item = control.cloneNode(true);
    item.tabIndex = -1;
    item.setAttribute('role','menuitemradio');
    item.onclick = () => { close(true); setTheme(item.dataset.th); };
    menu.append(item);
    return item;
  });
  function close(restore){
    if (layer.hidden) return;
    layer.hidden = true;
    button.setAttribute('aria-expanded','false');
    if (restore) button.focus({preventScroll:true});
  }
  function position(){
    if (layer.hidden) return;
    const rect = button.getBoundingClientRect();
    const top = rect.bottom + 5;
    const left = Math.max(10,Math.min(rect.right - menu.offsetWidth + 34, layer.clientWidth - menu.offsetWidth - 10));
    menu.style.top = top + 'px';
    menu.style.left = left + 'px';
    menu.style.maxHeight = 'calc(100% - ' + (top + 12) + 'px - env(safe-area-inset-bottom, 0px))';
  }
  function open(){
    layer.hidden = false;
    button.setAttribute('aria-expanded','true');
    position();
    (menu.querySelector('[aria-checked=true]') || choices[0]).focus({preventScroll:true});
    document.activeElement.scrollIntoView({block:'nearest'});
  }
  button.onclick = () => layer.hidden ? open() : close(true);
  button.onkeydown = e => {
    if (['ArrowDown','ArrowUp'].includes(e.key)) { e.preventDefault(); open(); }
  };
  menu.onkeydown = e => {
    const index = choices.indexOf(document.activeElement);
    const count = choices.length;
    const keys = {ArrowDown:(index+1)%count,ArrowUp:(index+count-1)%count,Home:0,End:count-1};
    if (e.key === 'Tab') { close(true); return; }
    if (e.key === 'Escape') close(true);
    else if (Object.prototype.hasOwnProperty.call(keys,e.key)) choices[keys[e.key]].focus();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  layer.onclick = e => { if (e.target === layer) close(true); };
  window.addEventListener('resize',position);
  window.addEventListener('hashchange',()=>close(false));
  window.addEventListener('pagehide',()=>close(false));
  return selected => {
    const effective = selected === 'auto' ? (isDark() ? 'dark' : 'light') : selected;
    const current = choices.find(b=>b.dataset.th === effective) || choices[0];
    document.getElementById('themeIcon').innerHTML = current.querySelector('svg').innerHTML;
    button.title = 'Theme · ' + current.dataset.name + ' · 테마';
    button.setAttribute('aria-label', button.title);
    for (const option of choices) option.setAttribute('aria-checked', String(option === current));
    for (const control of controls) {
      const active = control.dataset.th === selected;
      control.classList.toggle('on',active);
      control.setAttribute('aria-pressed',String(active));
    }
  };
})();
function applyTheme(){
  applyStudyPalette(document, state.theme || 'auto');
  studyThemePicker(studyAppearance());
  if (!document.documentElement.matches('.sg-view-open,.sp-open')) {
    const bar = getComputedStyle(document.documentElement).getPropertyValue('--study-bar');
    document.querySelector('meta[name="theme-color"]').content = bar.trim() || '#d9342b';
  }
  if (document.body.classList.contains('reading')) themeFrame();
}
function setTheme(t){
  if (sudakListTheme) {
    sudakListTheme = t;
    applyTheme();
    return;
  }
  state.rain = t === 'rain';
  if (!state.rain) state.theme = t;
  save();
  applyTheme();
}
function drawSaveControl(button, busy){
  button.disabled = busy;
  button.setAttribute('aria-busy',String(busy));
  button.setAttribute('aria-label',busy ? 'Saving progress · 저장 중' : 'Hard save progress to GitHub · 저장');
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    (busy ? '<path d="M21 12a9 9 0 1 1-9-9"/>' :
      '<path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M8 3v6h8V3M7.5 21v-7h9v7M13 6v1"/>') + '</svg>';
}
