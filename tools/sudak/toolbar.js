// Rain is a per-profile layer. Turning it off restores the previous choice,
// including the automatic system appearance, even after a restart.
function isDark(){
  return !!state.rain || state.theme === 'dark' || (state.theme === 'auto' && systemDark());
}
function applyStudyPalette(doc, theme){
  var root = doc.documentElement;
  if(state.rain){
    root.setAttribute('data-theme','dark');
    root.setAttribute('data-weather','rain');
    if(doc !== document && doc.head && !doc.getElementById('study-rain-reader')){
      var style = doc.createElement('style');
      style.id = 'study-rain-reader';
      style.textContent = __RAIN_READER_CSS__;
      doc.head.appendChild(style);
    }
  }else{
    root.removeAttribute('data-weather');
    if(theme === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme',theme);
  }
}
function applyTheme(){
  var base = state.theme || 'auto', selected = state.rain ? 'rain' : base;
  applyStudyPalette(document, base);
  var theme = document.getElementById('themeBtn'), rain = document.getElementById('rainBtn');
  var dark = isDark();
  document.getElementById('themeIcon').innerHTML = dark ? SUN : MOON;
  theme.title = dark ? 'Switch to light · 라이트' : 'Switch to dark · 다크';
  theme.setAttribute('aria-label',theme.title);
  rain.setAttribute('aria-pressed', String(!!state.rain));
  rain.title = state.rain ? 'Restore previous theme · 이전 테마' : 'Rain · 비';
  Array.prototype.forEach.call(document.querySelectorAll('#themeSeg button'), function(b){
    var on = b.getAttribute('data-th') === selected;
    b.classList.toggle('on',on);
    b.setAttribute('aria-pressed',String(on));
  });
}
function setTheme(t){
  state.rain = t === 'rain';
  if(!state.rain) state.theme = t;
  save();
  applyTheme();
  themeFrame();
}
function drawSaveControl(button, busy){
  button.disabled = busy;
  button.setAttribute('aria-busy',String(busy));
  button.setAttribute('aria-label',busy ? 'Saving progress · 저장 중' : 'Hard save progress to GitHub · 저장');
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    (busy ? '<path d="M21 12a9 9 0 1 1-9-9"/>' :
      '<path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M8 3v6h8V3M7.5 21v-7h9v7M13 6v1"/>') + '</svg>';
}
