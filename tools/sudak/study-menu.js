/* Safari can target a text node inside a hold control. Cancel the callout there
   as well, without cancelling pointer events, keyboard activation or scrolling. */
(() => {
  'use strict';
  const protect = e => {
    const target = e.target.nodeType === 1 ? e.target : e.target.parentElement;
    if (target?.closest('button,.wk-other summary,[data-rocket],.v9-grip')) e.preventDefault();
  };
  for (const name of ['selectstart','contextmenu','dragstart']) {
    document.addEventListener(name, protect, true);
  }
})();

// Display names only. The source lessons, section metadata and exports retain
// the original wording, including material in other languages.
window.StudyMenu = (() => {
  const labels = new Map([
    ['English','영어'], ['Bashkir','바시키르어'], ['Philosophy and ethics','철학과 윤리'],
    ['Philosophers','철학자'], ['Map of science','학문의 지도'], ['Theory of state and law','국가와 법 이론'],
    ['Forensic expertology','법과학 감정학'], ['Criminalistics','범죄 수사학'],
    ['Law and ethics of captivity','포로 관련 법과 윤리'], ['Hague and Geneva','헤이그와 제네바'],
    ['Architecture of security','안보 체계'], ['Tests','시험'],
    ['French · notebook','프랑스어 노트'], ['Expertology with Winnie-the-Pooh','곰돌이 푸와 배우는 감정학']
  ]);
  const title = name => {
    if (name === 'Экспертология с Винни-Пухом') return 'Expertology with Winnie-the-Pooh';
    if (name === 'Français · notebook') return 'French · notebook';
    return name;
  };
  const korean = section => labels.get(title(section.title)) || section.ko || '';
  const profile = p => ({dad:'Dad',mom:'Mom',serge:'Serge',yulia:'Yulia'}[p.id] || p.name);
  return Object.freeze({title,korean,profile});
})();
