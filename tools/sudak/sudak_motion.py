"""Keep tab changes, per-profile reorder controls and saves visually stable."""


def embed_motion(page):
    start = page.index("function isHabitsPage(hash){")
    end = page.index("window.StudySudakCozy={refreshLayout:fitNotes};", start)
    html = page[start:end]

    def replace(old, new):
        nonlocal html
        if new in html:
            return
        if html.count(old) != 1:
            raise ValueError("Unexpected Study navigation or sort markup: " + old[:65])
        html = html.replace(old, new, 1)

    # A fragment changes before its hashchange callback. Save against the
    # rendered screen even when several tabs are tapped within one frame.
    # On history traversal the router, not WebKit, restores the new position
    # after showing the destination. Same-hash Packs days have their own Back.
    replace("function saveScroll(){", """window.addEventListener("popstate",function(){
  if(state.route !== (location.hash||"#/") && V7_ROUTES.indexOf(state.route)>=0) saveScroll();
});
function saveScroll(){""")
    # WebKit resets this to "auto" on each new fragment history entry.
    replace("function route(){\n  closePops();", """function route(){
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  closePops();""")
    replace('state.scroll[location.hash||"#/"] = window.StudyTouchLock',
            'state.scroll[state.route||"#/"] = window.StudyTouchLock')
    replace("route=function(){v7BaseRoute();if(location.hash==='#/all')v7LoadGallery(false);};",
            """route=function(event){
 if(event && event.newURL && event.newURL!==location.href)return;
 v7BaseRoute();if(location.hash==='#/all')v7LoadGallery(false);
};""")

    # Size the etymology controls before restoring scroll. Delaying this by
    # 40 ms used to make each word grow by up to one button height on return.
    # Batch the width resets, measurements and updates for long packs.
    replace('var ya = state.scroll[h]; window.scrollTo(0, typeof ya==="number" ? ya : 0);',
            '''window.StudySudakCozy.refreshLayout();
    var ya = state.scroll[h]; window.scrollTo(0, typeof ya==="number" ? ya : 0);''')
    replace(" function fitNotes(){", """ function fitNotes(){
  clearTimeout(layoutTimer);
  var rows=[];""")
    replace("""   if(note.classList.contains('is-open')){note.classList.add('has-overflow');button.hidden=false;return;}
   // Measure at full available width first. Show the control only when the note really exceeds two lines.
   note.classList.remove('has-overflow');button.hidden=true;
   var clipped=text.scrollHeight>text.clientHeight+2;
   note.classList.toggle('has-overflow',clipped);button.hidden=!clipped;""",
            """   rows.push({note:note,text:text,button:button,open:note.classList.contains('is-open')});
  });
  rows.forEach(function(r){
   if(!r.open){r.note.classList.remove('has-overflow');r.button.hidden=true;}
  });
  rows.forEach(function(r){r.clipped=r.open||r.text.scrollHeight>r.text.clientHeight+2;});
  rows.forEach(function(r){
   r.note.classList.toggle('has-overflow',r.clipped);r.button.hidden=!r.clipped;""")
    replace(" window.addEventListener('hashchange',scheduleFit);",
            " // Routing fits newly visible notes before restoring this tab's position.")

    # Moving the dragged row can detach its handle and lose pointer capture.
    # Reacquire it after insertBefore so the release still commits the order,
    # and a cancelled gesture still restores the previous arrangement.
    replace("handle.onpointermove=function(e){if(!v7NavDrag)return;e.preventDefault();v7ReorderAt(e.clientX,e.clientY);};",
            "handle.onpointermove=function(e){if(!v7NavDrag)return;e.preventDefault();v7ReorderAt(e.clientX,e.clientY);try{handle.setPointerCapture(e.pointerId);}catch(x){}};")

    # autoSave persists locally. Reordering already moved the live card, so
    # there's no reason to reattach every tab or reapply the selected photo.
    replace(" save();v7ApplyPrefs();autoSave();", """ if(key!=='sudakBoxOrder'&&key!=='rocketBoxOrder')v7ApplyPrefs();
 autoSave();""")
    # Merging this profile's own upload used to reassign the photo src even
    # when the server returned exactly the same visible preferences.
    replace("mergeProgress=function(remote){var n=v7BaseMerge(remote);v7ApplyPrefs();",
            """function v7VisualPrefs(){
 return JSON.stringify([v7Pref('posterColor','original'),v7TabOrder(),v7ChosenPhoto()]);
}
mergeProgress=function(remote){
 var previous=v7VisualPrefs(),n=v7BaseMerge(remote);
 if(previous!==v7VisualPrefs())v7ApplyPrefs();""")

    # Retain the decoded image across genuine data refreshes. In particular, a
    # Cloud photo should not briefly switch to the stock image on every redraw.
    replace(""" v7BaseAllN();
 var box=document.getElementById('allBox'),img=box&&box.querySelector('.palace .ph img');if(img){img.id='sudakPhoto';v7ApplyPhoto();}""",
            """ var photo=document.getElementById('sudakPhoto');
 v7BaseAllN();
 var box=document.getElementById('allBox'),img=box&&box.querySelector('.palace .ph img');
 if(img){
  if(photo)img.replaceWith(photo);else img.id='sudakPhoto';
  v7ApplyPhoto();
 }""")
    replace("""function v7ApplyPhoto(){
 var img=document.getElementById('sudakPhoto');if(!img)return;""",
            """function v7SetPhoto(img,src,name){
 if(img.getAttribute('src')!==src)img.src=src;
 if(img.alt!==name)img.alt=name;
 img.removeAttribute('title');
}
function v7ApplyPhoto(){
 var img=document.getElementById('sudakPhoto');if(!img)return;""")
    replace('img.src=p.src;img.alt=p.name;return;', 'v7SetPhoto(img,p.src,p.name);return;')
    replace("img.src=IMG.sudak;img.alt='Sudak';return;", "v7SetPhoto(img,IMG.sudak,'Sudak');return;")
    replace("img.src=IMG.sudak;img.alt='Set up the same Cloud repository to load your selected photo';",
            "v7SetPhoto(img,IMG.sudak,'Set up the same Cloud repository to load your selected photo');")
    replace("cur.src=src;cur.alt=sel.name||'Sudak';", "v7SetPhoto(cur,src,sel.name||'Sudak');")
    replace("v7SetPref('sudakPhoto',value);v7ApplyPhoto();v7RenderGallery();",
            "v7SetPref('sudakPhoto',value);v7RenderGallery();")

    # The merge engine replaces syncOps with the union of local and remote
    # fields. Acknowledging a save can advance timestamps or reorder keys even
    # if no values changed. Repaint only for actual incoming changes, including
    # tombstones. All writes, read-back checks and dirty-key handling stay put.
    replace("function v10RenderSyncResult(){", """function v10MergeChanged(remote){
 var previous=state.syncOps||{};
 mergeProgress(remote);
 var current=state.syncOps||{};
 return Object.keys(current).some(function(key){
  var a=previous[key],b=current[key];
  return !ProgressSync.same(a&&a.v,b&&b.v);
 });
}
function v10RenderSyncResult(){""")
    replace("mergeProgress(JSON.parse(e.newValue));if(location.hash==='#/all')v10RenderSyncResult();else renderAll();",
            "if(v10MergeChanged(JSON.parse(e.newValue)))v10RenderSyncResult();")
    replace("var before=JSON.stringify(ProgressSync.project(state));captureProgress();v10ProtectPending(result.data);mergeProgress(result.data);",
            "captureProgress();v10ProtectPending(result.data);var changed=v10MergeChanged(result.data);")
    replace("if(before!==JSON.stringify(ProgressSync.project(state)))v10RenderSyncResult();",
            "if(changed)v10RenderSyncResult();")
    replace("var wait=v10PullPromise||Promise.resolve(),sentOps=null,written=false;",
            "var wait=v10PullPromise||Promise.resolve(),sentOps=null,written=false,changed=false;")
    replace("v10ProtectPending(prev.data);mergeProgress(prev.data);",
            "v10ProtectPending(prev.data);changed=v10MergeChanged(prev.data)||changed;")
    replace("v10ProtectPending(verified.data,sentOps);mergeProgress(verified.data);",
            "v10ProtectPending(verified.data,sentOps);changed=v10MergeChanged(verified.data)||changed;")
    replace("v10SyncError='';v10RenderSyncResult();v10UpdateSyncUI(msg,",
            "v10SyncError='';if(changed||v10DeferredRender)v10RenderSyncResult();v10UpdateSyncUI(msg,")

    # Keep the natural (preference-free) order for cards that are absent
    # in a remote device's saved list, including a cleared preference.
    replace("  info=ordered(info,'sudak',function(x){return x.code;});",
            """  info.forEach(function(entry,i){entry.card.dataset.v9DefaultIndex=i;});
  info=ordered(info,'sudak',function(x){return x.code;});""")
    replace("window.StudyBoxOrder={saved:saved,ordered:ordered,move:move};",
            "window.StudyBoxOrder={saved:saved,ordered:ordered,move:move,recount:recount};")

    # Both messages fit the fixed status line, including on small phones.
    replace("line.textContent=msg||'Order saved for this profile.';",
            "line.textContent=msg||'Order saved · 순서 저장됨';")
    replace("status(list.parentNode,'Order saved for this profile.');", "status(list.parentNode);")
    replace("Drag ☰ to reorder; arrows also work.", "Drag or tap ↑ ↓ · 끌거나 ↑ ↓ 누르기")
    replace("Drag ☰ or use ↑ ↓ to rearrange Sudak Word Pack boxes. Rocket order stays independent.",
            "Drag ☰ or tap ↑ ↓ to reorder · ☰를 끌거나 ↑ ↓를 눌러 순서 변경")
    replace("""Drag '+c+' to change position" title="Drag to rearrange" aria-roledescription="drag handle""",
            """Drag '+c+' to change position · '+c+' 끌어서 이동" title="Drag to rearrange · 끌어서 순서 변경" aria-roledescription="drag handle · 드래그 핸들""")
    replace("""Move '+c+' up">↑""", """Move '+c+' up · '+c+' 위로 이동">↑""")
    replace("""Move '+c+' down">↓""", """Move '+c+' down · '+c+' 아래로 이동">↓""")
    return page[:start] + html + page[end:]
