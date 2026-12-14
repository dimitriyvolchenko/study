// The home-screen badge follows the actual Sudak list. It never changes a
// lesson, opts into push messages, or stores notification permissions in sync.
(() => {
  'use strict';
  const supported = typeof navigator.setAppBadge === 'function';
  let panel, number, status, enable;
  let queued = false, writing = false, requesting = false;
  let desired, written, failed = false;

  function countLessons() {
    const codes = new Set();
    // Use the same two sources as Sudak, even when a different tab is open.
    for (const group of allGroups()) {
      for (const {it} of group.list) codes.add(it.c);
    }
    for (const item of StudyWeek.reading()) codes.add(item.code);
    return codes.size;
  }

  function mount() {
    panel = document.createElement('section');
    panel.id = 'sudakBadgePanel';
    panel.className = 'panel';
    panel.setAttribute('aria-labelledby','sudakBadgeTitle');
    panel.innerHTML =
      '<div class="ph"><span id="sudakBadgeTitle">Sudak badge</span><span class="ko" lang="ko">수다크 배지</span></div>' +
      '<div class="pb"><div class="sudak-badge-summary"><b id="sudakBadgeCount"></b>' +
      '<span>Lessons in Sudak<small lang="ko">수다크 수업 수</small></span></div>' +
      '<p id="sudakBadgeStatus" role="status"><span lang="en"></span><span lang="ko"></span></p>' +
      '<button type="button" id="enableSudakBadge" class="btn sec" hidden>' +
      'Enable badge<span class="sm-sub" lang="ko">배지 켜기</span></button></div>';
    number = panel.querySelector('#sudakBadgeCount');
    status = panel.querySelector('#sudakBadgeStatus');
    enable = panel.querySelector('#enableSudakBadge');
    enable.onclick = ask;
    document.getElementById('navOrderPanel').after(panel);
  }

  async function ask() {
    if (requesting || !supported || window.Notification?.permission !== 'default') return;
    requesting = true;
    enable.disabled = true;
    try {
      // iOS requires a direct user gesture for the notification permission
      // that also governs badges. No background subscription is created.
      await Notification.requestPermission();
    } catch (_) {
      failed = true;
    } finally {
      requesting = false;
      enable.disabled = false;
      refresh(true);
    }
  }

  function paint(count) {
    if (!PROF) return;
    if (!panel) mount();
    const permission = window.Notification?.permission;
    const mayAsk = supported && permission === 'default' &&
      typeof window.Notification?.requestPermission === 'function';
    const [en, ko] = !supported ?
      ['Open Study from the Home Screen on a device that supports badges.',
       '배지를 지원하는 기기에서 홈 화면의 Study를 열어 주세요.'] :
      permission === 'denied' ?
      ['Allow notifications and badges for Study in Settings.',
       '설정에서 Study 알림과 배지를 허용해 주세요.'] :
      mayAsk ?
      ['On iPhone, allow notifications to show the badge. Study sends no alerts.',
       'iPhone에서 배지를 보려면 알림을 허용하세요. Study는 알림을 보내지 않습니다.'] :
      failed ?
      ['Could not update the badge. Check Settings and reopen Study.',
       '배지를 업데이트할 수 없습니다. 설정을 확인하고 Study를 다시 열어 주세요.'] :
      ['The count includes other days in Sudak. If the badge is missing, check Badges in Settings.',
       '수다크에 추가한 다른 요일의 수업도 포함됩니다. 배지가 보이지 않으면 설정을 확인하세요.'];
    if (number.textContent !== String(count)) number.textContent = String(count);
    if (status.firstChild.textContent !== en) status.firstChild.textContent = en;
    if (status.lastChild.textContent !== ko) status.lastChild.textContent = ko;
    if (enable.hidden === mayAsk) enable.hidden = !mayAsk;
  }

  async function update() {
    queued = false;
    const profile = readProfile();
    // A former tab must not overwrite the badge after a profile switch.
    if (profile && profile !== CURP) return;
    desired = profile && PROF ? countLessons() : 0;
    paint(desired);
    if (!supported || writing) return;
    writing = true;
    try {
      // A fast move, deletion or day switch can arrive during an OS call.
      // Serialize requests and apply only the newest remaining count.
      while (written !== desired) {
        const next = desired;
        try {
          if (next || typeof navigator.clearAppBadge !== 'function') await navigator.setAppBadge(next);
          else await navigator.clearAppBadge();
          written = next;
          failed = false;
        } catch (_) {
          written = undefined;
          failed = true;
        }
        paint(desired);
        if (next === desired) break;
      }
    } finally {
      writing = false;
    }
  }

  function refresh(force = false) {
    if (force) written = undefined;
    if (queued) return;
    queued = true;
    queueMicrotask(update);
  }

  window.SudakBadge = Object.freeze({refresh});
  // Rebuild covers startup, imported courses and the app's local day change.
  // A merge can also land during editing, when normal rendering is deferred.
  const build = rebuild, merge = mergeProgress, logout = clearProfile;
  rebuild = function () { build(); refresh(); };
  mergeProgress = function (data) { const result = merge(data); refresh(); return result; };
  clearProfile = function () { logout(); refresh(true); };
  window.addEventListener('storage', e => { if (e.key === PKEY) refresh(); });
  window.addEventListener('pageshow', e => { if (e.persisted) refresh(true); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh(true);
  });
})();
