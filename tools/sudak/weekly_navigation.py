"""Upgrade the six-tab shell and keep the wallpaper studio inside Cloud."""


def embed_navigation(html):
    def replace(old, new):
        nonlocal html
        if new in html:
            return
        if html.count(old) != 1:
            raise ValueError("Unexpected Study navigation markup: " + old[:60])
        html = html.replace(old, new, 1)

    # Reuse the W slot in each saved order without rewriting the user's Cloud preferences.
    replace("'#/all', '#/w', '#/rocket'", "'#/all', '#/packs', '#/rocket'")
    replace("'#/w':'W'", "'#/packs':'Packs'")
    replace("concat(V7_ROUTES).forEach(function(r){if(V7_ROUTES.indexOf(r)>=0",
            "concat(V7_ROUTES).forEach(function(r){if(r==='#/w')r='#/packs';if(V7_ROUTES.indexOf(r)>=0")
    if 'id="tabPacks"' not in html:
        first = html.index('<button class="tab" data-tab="#/w"')
        last = html.index('</button>', first) + len('</button>')
        html = html[:first] + '''<button class="tab" data-tab="#/packs" id="tabPacks" aria-label="Packs">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5"/></svg>Packs
  </button>''' + html[last:]

    replace('''<section class="screen" id="scr-w">
    <div id="wallpaperStudio"></div>
  </section>

  <section class="screen" id="scr-sync">''',
            '''<section class="screen" id="scr-packs"><div id="pagePacks"></div></section>

  <section class="screen" id="scr-sync">
    <div id="wallpaperStudio"></div>
    <button type="button" id="cloudWallpapers" aria-controls="wallpaperStudio">
      <span class="cloud-w-mark" aria-hidden="true">W</span>
      <span><b>W · Wallpapers</b><small>Обои со словами для экрана блокировки</small></span>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>
    </button>''')
    replace("cloud.insertBefore(document.getElementById('navOrderPanel'),cloud.firstChild);note.className",
            """cloud.insertBefore(document.getElementById('navOrderPanel'),cloud.firstChild);
 var wallpaperLink=document.getElementById('cloudWallpapers');
 cloud.insertBefore(wallpaperLink,cloud.firstChild);
 wallpaperLink.onclick=function(){go('#/sync/w');};
 note.className""")
    replace('  placeHabits(h);',
            '''  placeHabits(h);
  var wallpaperPage = h==="#/sync/w" || h==="#/w";
  $("#scr-sync").classList.toggle("show-wallpapers", wallpaperPage);
  if(!wallpaperPage){
    var closeImage = document.querySelector("#w16ImageDialog button");
    if(closeImage) closeImage.click();
  }''')
    replace('''  } else if(h==="#/w"){
    renderWallpaperStudio();show("w");sub.textContent="W · Walkman wallpaper";back.style.visibility="visible";setTab("#/w");''',
            '''  } else if(wallpaperPage){
    renderWallpaperStudio();show("sync");sub.textContent="Cloud · W";back.style.visibility="visible";setTab("#/sync");
  } else if(h==="#/packs"){
    curSec=null;show("packs");window.StudyWeek.renderPacks();
    sub.textContent="Packs · Week";back.style.visibility="visible";setTab("#/packs");''')
    replace('  if(h.indexOf("#/n/")===0 && nFromAll)',
            '''  if(h==="#/sync/w" || h==="#/w"){go("#/sync");return;}
  if(h.indexOf("#/n/")===0 && nFromAll)''')
    replace('if(sc && sc.classList.contains("on")) return ghFields();',
            'if(sc && sc.classList.contains("on") && !sc.classList.contains("show-wallpapers")) return ghFields();')
    replace('  if((location.hash||"") === "#/all") renderAllN();',
            '''  if((location.hash||"") === "#/all") renderAllN();
  if(location.hash==="#/packs" && $("#scr-packs").classList.contains("on")) window.StudyWeek.renderPacks();
  if(location.hash==="#/sync/w" || location.hash==="#/w") renderWallpaperStudio();''')
    # A direct link should survive both startup and the initial preference merge.
    replace(" if(V7_ROUTES.indexOf(h)>=0){var first=v7TabOrder()[0];",
            """ if(h==='#/packs'||h==='#/sync'){v7UserNavigated=true;return;}
 if(V7_ROUTES.indexOf(h)>=0){var first=v7TabOrder()[0];""")
    return html
