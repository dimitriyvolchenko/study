/* A profile's Menu order is independent of the order used for lessons, study
   plans and bottom tabs. Sorting before tile creation also keeps popovers on
   the correct side of the screen. */
window.StudySections = (() => {
  'use strict';
  const key = 'menu.sectionOrder.v1';
  const title = section => section.id === 'fr-notes' ? 'French' : StudyMenu.title(section.title);
  function order(reset=false) {
    const visible = SECTIONS.filter(s => s.live?.some(x => x.c));
    const priority = visible.some(s=>s.id==='en') ? ['en','phil-people','fr-notes','ba'] : [];
    const saved = reset ? [] : v7Pref(key,[]);
    const available = new Map(visible.map(s=>[s.id,s]));
    const out = [];
    for (const id of [...(Array.isArray(saved) ? saved : []),...priority,...available.keys()]) {
      if (available.has(id)) { out.push(available.get(id)); available.delete(id); }
    }
    return out;
  }

  const svg = (paths,view='0 0 24 24') => '<svg viewBox="'+view+'" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>';
  const up = svg('<path d="M12 19V5m-6 6 6-6 6 6"/>');
  const down = svg('<path d="M12 5v14m-6-6 6 6 6-6"/>');
  const art = svg('<rect x="3" y="4" width="13" height="9" rx="3" fill="#ffcd32"/><rect x="3" y="19" width="13" height="9" rx="3" fill="#f25747"/><path d="M22 6v20m-4-16 4-4 4 4m-8 12 4 4 4-4"/>','0 0 30 32');
  const dialog = document.getElementById('v7Dialog');
  const button = document.createElement('button');
  button.id = 'menuOrderButton';
  button.className = 'wk-btn wk-hold';
  button.type = 'button';
  button.setAttribute('aria-haspopup','dialog');
  button.setAttribute('aria-controls',dialog.id);
  button.innerHTML = art+'<b>Arrange Menu<small lang="ko">메뉴 순서 변경</small></b><span>Hold 5 s</span>';
  document.getElementById('kidLights').after(button);

  function open() {
    if (!dialog.hidden) return;
    button.focus({preventScroll:true});
    const sections = order();
    const options = sections.map((s,i)=>'<option>'+(i+1)+'</option>').join('');
    v7OpenDialog('Arrange Menu · 메뉴 순서',
      '<div id="sectionOrder"><div class="mo-actions">'+
        '<button type="button" class="wk-btn" data-order-reset>Reset</button>'+
        '<button type="button" class="wk-btn wk-primary" data-order-save>Apply '+svg('<path d="m5 12 4 4L19 6"/>')+'</button></div>'+
      '<p>Choose a position or use the arrows. Sections fill each row from left to right.</p>'+
      '<ol>'+sections.map(section => {
        const name = esc(title(section));
        return '<li data-order-id="'+esc(section.id)+'"><select aria-label="Position of '+name+'">'+options+'</select>'+
          '<img alt="" width="34" height="34"><b>'+name+'<small lang="ko">'+esc(StudyMenu.korean(section))+'</small></b>'+
          '<button type="button" data-step="-1" aria-label="Move '+name+' up">'+up+'</button>'+
          '<button type="button" data-step="1" aria-label="Move '+name+' down">'+down+'</button></li>';
      }).join('')+'</ol><div class="mo-live" role="status"></div></div>');
    const body = document.getElementById('sectionOrder');
    const list = body.querySelector('ol');
    const frame = dialog.querySelector('.v7-dialog');
    const actions = body.querySelector('.mo-actions');
    const rows = new Map(Array.from(list.children,r=>[r.dataset.orderId,r]));
    const ids = () => Array.from(list.children,r=>r.dataset.orderId);
    let reset = false;
    function refresh(moved) {
      Array.from(list.children).forEach((row,i)=>{
        row.querySelector('select').selectedIndex=i;
        row.querySelector('[data-step="-1"]').disabled=!i;
        row.querySelector('[data-step="1"]').disabled=i===list.children.length-1;
        row.classList.toggle('mo-active',row===moved);
      });
    }
    function move(row, position, control) {
      const current = Array.from(list.children).indexOf(row);
      if (position===current || position<0 || position>=list.children.length) return;
      reset=false;
      list.insertBefore(row,list.children[position+(position>current ? 1 : 0)] || null);
      refresh(row);
      (control.disabled ? row.querySelector('select') : control).focus({preventScroll:true});
      const rect=row.getBoundingClientRect(), top=actions.getBoundingClientRect().bottom+4;
      const bottom=frame.getBoundingClientRect().bottom-8;
      if (rect.top<top) frame.scrollTop+=rect.top-top;
      else if (rect.bottom>bottom) frame.scrollTop+=rect.bottom-bottom;
      body.querySelector('.mo-live').textContent=title(SECBYID[row.dataset.orderId])+' · '+(position+1);
    }
    for (const section of sections) {
      const row=rows.get(section.id), select=row.querySelector('select');
      row.querySelector('img').src=IMG[section.img] || IMG.appBunny;
      select.onchange=()=>move(row, select.selectedIndex, select);
      for (const step of row.querySelectorAll('[data-step]')) {
        step.onclick=()=>move(row, select.selectedIndex+Number(step.dataset.step), step);
      }
    }
    body.querySelector('[data-order-reset]').onclick=()=>{
      for (const s of order(true)) if (rows.has(s.id)) list.append(rows.get(s.id));
      reset=true;
      refresh();
      frame.scrollTop=0;
    };
    body.querySelector('[data-order-save]').onclick=()=>{
      v7SetPref(key,reset ? [] : ids());
      v7CloseDialog();
      renderHome();
      const grid=document.getElementById('homeCards');
      grid.querySelector('.dish')?.focus({preventScroll:true});
      grid.scrollIntoView({block:'start',behavior:'instant'});
    };
    refresh();
    frame.scrollTop=0;
    body.style.setProperty('--mo-head',frame.querySelector('.v7-dialog-head').offsetHeight+'px');
  }
  SudakGlass.bindHold(button,5000,open);
  dialog.addEventListener('keydown',e=>{
    if (e.repeat && (e.key==='Enter'||e.key===' ') && dialog.querySelector('#sectionOrder')) e.preventDefault();
  });
  window.addEventListener('hashchange',()=>{
    if (!dialog.hidden && dialog.querySelector('#sectionOrder')) v7CloseDialog();
  });
  return Object.freeze({order,title});
})();
