/* Study v014 — W tab with exact source wallpaper + template gallery. */
(function(){
  var css = `
#wallpaperStudio{display:block}
.w-slot{min-width:0}.w-slot select{max-width:100%}.w-slot+.w-slot{margin-top:8px}.w-clock-slots{margin-top:16px}.w-clock-slots h4{margin:0 0 6px}.w-clock-slots p{margin:0 0 8px}
.w-zone{background:var(--paper);border:2.5px solid var(--edge);border-radius:22px;box-shadow:var(--shadow);padding:16px;margin-bottom:16px}
.w-zone h3,.w-zone h4{margin:0 0 8px;font-family:var(--brand)}
.w-lead{color:var(--muted);margin:0 0 12px;line-height:1.45}
.w-mode-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.w-mode{display:flex;align-items:center;justify-content:center;gap:8px;min-height:56px;border:2px solid var(--edge);border-radius:18px;background:var(--paper2);box-shadow:0 3px 0 rgba(0,0,0,.16);font:800 17px/1 var(--brand)}
.w-mode.on{background:var(--y)}
.w-grid{display:grid;grid-template-columns:1fr;gap:14px}
.w-slot{background:var(--paper2);border:1.5px dashed var(--line);border-radius:18px;padding:12px}
.w-slot label{display:block;font-size:12px;font-weight:800;color:var(--muted);letter-spacing:.06em;text-transform:uppercase;margin-bottom:7px}
.w-slot select{width:100%;padding:12px 14px;border:2px solid var(--edge);border-radius:14px;background:var(--paper);color:var(--ink);font-size:15px}
.w-pill{display:inline-flex;align-items:center;gap:8px;border:1.5px solid var(--line);background:var(--paper2);border-radius:999px;padding:8px 12px;font-size:13px;color:var(--muted)}
.w-actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}
.w-btn{appearance:none;border:2px solid var(--edge);background:var(--y);color:#241a16;border-radius:16px;min-height:50px;padding:10px 14px;box-shadow:0 4px 0 rgba(0,0,0,.22);font:800 15px/1.1 var(--brand)}
.w-btn.sec{background:var(--paper)}
.w-btn[disabled]{opacity:.45;filter:saturate(.5);box-shadow:none}
.w-preview-wrap{display:grid;gap:12px}
.w-preview{width:100%;max-width:330px;border-radius:28px;border:3px solid var(--edge);box-shadow:0 12px 30px rgba(0,0,0,.18);background:#f4d02c}
.w-catalog{font-size:12px;color:var(--muted);line-height:1.5}
.w-note{margin-top:10px;font-size:12.5px;line-height:1.45;color:var(--muted)}
.w-ok{margin-top:10px;color:#2d6b4a;font-weight:700;min-height:1.4em}
.w-gallery{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.w-tpl{border:2px solid var(--line);border-radius:16px;background:var(--paper2);padding:8px;box-shadow:0 2px 0 rgba(0,0,0,.12);text-align:left}
.w-tpl.on{border-color:var(--edge);background:#fff7db;box-shadow:0 0 0 2px rgba(255,200,0,.3) inset}
.w-tpl img{width:100%;aspect-ratio:9/19.5;object-fit:cover;border-radius:12px;display:block;background:#111}
.w-tpl b{display:block;margin:8px 2px 2px;font-size:12.5px;line-height:1.2}
.w-tpl span{display:block;margin:0 2px 2px;font-size:11px;color:var(--muted);line-height:1.3}
.w-source{display:grid;gap:10px;grid-template-columns:1fr 1fr}
.w-badge{display:inline-block;border-radius:999px;background:#fff2b8;border:1.5px solid #d7b547;padding:4px 10px;font-size:11px;font-weight:800;margin-left:8px}
#wallpaperStudio .w-ko,#w16ImageDialog .w-ko{
  display:block;margin-top:3px;font:500 12px/1.4 var(--sys);color:inherit;opacity:.86;
  letter-spacing:normal;text-transform:none;word-break:keep-all;overflow-wrap:anywhere
}
#wallpaperStudio .w-mode,#wallpaperStudio .w-pill,#wallpaperStudio #wSaveAlternatives>*{flex-direction:column;gap:0}
#wallpaperStudio .w-mode,#wallpaperStudio .w-btn,#wallpaperStudio #wSaveAlternatives>*{
  height:auto;padding:9px 8px;line-height:1.2;white-space:normal;text-align:center
}
#wallpaperStudio .w-mode:not(.on),#wallpaperStudio .w-tpl:not(.on){color:var(--ink)}
#wallpaperStudio .w-actions,#wallpaperStudio .w-mode-row,#wallpaperStudio .w-source{grid-template-columns:repeat(2,minmax(0,1fr))}
#wallpaperStudio .w-pill{border-radius:14px;align-items:flex-start}
#wallpaperStudio .w-tpl{display:flex;flex-direction:column;align-items:stretch;gap:0}
#wallpaperStudio .w-tpl .w-ko{font-size:11px;margin:2px}
#wallpaperStudio #wSaveAlternatives>*{flex:1 1 100px}
#wallpaperStudio .w-preview-wrap{grid-template-columns:minmax(0,1fr)}
#wallpaperStudio .w-ok:empty{display:none}
@media(max-width:430px){
  #wallpaperStudio .w-mode{font-size:clamp(13px,3.9vw,16px)}
  #wallpaperStudio .h-sign h2{font-size:clamp(20px,6.5vw,26px)}
}
@media(min-width:760px){.w-grid{grid-template-columns:1.1fr .9fr}.w-preview-wrap{align-items:start;justify-items:center}.w-gallery{grid-template-columns:repeat(4,minmax(0,1fr))}}
`; 
  var st=document.createElement('style'); st.id='study-v014-w'; st.textContent=css; document.head.appendChild(st);

  var W_RUNTIME = {url:'',name:'',blob:null,file:null,signature:'',sharing:false,busy:false,job:0};
  var W_TEMPLATES = {
    walkman_yellow:{label:'Sony Walkman yellow', family:'Sony Walkman', note:'exact clean source', src:'v016_walkman_yellow.png', thumb:'v016_thumb_walkman_yellow.png', text:'#111', singleOne:null, basisW:1290,basisH:2796,zones:{one:{x:92,y:1380,w:268,h:500,layout:'list',align:'left'}, two:{x:155,y:2520,w:980,h:190,layout:'grid',align:'center'}}, style:'walkman'},
    walkman_sports:{label:'Walkman Sports', family:'Sony Walkman', note:'original reference added by you', src:'v016_walkman_sports.jpg', thumb:'v016_thumb_walkman_sports.png', text:'#141414', singleOne:{x:505,y:1150,w:300,h:420,layout:'list',align:'left'}, zones:{one:{x:505,y:1150,w:300,h:420,layout:'list',align:'left'}, two:{x:95,y:1710,w:730,h:230,layout:'grid',align:'center'}}, style:'retro'},
    beta_l500:{label:'Sony Beta L-500', family:'Sony Beta', note:'original reference added by you', src:'v016_beta_l500.jpg', thumb:'v016_thumb_beta_l500.png', text:'#141414', singleOne:{x:78,y:120,w:690,h:860,layout:'list',align:'left'}, zones:{one:{x:78,y:120,w:690,h:860,layout:'list',align:'left'}, two:{x:78,y:1660,w:700,h:235,layout:'grid',align:'center'}}, style:'retro'},
    ipod_black:{label:'iPod black', family:'iPod', note:'original reference added by you', src:'v016_ipod_black.jpg', thumb:'v016_thumb_ipod_black.png', text:'#1c1c1c', singleOne:{x:76,y:105,w:790,h:620,layout:'list',align:'center'}, zones:{one:{x:76,y:105,w:790,h:300,layout:'list',align:'center'}, two:{x:76,y:425,w:790,h:300,layout:'list',align:'center'}}, style:'screen'},
    ipod_red:{label:'iPod red', family:'iPod', note:'original reference added by you', src:'v016_ipod_red.jpg', thumb:'v016_thumb_ipod_red.png', text:'#1c1c1c', singleOne:{x:76,y:105,w:790,h:620,layout:'list',align:'center'}, zones:{one:{x:76,y:105,w:790,h:300,layout:'list',align:'center'}, two:{x:76,y:425,w:790,h:300,layout:'list',align:'center'}}, style:'screen'}
  };
  var W_TEMPLATE_ORDER = ['walkman_yellow','walkman_sports','beta_l500','ipod_black','ipod_red'];

  var W_TEMPLATE_KO = {
    walkman_yellow:'소니 워크맨 옐로', walkman_sports:'워크맨 스포츠', beta_l500:'소니 베타 L-500',
    ipod_black:'아이팟 블랙', ipod_red:'아이팟 레드'
  };
  function wPair(en,ko){return esc(en)+'<small lang="ko" class="w-ko">'+esc(ko)+'</small>';}
  function wMsg(en,ko){return en+'\n'+ko;}
  function wState(){ state.wallpaper = state.wallpaper || {mode:'W1',left:'',bottom:'',lastFile:'',template:'walkman_yellow'}; if(!state.wallpaper.template || !W_TEMPLATES[state.wallpaper.template]) state.wallpaper.template='walkman_yellow'; return state.wallpaper; }
  function wTpl(id){ return W_TEMPLATES[id] || W_TEMPLATES.walkman_yellow; }
  function wPackWords(rows){
    return rows.map(function(row){return row ? studyPairedWord(String(row[1] || row[0] || '').trim(), row[3]) : '';}).filter(Boolean);
  }
  function wCatalog(){
    var rows=[];
    SECTIONS.forEach(function(sec){
      StudyShelf.items(sec).forEach(function(it){
        if(it.guide || StudyReviews.find(it.c)) return;
        var pk = PACKS[it.c] || [];
        if(pk.length !== 5) return;
        var words = wPackWords(pk);
        if(words.length !== 5) return;
        rows.push({secId:sec.id, secTitle:sec.title, secKo:sec.ko||'', code:it.c, title:it.title||it.c, words:words});
      });
    });
    rows.sort(function(a,b){return (a.secTitle+' '+a.code).localeCompare(b.secTitle+' '+b.code,'ru');});
    return rows;
  }
  function wByCode(code){ if(!code)return null; var cat=wCatalog(); for(var i=0;i<cat.length;i++) if(cat[i].code===code) return cat[i]; return null; }
  function wOptgroups(selected,optional){
    var cat=wCatalog(), by={};
    cat.forEach(function(r){ (by[r.secTitle] = by[r.secTitle] || []).push(r); });
    var out='<option value="">'+(optional?'None · 없음':'Select a lesson · 수업 선택')+'</option>';
    Object.keys(by).sort(function(a,b){return a.localeCompare(b,'ru');}).forEach(function(name){
      out += '<optgroup label="'+esc(name)+'">';
      by[name].forEach(function(r){ out += '<option value="'+esc(r.code)+'"'+(selected===r.code?' selected':'')+'>'+esc(r.code+' · '+r.title)+'</option>'; });
      out += '</optgroup>';
    });
    return out;
  }
  function wSelectionCard(label, code, id, optional){
    var current=wByCode(code);
    return '<div class="w-slot"><label for="'+id+'">'+wPair(label[0],label[1])+'</label><select id="'+id+'">'+wOptgroups(code,optional)+'</select>'+
      (current ? '<div class="w-note"><b>'+esc(current.secTitle)+'</b> · '+esc((current.words||[]).join(' · '))+'</div>' : '') +
      '</div>';
  }
  function wTemplateGrid(selected){
    return '<div class="w-gallery">'+W_TEMPLATE_ORDER.map(function(id){
      var t=wTpl(id);
      return '<button type="button" class="w-tpl'+(selected===id?' on':'')+'" aria-pressed="'+(selected===id)+'" data-wtpl="'+id+'">'+
        '<img src="'+t.thumb+'" alt=""><b>'+wPair(t.label,W_TEMPLATE_KO[id])+'</b></button>';
    }).join('')+'</div>';
  }
  function loadImage(src){ return new Promise(function(resolve,reject){ var img=new Image(); img.crossOrigin='anonymous'; img.onload=function(){ resolve(img); }; img.onerror=reject; img.src=src; }); }
  // All generated exports are 1290 × 2796; zones use each template's source coordinate system.
  function wrapLines(ctx,text,maxWidth){
    var tokens=String(text||'').trim().split(/\s+/).filter(Boolean),lines=[],line='';
    function width(s){var m=ctx.measureText(s);return Math.max(m.width,(m.actualBoundingBoxLeft||0)+(m.actualBoundingBoxRight||0));}
    tokens.forEach(function(token){
      if(!lines)return;
      if(width(token)>maxWidth){
        // Compound terms can wrap at an existing hyphen without dropping any letters.
        var pieces=token.match(/[^-‐]+[-‐]?|[-‐]/g)||[token];
        if(pieces.some(function(piece){return width(piece)>maxWidth;})){lines=null;return;}
        if(line){lines.push(line);line='';}
        pieces.forEach(function(piece){
          if(line&&width(line+piece)>maxWidth){lines.push(line);line='';}
          line+=piece;
        });
        return;
      }
      var next=line?line+' '+token:token;
      if(line&&width(next)>maxWidth){lines.push(line);line=token;}else line=next;
    });
    if(!lines)return null;
    if(line)lines.push(line);
    return lines.length?lines:[''];
  }
  function fitWordsList(ctx,words,zone,style){
    var pad=6,usable=zone.w-2*pad;
    for(var fs=(style==='walkman'?60:60);fs>=12;fs-=0.5){
      ctx.font='700 '+fs+'px Arial, Helvetica, sans-serif';
      var lh=fs*1.18,gap=fs*0.36,total=0,all=[],ok=true;
      for(var i=0;i<words.length;i++){
        var lines=wrapLines(ctx,words[i],usable);
        if(!lines||lines.length>4){ok=false;break;}
        all.push(lines);total+=lines.length*lh+(i?gap:0);
      }
      if(ok&&total<=zone.h-2*pad)return{font:fs,lineHeight:lh,gap:gap,lines:all,total:total,pad:pad};
    }
    throw Error(wMsg('These words won’t fit. Choose another template.','단어가 이 영역에 들어가지 않습니다. 다른 템플릿을 선택하세요.'));
  }
  function fitWordsGrid(ctx,words,zone){
    // A 3 + 2 layout uses the lower strip without squeezing five words into a tiny column.
    var rows=[words.slice(0,3),words.slice(3)],pad=8;
    for(var fs=54;fs>=12;fs-=0.5){
      ctx.font='700 '+fs+'px Arial, Helvetica, sans-serif';
      var lh=fs*1.18,rowGap=fs*.36,cellGap=20,wrapped=[],total=0,ok=true;
      for(var r=0;r<rows.length;r++){
        var row=rows[r],cellW=(zone.w-2*pad-cellGap*(row.length-1))/row.length,rowH=0,cells=[];
        for(var c=0;c<row.length;c++){
          var lines=wrapLines(ctx,row[c],cellW-12);
          if(!lines||lines.length>4){ok=false;break;}
          cells.push(lines);rowH=Math.max(rowH,lines.length*lh);
        }
        if(!ok)break;
        wrapped.push({cells:cells,height:rowH,width:cellW,gap:cellGap,count:row.length});
        total+=rowH+(r?rowGap:0);
      }
      if(ok&&total<=zone.h-2*pad)return{font:fs,lineHeight:lh,rowGap:rowGap,rows:wrapped,total:total,pad:pad};
    }
    throw Error(wMsg('The words won’t fit in the lower block. Choose another template.','단어가 하단 블록에 들어가지 않습니다. 다른 템플릿을 선택하세요.'));
  }
  function wLayoutWords(ctx,entry,zone,style){
    if(!entry||!zone)return[];
    if(!entry.words||entry.words.length!==5)throw Error(wMsg('Choose a lesson with exactly five words.','단어가 다섯 개인 수업을 선택하세요.'));
    var words=entry.words,commands=[];
    if(zone.layout==='grid'){
      var f=fitWordsGrid(ctx,words,zone),y=zone.y+(zone.h-f.total)/2;
      f.rows.forEach(function(row){
        var x=zone.x+f.pad;
        row.cells.forEach(function(lines,i){
          var cy=y+(row.height-lines.length*f.lineHeight)/2;
          lines.forEach(function(line){commands.push({text:line,x:x+i*(row.width+row.gap)+row.width/2,y:cy,font:f.font,align:'center'});cy+=f.lineHeight;});
        });
        y+=row.height+f.rowGap;
      });
    }else{
      var f=fitWordsList(ctx,words,zone,style),y=zone.y+(zone.h-f.total)/2;
      var align=zone.align==='center'?'center':'left',x=align==='center'?zone.x+zone.w/2:zone.x+f.pad;
      f.lines.forEach(function(lines){lines.forEach(function(line){commands.push({text:line,x:x,y:y,font:f.font,align:align});y+=f.lineHeight;});y+=f.gap;});
    }
    return commands;
  }
  function drawWords(ctx,entry,zone,style,color){
    var commands=wLayoutWords(ctx,entry,zone,style);
    if(!commands.length)return;
    ctx.save();
    // A secondary guard prevents even anti-aliased strokes from touching the cassette or labels.
    ctx.beginPath();ctx.rect(zone.x,zone.y,zone.w,zone.h);ctx.clip();
    ctx.fillStyle=color||'#111';ctx.textBaseline='alphabetic';
    commands.forEach(function(c){
      ctx.font='700 '+c.font+'px Arial, Helvetica, sans-serif';ctx.textAlign=c.align;
      var m=ctx.measureText(c.text),ascent=m.actualBoundingBoxAscent||c.font*.8;
      ctx.fillText(c.text,c.x,c.y+ascent);
    });
    ctx.restore();
  }
  // Clock-side areas use final PNG pixels on both source images; keep the middle 810 px clear.
  var W_CLOCK_ZONES = {
    topLeft:{x:38,y:228,w:202,h:650,align:'left'},
    topRight:{x:1050,y:228,w:202,h:650,align:'right'}
  };
  var W_CLOCK_COLOR = '#F5F1E8';
  var wCharacters = typeof Intl !== 'undefined' && Intl.Segmenter
    ? new Intl.Segmenter(undefined, {granularity:'grapheme'}) : null;
  function wIsWalkman(tpl){return tpl.family==='Sony Walkman';}
  function wClockFont(size){return '600 '+size+'px Arial, Helvetica, sans-serif';}
  function wInkWidth(ctx,line){
    var m=ctx.measureText(line);
    return Math.max(m.width,m.actualBoundingBoxRight||0)+Math.max(0,m.actualBoundingBoxLeft||0);
  }
  function wWrapClockWord(ctx,word,width,splitLong){
    var tokens=word.trim().split(/\s+/),lines=[],line='';
    for(var token of tokens){
      var next=line?line+' '+token:token;
      if(wInkWidth(ctx,next)<=width){line=next;continue;}
      if(line){lines.push(line);line='';}
      if(wInkWidth(ctx,token)<=width){line=token;continue;}
      if(!splitLong)return null;
      var chars=wCharacters?Array.from(wCharacters.segment(token),function(item){return item.segment;}):Array.from(token);
      var start=0;
      while(start<chars.length){
        var end=start+1;
        if(wInkWidth(ctx,chars[start])>width)return null;
        while(end<chars.length&&wInkWidth(ctx,chars.slice(start,end+1).join(''))<=width)end++;
        // Keep a two-character ending together when breaking a long, unspaced word.
        if(end===chars.length-1&&end-start>2)end--;
        var part=chars.slice(start,end).join('');
        if(end===chars.length)line=part;else lines.push(part);
        start=end;
      }
    }
    if(line)lines.push(line);
    return lines;
  }
  function wClockPlan(ctx,entry,zone){
    if(!entry)return [];
    if(!entry.words||entry.words.length!==5)throw Error(wMsg('Choose a five-word lesson for the clock area.','시계 옆에는 단어가 다섯 개인 수업을 선택하세요.'));
    var pad=4,width=zone.w-pad*2;
    ctx.textAlign='left';
    // First try whole words at a readable size, then allow long terms to span lines.
    for(var split of [false,true]){
      for(var size=31;size>=(split?18:25);size--){
        ctx.font=wClockFont(size);
        var groups=entry.words.map(function(word){return wWrapClockWord(ctx,word,width,split);});
        if(groups.some(function(lines){return !lines||!lines.length;}))continue;
        var gap=Math.round(size*.45),minLineHeight=Math.ceil(size*1.17);
        var ascent=0,descent=0,rows=0;
        groups.forEach(function(lines){
          rows+=lines.length;
          lines.forEach(function(line){
            var m=ctx.measureText(line);
            ascent=Math.max(ascent,m.actualBoundingBoxAscent||size*.8);
            descent=Math.max(descent,m.actualBoundingBoxDescent||size*.2);
          });
        });
        var lineHeight=Math.max(minLineHeight,Math.ceil(ascent+descent+1));
        var total=(rows-1)*lineHeight+ascent+descent+(groups.length-1)*gap;
        if(total>zone.h-pad*2)continue;
        // Keep short lists level with the clock. Only long phrases reach farther down.
        var top=Math.max(zone.y+pad,466-total/2);
        var y=Math.min(top,zone.y+zone.h-pad-total)+ascent,commands=[];
        groups.forEach(function(lines){
          lines.forEach(function(line){
            var m=ctx.measureText(line);
            var x=zone.align==='right'?zone.x+zone.w-pad-Math.max(m.width,m.actualBoundingBoxRight||0)
              :zone.x+pad+Math.max(0,m.actualBoundingBoxLeft||0);
            commands.push({text:line,x:x,y:y,font:size});
            y+=lineHeight;
          });
          y+=gap;
        });
        return commands;
      }
    }
    throw Error(wMsg('These words won’t fit beside the clock. Move the lesson to the player.','단어가 시계 옆에 들어가지 않습니다. 이 수업을 플레이어 영역으로 옮기세요.'));
  }
  function wDrawClock(ctx,entry,zone){
    if(!entry)return;
    ctx.save();
    ctx.textBaseline='alphabetic';ctx.textAlign='left';ctx.fillStyle=W_CLOCK_COLOR;
    wClockPlan(ctx,entry,zone).forEach(function(c){
      ctx.font=wClockFont(c.font);ctx.fillText(c.text,c.x,c.y);
    });
    ctx.restore();
  }

  function wSignature(){
    var s=wState(),slots=[s.left,s.mode==='W2'?s.bottom:''];
    if(wIsWalkman(wTpl(s.template)))slots.push(s.topLeft,s.topRight);
    return JSON.stringify([CURP||'',s.template,s.mode,slots.map(function(code){return code?[code,wPackWords(PACKS[code]||[])]:null;})]);
  }
  function wClockSlots(stt){
    return '<div class="w-clock-slots"><h4>'+wPair('Beside the clock','시계 양옆')+'</h4>'+
      '<p class="w-note">'+wPair('Add up to two optional blocks with space for the iPhone clock between them.',
        '아이폰 시계가 들어갈 자리를 남기고 양옆에 블록을 하나씩 추가할 수 있습니다.')+'</p>'+
      wSelectionCard(['Left of clock','시계 왼쪽'],stt.topLeft||'','wTopLeftSelect',true)+
      wSelectionCard(['Right of clock','시계 오른쪽'],stt.topRight||'','wTopRightSelect',true)+'</div>';
  }
  function wReady(){return !!W_RUNTIME.url&&!!W_RUNTIME.blob&&W_RUNTIME.signature===wSignature();}
  function wTell(text){
    var lines=text.split('\n');
    ['wallpaperStudioStatus','wShareStatus'].forEach(function(id){
      var el=document.getElementById(id);
      if(el)el.innerHTML=wPair(lines[0],lines[1]||'');
    });
  }
  function wFailure(error){
    var message=error&&error.message;
    wTell(message&&message.indexOf('\n')!==-1?message:wMsg('Couldn’t create the wallpaper. Try again.','배경화면을 만들 수 없습니다. 다시 시도하세요.'));
  }
  function wInvalidate(){
    W_RUNTIME.job++;W_RUNTIME.busy=false;
    if(W_RUNTIME.url)URL.revokeObjectURL(W_RUNTIME.url);
    W_RUNTIME.url='';W_RUNTIME.blob=null;W_RUNTIME.file=null;W_RUNTIME.name='';W_RUNTIME.signature='';
  }
  function wUpdateOutput(){
    var ready=wReady(),image=document.getElementById('wallpaperStudioPreview');
    if(image&&ready)image.src=W_RUNTIME.url;
    var dl=document.getElementById('wDownloadBtn');if(dl)dl.disabled=!ready||W_RUNTIME.sharing;
    var options=document.getElementById('wSaveAlternatives');if(options)options.hidden=!ready;
    var file=document.getElementById('wPngDownload');if(file&&ready){file.href=W_RUNTIME.url;file.download=W_RUNTIME.name;}
    var open=document.getElementById('wOpenImage');if(open&&ready)open.href=W_RUNTIME.url;
  }
  function wStoreResult(blob,name,signature){
    if(!blob||!blob.size)throw Error(wMsg('Couldn’t create the PNG. Try making the preview again.','PNG를 만들 수 없습니다. 미리보기를 다시 만드세요.'));
    if(W_RUNTIME.url)URL.revokeObjectURL(W_RUNTIME.url);
    W_RUNTIME.blob=blob;W_RUNTIME.name=name;W_RUNTIME.url=URL.createObjectURL(blob);W_RUNTIME.signature=signature;
    W_RUNTIME.file=typeof File==='function'?new File([blob],name,{type:'image/png',lastModified:Date.now()}):null;
    wUpdateOutput();
  }
  function wLoadSource(src){
    return new Promise(function(resolve,reject){var img=new Image(),timer=setTimeout(function(){reject(Error(wMsg('The template didn’t load. Check that its image is next to index.html.','템플릿을 불러오지 못했습니다. 이미지와 index.html이 같은 폴더에 있는지 확인하세요.')));},20000);
      img.onload=function(){clearTimeout(timer);resolve(img);};img.onerror=function(){clearTimeout(timer);reject(Error(wMsg('Missing image file · '+src,'이미지 파일을 찾을 수 없습니다 · '+src)));};img.src=src;});
  }
  async function wGenerate(blankOnly){
    var stt=wState(),tpl=wTpl(stt.template),signature=wSignature();
    var left=wByCode(stt.left),bottom=stt.mode==='W2'?wByCode(stt.bottom):null;
    var walkman=wIsWalkman(tpl),topLeft=walkman&&stt.topLeft?wByCode(stt.topLeft):null;
    var topRight=walkman&&stt.topRight?wByCode(stt.topRight):null;
    if(!blankOnly&&walkman&&((stt.topLeft&&!topLeft)||(stt.topRight&&!topRight)))throw Error(wMsg('Select an available lesson for the clock area.','시계 옆에 표시할 수업을 다시 선택하세요.'));
    if(!blankOnly&&(!left||(stt.mode==='W2'&&!bottom)))throw Error(wMsg('Select a lesson for each block first.','먼저 각 블록의 수업을 선택하세요.'));
    if(W_RUNTIME.busy||W_RUNTIME.sharing)return;
    wInvalidate();var job=W_RUNTIME.job;W_RUNTIME.busy=true;wUpdateOutput();
    var button=document.getElementById('wMakeBtn'),blank=document.getElementById('wBlankBtn');if(button)button.disabled=true;if(blank)blank.disabled=true;
    wTell(wMsg('Creating your PNG…','PNG를 만드는 중입니다…'));
    try{
      var img=await wLoadSource(tpl.src);
      if(job!==W_RUNTIME.job||signature!==wSignature())return;
      var canvas=document.createElement('canvas');canvas.width=1290;canvas.height=2796;
      var ctx=canvas.getContext('2d');if(!ctx)throw Error(wMsg('Your browser couldn’t create the image.','브라우저에서 이미지를 만들 수 없습니다.'));
      ctx.drawImage(img,0,0,1290,2796);
      if(!blankOnly){
        ctx.save();ctx.scale(1290/(tpl.basisW||img.naturalWidth),2796/(tpl.basisH||img.naturalHeight));
        drawWords(ctx,left,stt.mode==='W1'&&tpl.singleOne?tpl.singleOne:tpl.zones.one,tpl.style,tpl.text);
        if(stt.mode==='W2')drawWords(ctx,bottom,tpl.zones.two,tpl.style,tpl.text);
        ctx.restore();
        wDrawClock(ctx,topLeft,W_CLOCK_ZONES.topLeft);
        wDrawClock(ctx,topRight,W_CLOCK_ZONES.topRight);
      }
      var blob=await new Promise(function(resolve,reject){canvas.toBlob(function(b){b?resolve(b):reject(Error(wMsg('Couldn’t save the PNG.','PNG를 저장할 수 없습니다.')));},'image/png');});
      if(job!==W_RUNTIME.job||signature!==wSignature())return;
      var parts=['Study_v019',blankOnly?'base':stt.mode,stt.template];
      if(!blankOnly){
        parts.push(stt.left);if(stt.mode==='W2')parts.push(stt.bottom);
        if(topLeft)parts.push('L',stt.topLeft);if(topRight)parts.push('R',stt.topRight);
      }
      var name=parts.join('_').replace(/[^a-z0-9_.-]+/gi,'-')+'.png';
      wStoreResult(blob,name,signature);stt.lastFile=name;save();
      wTell(wMsg('Ready · 1290 × 2796. Tap Download, then Save Image on iPhone.','1290 × 2796 이미지가 준비되었습니다. 아이폰에서 다운로드를 누른 뒤 이미지 저장을 선택하세요.'));
    }finally{
      if(job===W_RUNTIME.job){W_RUNTIME.busy=false;if(button&&button.isConnected)button.disabled=!left||(stt.mode==='W2'&&!bottom);if(blank&&blank.isConnected)blank.disabled=false;wUpdateOutput();}
    }
  }
  function wShowImage(){
    if(!wReady()){wTell(wMsg('Create a preview first.','먼저 미리보기를 만드세요.'));return;}
    var old=document.getElementById('w16ImageDialog');if(old)old.remove();
    var layer=document.createElement('div');layer.id='w16ImageDialog';layer.className='w16-image-dialog';layer.setAttribute('role','dialog');layer.setAttribute('aria-modal','true');layer.setAttribute('aria-label','Save wallpaper · 배경화면 저장');
    var head=document.createElement('div');head.className='w16-image-head';
    var note=document.createElement('p');note.innerHTML=wPair('Touch and hold the full-size PNG. Choose Save Image if available.','원본 PNG를 길게 누르세요. 이미지 저장이 표시되면 선택하세요.');
    var close=document.createElement('button');close.type='button';close.innerHTML=wPair('Close','닫기');close.onclick=function(){layer.remove();document.removeEventListener('keydown',key);};
    function key(e){if(e.key==='Escape')close.click();}document.addEventListener('keydown',key);
    head.appendChild(note);head.appendChild(close);layer.appendChild(head);
    var image=document.createElement('img');image.src=W_RUNTIME.url;image.alt='Wallpaper · 배경화면 · 1290 × 2796';image.width=1290;image.height=2796;layer.appendChild(image);document.body.appendChild(layer);close.focus();
  }
  function wDownloadPreview(){
    if(!wReady()){wTell(wMsg('Create a preview first.','먼저 미리보기를 만드세요.'));return;}
    if(W_RUNTIME.sharing)return;
    // File is prepared BEFORE this click. No fetch, toBlob or await before native share.
    var payload=W_RUNTIME.file?{files:[W_RUNTIME.file]}:null,can=false;
    try{can=!!payload&&typeof navigator.share==='function'&&(typeof navigator.canShare!=='function'||navigator.canShare(payload));}catch(e){can=false;}
    if(can){
      W_RUNTIME.sharing=true;wUpdateOutput();var result;
      try{result=navigator.share(payload);}catch(e){finish(e);return;}
      if(!result||typeof result.then!=='function'){finish(Error(wMsg('Sharing is unavailable.','공유할 수 없습니다.')));return;}
      result.then(function(){finish(null);},finish);
      function finish(err){
        W_RUNTIME.sharing=false;wUpdateOutput();
        if(!err){wTell(wMsg('If you chose Save Image, check Photos.','이미지 저장을 선택했다면 사진 앱을 확인하세요.'));return;}
        if(err.name==='AbortError'){wTell(wMsg('Save canceled. Tap Download to try again.','저장을 취소했습니다. 다운로드를 눌러 다시 시도하세요.'));return;}
        wTell(wMsg('Sharing is unavailable. Tap Show image and hold the wallpaper, or choose PNG file.','공유할 수 없습니다. 이미지 보기를 누르고 배경화면을 길게 누르거나 PNG 파일을 선택하세요.'));
      }
      return;
    }
    if(/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)){
      wShowImage();wTell(wMsg('Touch and hold the image to save it on iPhone.','아이폰에 저장하려면 이미지를 길게 누르세요.'));return;
    }
    var a=document.getElementById('wPngDownload');if(a)a.click();wTell(wMsg('If the PNG download doesn’t start, tap Show image.','PNG 다운로드가 시작되지 않으면 이미지 보기를 누르세요.'));
  }
  function renderWallpaperStudio(){
    var root=document.getElementById('wallpaperStudio'); if(!root) return; var stt=wState(); if(stt.mode!=='W2') stt.mode='W1';
    if(W_RUNTIME.signature && W_RUNTIME.signature!==wSignature()) wInvalidate();
    var ready=!!wByCode(stt.left) && (stt.mode==='W1' || !!wByCode(stt.bottom)); var count=wCatalog().length; var tpl=wTpl(stt.template);
    root.innerHTML=
      '<div class="h-sign" style="margin-top:20px"><h2>W · Wallpapers</h2><span class="ko" lang="ko">배경화면</span><span class="rule"></span></div>'+
      '<p class="lead">'+wPair('Choose a template and a five-word lesson for each block.','템플릿을 고르고 각 블록에 단어가 다섯 개인 수업을 선택하세요.')+'</p>'+
      '<div class="w-grid"><div>'+
        '<div class="w-zone"><h3>'+wPair('On the player','플레이어 위에 표시할 블록')+'</h3><div class="w-mode-row">'+
          '<button type="button" class="w-mode'+(stt.mode==='W1'?' on':'')+'" data-wmode="W1" aria-pressed="'+(stt.mode==='W1')+'">'+wPair('One block','블록 1개')+'</button>'+
          '<button type="button" class="w-mode'+(stt.mode==='W2'?' on':'')+'" data-wmode="W2" aria-pressed="'+(stt.mode==='W2')+'">'+wPair('Two blocks','블록 2개')+'</button>'+
        '</div><div class="w-note">'+wPair('Five-word lessons · '+count,'다섯 단어로 구성된 수업 · '+count+'개')+'</div></div>'+
        '<div class="w-zone"><h3>'+wPair('Wallpaper template','배경화면 템플릿')+'</h3>'+wTemplateGrid(stt.template)+'</div>'+
        '<div class="w-zone"><h3>'+wPair('Lessons','수업')+'</h3>'+
          wSelectionCard(['Main block','기본 블록'],stt.left||'','wLeftSelect')+
          (stt.mode==='W2'?wSelectionCard(['Lower block','하단 블록'],stt.bottom||'','wBottomSelect'):'')+
          (wIsWalkman(tpl)?wClockSlots(stt):'')+
          '<div class="w-actions"><button type="button" class="w-btn" id="wMakeBtn"'+(ready?'':' disabled')+'>'+wPair('Make preview','미리보기 만들기')+'</button>'+
            '<button type="button" class="w-btn sec" id="wBlankBtn">'+wPair('Blank preview','단어 없이 보기')+'</button></div>'+
          '<div id="wallpaperStudioStatus" class="w-ok"></div></div>'+
        '<div class="w-zone"><h4>'+wPair('Original images','원본 이미지')+'</h4><div class="w-source">'+
          W_TEMPLATE_ORDER.map(function(id){return '<span class="w-pill">'+wPair(wTpl(id).label,W_TEMPLATE_KO[id])+'</span>';}).join('')+
          '</div><p class="w-note">'+wPair('PNG size · 1290 × 2796. iOS controls zoom and wallpaper extension on the Lock Screen.',
            'PNG 크기 · 1290 × 2796. 잠금 화면에서 확대와 배경화면 확장은 iOS에서 조절합니다.')+'</p></div>'+
      '</div><div class="w-preview-wrap">'+
        '<div class="w-zone" style="text-align:center"><h3>'+wPair('Preview','미리보기')+'</h3>'+
          '<img id="wallpaperStudioPreview" class="w-preview" alt="Wallpaper preview · 배경화면 미리보기" src="'+tpl.thumb+'">'+
          '<div class="w16-save-panel"><button type="button" class="w-btn" id="wDownloadBtn" disabled>'+wPair('Download','다운로드')+'</button>'+
            '<div id="wSaveAlternatives" hidden>'+
              '<button type="button" id="wShowImage">'+wPair('Show image','이미지 보기')+'</button>'+
              '<a id="wPngDownload" download>'+wPair('PNG file','PNG 파일')+'</a>'+
              '<a id="wOpenImage" target="_blank" rel="noopener">'+wPair('Open PNG','PNG 열기')+'</a>'+
            '</div><p id="wShareStatus" role="status" aria-live="polite"></p></div>'+
          '<p class="w-note">'+wPair('Make a preview and tap Download. On iPhone, choose Save Image to add the wallpaper to Photos.',
            '미리보기를 만든 뒤 다운로드를 누르세요. 아이폰에서는 이미지 저장을 선택하면 사진 앱에 배경화면이 저장됩니다.')+'</p></div>'+
        '<div class="w-zone"><h4>'+wPair('Words on the wallpaper','배경화면에 표시되는 단어')+'</h4>'+
          '<div class="w-catalog">'+wPair('Each selected word appears on the wallpaper. French words include their Bashkir equivalents in parentheses.',
            '선택한 단어가 모두 배경화면에 표시됩니다. 프랑스어 단어 옆에는 바시키르어 번역이 괄호 안에 표시됩니다.')+'</div></div>'+
      '</div></div>';
    Array.prototype.forEach.call(root.querySelectorAll('[data-wmode]'),function(b){ b.onclick=function(){ wInvalidate(); var ws=wState(); ws.mode=b.getAttribute('data-wmode'); if(ws.mode==='W1') ws.bottom=''; save(); renderWallpaperStudio(); }; });
    Array.prototype.forEach.call(root.querySelectorAll('[data-wtpl]'),function(b){ b.onclick=function(){ wState().template=b.getAttribute('data-wtpl'); wInvalidate(); save(); renderWallpaperStudio(); }; });
    [['wLeftSelect','left'],['wBottomSelect','bottom'],['wTopLeftSelect','topLeft'],['wTopRightSelect','topRight']].forEach(function(slot){
      var select=document.getElementById(slot[0]);
      if(select)select.onchange=function(){wInvalidate();wState()[slot[1]]=select.value;save();renderWallpaperStudio();};
    });
    var make=document.getElementById('wMakeBtn'); if(make) make.onclick=function(){ wGenerate(false).catch(wFailure); };
    var blank=document.getElementById('wBlankBtn'); if(blank) blank.onclick=function(){ wGenerate(true).catch(wFailure); };
    var dl=document.getElementById('wDownloadBtn'); if(dl) dl.onclick=wDownloadPreview;
    var show=document.getElementById('wShowImage');if(show)show.onclick=wShowImage;
    wUpdateOutput();
  }
  window.renderWallpaperStudio = renderWallpaperStudio;
  // Pure layout hook also used by automated geometry checks; contains no user data.
  window.StudyWallpaperLayout={plan:wLayoutWords,templates:W_TEMPLATES,clockPlan:wClockPlan,clockZones:W_CLOCK_ZONES};
})();
