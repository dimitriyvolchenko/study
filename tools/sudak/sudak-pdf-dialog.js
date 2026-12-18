/* Preview and export are local. Keep a fresh user gesture for Save / Share:
   Safari can drop the original activation while a long pack is rendering. */
(() => {
  'use strict';
  const {pair}=StudyWeek;
  const {defaults,draw,build}=SudakPDF;
  const pref='study.sudak.pdf.stand.v1';
  const controls = [
    ['size','Frame size','프레임 크기',90,110],
    ['x','Left / right','좌우 위치',-40,40],
    ['y','Up / down','상하 위치',-48,48]
  ];
  function readSettings() {
    const result={...defaults};
    try {
      const saved=JSON.parse(localStorage.getItem(pref));
      if (['auto','left','right','portrait'].includes(saved?.angle)) result.angle=saved.angle;
      for (const [field,,,lo,hi] of controls) {
        if (Number.isInteger(saved?.[field]) && saved[field]>=lo && saved[field]<=hi) result[field]=saved[field];
      }
    } catch (_) {}
    return result;
  }

  async function open(opener,modal,icon) {
    const date=todayISO();
    const d=modal('sudak-pdf',pair('Export PDF','PDF 내보내기'),'',opener);
    const {dlg,body,status}=d;
    const create=dlg.querySelector('[data-week-done]');
    create.removeAttribute('data-week-done');
    create.setAttribute('data-pdf-create','');
    create.disabled=true;
    create.onclick=null;
    create.innerHTML=pair('Create PDF','PDF 만들기');
    status.innerHTML=pair('Loading cards…','카드 불러오는 중…');
    let cards;
    try {
      await SudakPDFCards.prepare();
      if (!dlg.isConnected) return;
      if (date!==todayISO()) throw new Error('Day changed');
      cards=SudakPDFCards.collect();
    } catch (_) {
      status.innerHTML=pair('Reopen Sudak and try again.','수다크를 다시 열고 시도하세요.');
      return;
    }
    if (!cards.length) {
      status.innerHTML=pair('Add a lesson in Packs first.','먼저 팩에 수업을 추가하세요.');
      return;
    }
    const config=readSettings();
    let current=0, url='', file;
    const total=cards.length;
    dlg.querySelector('header p').innerHTML=pair(date+' · '+total+(total===1?' card':' cards'),'카드 '+total+'장');
    body.innerHTML='<div class="pdf-preview"><canvas width="1136" height="640" role="img"></canvas>'+
      '<div class="pdf-tools"><button type="button" data-pdf-prev aria-label="Previous card">'+icon('left')+'</button>'+
      '<button type="button" data-pdf-guide aria-pressed="true">'+pair('Show stand','거치대 표시')+'</button>'+
      '<b data-pdf-page aria-live="polite"></b><button type="button" data-pdf-next aria-label="Next card">'+icon('right')+'</button></div></div>'+
      '<div class="pdf-config"><label class="pdf-angle">'+pair('iPhone 5 orientation','화면 방향')+
      '<select data-pdf-angle><option value="right">Home right · 홈 버튼 오른쪽</option>'+
      '<option value="left">Home left · 홈 버튼 왼쪽</option>'+
      '<option value="auto">Landscape · 가로 모드</option>'+
      '<option value="portrait">Portrait · 세로 모드</option></select></label>'+
      '<p class="pdf-tip"></p>'+
      '<details class="pdf-fit"><summary>'+pair('Adjust frame','프레임 조정')+'</summary>'+
      controls.map(([key,en,ko,min,max])=>'<label>'+pair(en,ko)+'<input data-pdf-'+key+
        ' type="range" min="'+min+'" max="'+max+'" step="1"><output></output></label>').join('')+
      '<button type="button" data-pdf-reset>'+pair('Reset frame','프레임 초기화')+'</button></details></div>';
    const at=key=>dlg.querySelector('[data-pdf-'+key+']');
    const canvas=body.querySelector('canvas');
    const guide=at('guide'), angle=at('angle');
    angle.value=config.angle;
    create.insertAdjacentHTML('afterend','<button type="button" class="wk-btn" data-pdf-share hidden>'+pair('Share','공유')+
      '</button><a class="wk-btn wk-primary" data-pdf-download hidden>'+pair('Save PDF','PDF 저장')+'</a>');
    const save=at('download'), share=at('share');
    function forget() {
      // Allow a previously opened iOS preview to read the blob before revoking.
      if (url) { const old=url; setTimeout(()=>URL.revokeObjectURL(old),60000); }
      url=''; file=null;
      save.removeAttribute('href');
      save.hidden=share.hidden=true;
      create.hidden=false;
      status.textContent='';
    }
    d.cleanup=forget;
    function preview() {
      const card=cards[current];
      draw(canvas,card,current,total,config,guide.getAttribute('aria-pressed')==='true');
      canvas.setAttribute('aria-label',[card.term,...card.details].join('. '));
      at('page').textContent=(current+1)+' / '+total;
      at('prev').disabled=current===0;
      at('next').disabled=current===total-1;
    }
    function settings() {
      forget();
      const upright=config.angle==='portrait';
      dlg.classList.toggle('pdf-portrait',upright);
      guide.hidden=body.querySelector('.pdf-fit').hidden=upright;
      body.querySelector('.pdf-tip').innerHTML=upright
        ?pair('Stand the iPhone upright with Home at the bottom. Fit one page to the screen.',
              '홈 버튼이 아래로 오도록 세우고 한 페이지를 화면에 맞추세요.')
        :config.angle==='auto'
        ?pair('Turn off rotation lock. View one full page in landscape.','회전 잠금을 끄고 가로로 한 페이지씩 보세요.')
        :pair('Lock the screen in portrait. Turn the phone sideways and fit one page to the screen.',
              '세로 방향을 잠그고 휴대폰을 옆으로 돌려 한 페이지를 화면에 맞추세요.');
      for (const [field] of controls) {
        const range=at(field);
        range.value=config[field];
        range.nextElementSibling.textContent=config[field]+(field==='size'?'%':' px');
      }
      preview();
    }
    angle.onchange=()=>{config.angle=angle.value;settings();};
    for (const [field] of controls) at(field).oninput=e=>{config[field]=e.target.valueAsNumber;settings();};
    at('reset').onclick=()=>{Object.assign(config,defaults,{angle:config.angle});settings();};
    guide.onclick=()=>{guide.setAttribute('aria-pressed',String(guide.getAttribute('aria-pressed')!=='true'));preview();};
    at('prev').onclick=()=>{if(current>0) {current--;preview();}};
    at('next').onclick=()=>{if(current+1<total) {current++;preview();}};
    settings();
    create.disabled=false;
    create.onclick=async()=>{
      create.disabled=true;
      const lock=body.querySelectorAll('input,select,[data-pdf-reset]');
      lock.forEach(el=>el.disabled=true);
      try {
        const blob=await build(cards,config,i=>{
          if (!dlg.isConnected) return false;
          status.textContent='PDF · '+(i+1)+' / '+total;
          return true;
        });
        if (!blob || !dlg.isConnected) return;
        const name='Sudak_'+date+'_iPhone5'+(config.angle==='portrait'?'_Portrait':'')+'.pdf';
        url=URL.createObjectURL(blob);
        save.href=url;save.download=name;
        save.hidden=false;create.hidden=true;
        status.innerHTML=pair('PDF ready','PDF 준비 완료');
        try { localStorage.setItem(pref,JSON.stringify(config)); } catch (_) {}
        try {
          file=new File([blob],name,{type:'application/pdf'});
          share.hidden=!(navigator.share && navigator.canShare?.({files:[file]}));
        } catch (_) { share.hidden=true; }
        save.focus({preventScroll:true});
      } catch (_) {
        forget();
        status.innerHTML=pair('Could not create the PDF. Try again.','PDF를 만들 수 없습니다. 다시 시도하세요.');
      } finally {
        create.disabled=false;
        lock.forEach(el=>el.disabled=false);
      }
    };
    share.onclick=async()=>{
      if (!file) return;
      try { await navigator.share({files:[file]}); }
      catch (e) { if (e.name!=='AbortError') status.innerHTML=pair('Use Save PDF.','PDF 저장을 선택하세요.'); }
    };
  }
  window.SudakPDFDialog=Object.freeze({open});
})();
