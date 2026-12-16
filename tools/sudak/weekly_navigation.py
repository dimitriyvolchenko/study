"""Upgrade the offline shell, keeping the wallpaper studio and Habits in Cloud."""


def _legacy_navigation(html):
    if 'id="cloudHabits"' in html:
        return html
    if 'id="cloudWallpapers"' in html:
        return _cloud_habits(html)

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
    return _cloud_habits(html)


def _cloud_habits(html):
    """Migrate the v028 shell once. All profile data and progress keys stay intact."""
    # The embedded packages, stories and lesson sources occupy almost 20 MB.
    # Keep them out of both the string matches and the intermediate copies.
    start = html.index('<div class="kbg"')
    lessons = html.index('<script type="text/plain" data-tpl-src=', start)
    script = html.index('function placeHabits(hash){', lessons)
    prefix, content = html[:start], html[lessons:script]
    html = html[start:lessons] + html[script:]

    def patch(old, new):
        nonlocal html
        if html.count(old) != 1:
            raise ValueError("Unexpected Study shell: " + old[:80])
        html = html.replace(old, new, 1)

    def take(start, end, replacement=""):
        nonlocal html
        first = html.index(start)
        last = html.index(end, first)
        original = html[first:last]
        html = html[:first] + replacement + html[last:]
        return original

    # Reuse the original controls, ids and event handlers inside a single Cloud page.
    take('    <div id="habHomeAnchor">', '    <div class="whozone"')
    take('  <section class="screen" id="scr-habits">', '  <section class="screen" id="scr-sec">')
    patch('    <div class="panel cloud-trash" id="cloudTrash"></div>\n', '')
    tab = take('  <button class="tab" data-tab="#/habits"', '  <button class="tab" data-tab="#/sync"')
    calendar = tab[tab.index('<svg'):tab.index('</svg>') + 6]
    studio = '    <div id="wallpaperStudio"></div>'
    patch(studio, f'''    <div id="habitsPage" lang="en">
      <div class="habzone" id="habZone" style="display:none">
        <div class="h-sign"><h2>Habits</h2><span class="ko" lang="ko">습관</span><span class="rule"></span></div>
        <div id="habBody">
          <div class="hb-week" id="habWeek"></div>
          <div id="habGroups"></div>
          <div id="sectionTracker"></div>
          <div id="rocketTracker"></div>
          <div id="wordTracker"></div>
          <button class="hb-addg" id="habAddG" type="button">+ Group <small class="wh-ko" lang="ko">그룹 추가</small></button>
        </div>
      </div>
      <div class="panel cloud-trash" id="cloudTrash"></div>
    </div>
    <button type="button" id="cloudHabits" aria-controls="habitsPage">
      <span class="cloud-w-mark" aria-hidden="true">{calendar}</span>
      <span><b>Habits</b><small lang="ko">습관</small></span>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>
    </button>
{studio}''')
    patch('<small>Обои со словами для экрана блокировки</small>', '<small lang="ko">잠금 화면 단어 배경화면</small>')
    patch(" wallpaperLink.onclick=function(){go('#/sync/w');};", """ wallpaperLink.onclick=function(){go('#/sync/w');};
 var habitsLink=document.getElementById('cloudHabits');
 cloud.insertBefore(habitsLink,wallpaperLink);
 habitsLink.onclick=function(){go('#/sync/habits');};""")
    take('function placeHabits(hash){', 'function statusEmoji(', '''function isHabitsPage(hash){
 return hash==="#/sync/habits" || hash==="#/habits";
}
''')
    patch('  placeHabits(h);', '  $("#scr-sync").classList.toggle("show-habits",isHabitsPage(h));')
    take('  } else if(h==="#/habits"){', '  } else if(h==="#/marks"){', '''  } else if(isHabitsPage(h)){
    renderHabits();renderHabTrash();show("sync");sub.textContent="Habits · 습관";back.style.visibility="visible";setTab("#/sync");
''')
    patch('if(h==="#/sync/w" || h==="#/w"){go("#/sync");return;}',
          'if(isHabitsPage(h) || h==="#/sync/w" || h==="#/w"){go("#/sync");return;}')
    patch('!sc.classList.contains("show-wallpapers")) return ghFields();',
          '!sc.classList.contains("show-wallpapers") && !sc.classList.contains("show-habits")) return ghFields();')

    # The old hide flag concerned the Menu preview only. Keep the actual tracker open.
    take('function habHideKey(){', 'function habFind(')
    take('  var h = habData(), today = todayISO(), hid = habHidden();', '  var week = habWeek(habSel);',
         '''  if(!isHabitsPage(location.hash)) return;
  var h = habData(), today = todayISO();
  if(!habSel) habSel = today;
''')
    take('var v7BaseHidden=habHidden;', 'function v7TabOrder(){')
    patch("if((location.hash||'#/')==='#/')renderHabits();", "")
    patch("  renderStudyTrackers(week);", "  renderStudyTrackers(week);\n  v7RenderRocketTracker(week);")

    # v7TabOrder already filters unknown entries while preserving the other saved slots.
    patch("'#/rocket', '#/habits', '#/sync'", "'#/rocket', '#/sync'")
    patch("'#/habits':'Habits',", "")
    for tab_id, label, ko in (("Home", "Menu", "메뉴"), ("Sudak", "Sudak", "수다크"),
                              ("Packs", "Packs", "팩"), ("Rocket", "Rocket", "로켓"),
                              ("Sync", "Cloud", "클라우드")):
        first = html.index(f'id="tab{tab_id}"')
        end = html.index("</button>", first)
        body = html[first:end].rstrip()
        if 'aria-label=' not in body:
            body = body.replace('>', f' aria-label="{label}">', 1)
        html = html[:first] + body + f'<small class="tab-ko" lang="ko">{ko}</small>' + html[end:]
    patch('<h2>Rocket</h2><span class="rule">', '<h2>Rocket</h2><span class="ko" lang="ko">로켓</span><span class="rule">')
    patch('<h2>Cloud</h2><span class="ko">배달</span>', '<h2>Cloud</h2><span class="ko" lang="ko">클라우드</span>')
    patch('home:"Study noodle house", marks:', 'home:"Menu · 메뉴", marks:')
    patch('sync:"Cloud · 배달"', 'sync:"Cloud · 클라우드"')
    patch('id="navSub">Study noodle house', 'id="navSub">Menu · 메뉴')
    patch('sub.textContent = "Sudak · Memory palace"', 'sub.textContent = "Sudak · 수다크"')
    patch('sub.textContent="Cloud · W"', 'sub.textContent="W · 배경화면"')
    patch('sub.textContent="Packs · Week"', 'sub.textContent="Packs · 팩"')
    patch('sub.textContent="Rocket · Selected stages"', 'sub.textContent="Rocket · 로켓"')
    patch(' var a=v7TabOrder();\n panel.innerHTML=', ''' var a=v7TabOrder(),ko=function(r){return document.querySelector('.tab[data-tab="'+r+'"] .tab-ko').textContent;};
 panel.innerHTML=''')
    patch('Saved for this profile and synced through Cloud.</p><div id="navOrderList"',
          'Saved for this profile and synced through Cloud.<small class="wh-ko" lang="ko">☰를 끌거나 ↑ ↓로 순서를 바꾸세요. 앱을 열면 첫 탭이 표시됩니다. 이 설정은 프로필별로 클라우드에 동기화됩니다.</small></p><div id="navOrderList"')
    patch("""<b>'+V7_LABELS[r]+(i===0?' <small>Start tab</small>':'')+'</b>""",
          """<b>'+V7_LABELS[r]+'<small lang="ko">'+ko(r)+'</small>'+(i===0?'<small>Start tab · <span lang="ko">시작 탭</span></small>':'')+'</b>""")
    patch("""Start: '+V7_LABELS[a[0]]+'</p></div>';""",
          """Start · '+V7_LABELS[a[0]]+'<small class="wh-ko" lang="ko">시작 탭 · '+ko(a[0])+'</small></p></div>';""")
    # Keep native prompts and all user-supplied titles. Only static UI text is translated.
    for en, ko in (
        ('Rename the habit. Leave empty to delete it.', '습관 이름을 변경하세요. 비워 두면 삭제됩니다.'),
        ('» with all its days?', '이 습관과 모든 기록을 삭제할까요?'),
        ('Rename the group. Leave empty to delete it.', '그룹 이름을 변경하세요. 비워 두면 삭제됩니다.'),
        ('" + f.g.items.length + " habits?', '이 그룹과 모든 습관을 삭제할까요?'),
    ):
        patch(en, en + r'\n' + ko)
    patch('New habit in «" + f.g.title + "»:', r'New habit in «" + f.g.title + "»\n새 습관 이름')
    patch('» (one emoji):', r'» (one emoji)\n이모지 하나를 입력하세요')
    patch('Name of the new group:', r'Name of the new group\n새 그룹 이름')
    patch('No habits yet: press + to add one.', 'Press + to add a habit.<small class="wh-ko" lang="ko">+를 눌러 습관을 추가하세요.</small>')
    patch('Habits recycle bin</span><span class="ko">휴지통', 'Habits recycle bin</span><span class="ko" lang="ko">습관 휴지통')
    patch("""'+g.items.length+' habits</small>""", """'+g.items.length+' habits · <span lang="ko">습관 '+g.items.length+'개</span></small>""")
    patch('>Restore</button></div>', '>Restore <small lang="ko">복원</small></button></div>')
    patch('The recycle bin is empty.</p>', 'The recycle bin is empty.<small class="wh-ko" lang="ko">휴지통이 비어 있습니다.</small></p>')
    patch("var title=word?'Word Pack':'Sections';",
          """var title=word?'Word packs <small class="wh-ko" lang="ko">단어 팩</small>':'Sections <small class="wh-ko" lang="ko">섹션</small>';""")
    section_name = "StudyWeek.pair(StudyMenu.title(s.title),StudyMenu.korean(s))"
    patch("esc(word?item.title:item.title)",
          "(word?esc(item.title):StudyWeek.pair(StudyMenu.title(item.title),StudyMenu.korean(item)))")
    patch("""esc(s.title)+'</button><span class="hb-dots">""", section_name + """+'</button><span class="hb-dots">""")
    patch("""label=d+' · '+s.title+' · '+c.done+'/'+c.total+' delivered'""",
          """label=d+' · '+StudyMenu.title(s.title)+' · '+c.done+'/'+c.total+' delivered · 완료'""")
    patch("esc(s?s.title:sec)", "(s?" + section_name + ":esc(sec))")
    patch("Word Packs will appear after a mark in Sudak.':'No sections yet.",
          """Word packs appear after you mark them in Sudak.<small class="wh-ko" lang="ko">수다크에서 표시한 단어 팩이 여기에 나타납니다.</small>':'No sections yet.<small class="wh-ko" lang="ko">아직 섹션이 없습니다.</small>""")
    patch('<span class="ko">오늘의 비행</span>', '<span class="ko" lang="ko">로켓</span>')
    patch("v7OpenDialog('Rocket · '+day", "v7OpenDialog('Rocket · 로켓 · '+day")
    patch("""'+c.done+' / '+c.total+' delivered</p>""",
          """'+c.done+' / '+c.total+' delivered <small lang="ko">완료</small></p>""")
    patch('Green = at least one delivery; blue = every planned lesson completed, with two or more deliveries. Tap an emoji back to its starting value to undo today’s delivery.',
          'Green means one or more deliveries. Blue means you completed all planned lessons, at least two. To undo a delivery, restore its original mark.<small class="wh-ko" lang="ko">초록색은 한 개 이상 완료, 파란색은 두 개 이상 계획한 수업을 모두 완료했다는 뜻입니다. 완료를 취소하려면 원래 표시로 되돌리세요.</small>')
    patch("statusEmoji(r.mark)||'No mark'", "statusEmoji(r.mark)||'No mark · 표시 없음'")
    patch('No lessons were ordered for this section on this day.</p>',
          'No lessons planned here for this day.<small class="wh-ko" lang="ko">이날 이 섹션에 계획한 수업이 없습니다.</small></p>')
    boundary = html.index('function isHabitsPage(hash){')
    return ''.join((prefix, html[:boundary], content, html[boundary:]))


def embed_navigation(html):
    """Use Sudak, Packs, Menu, Cloud for new and upgraded profiles."""
    html = _retire_rocket(html)
    start = html.index('var V7_ROUTES = [')
    end = html.index('function v7ReorderAt(', start)
    nav = html[start:end]
    if "v7Pref('tabOrder.v2'," in nav:
        return html

    # The first route is also the launch destination. Leave the old preference
    # intact for older devices. Only an explicit reorder saves the new layout.
    old = "var V7_ROUTES = ['#/', '#/all', '#/packs', '#/sync'];"
    new = "var V7_ROUTES = ['#/all', '#/packs', '#/', '#/sync'];"
    if old not in nav or nav.count("'tabOrder'") != 3:
        raise ValueError("Unexpected Study tab order settings")
    nav = nav.replace(old, new).replace(
        " v7SetPref('tabOrder',ids);v7RenderNav();",
        " if(!ProgressSync.same(ids,v7TabOrder()))v7SetPref('tabOrder',ids);\n v7RenderNav();"
    ).replace("'tabOrder'", "'tabOrder.v2'")

    # Move the original Menu button after Packs before the first paint.
    home = html.index('  <button class="tab on" data-tab="#/" id="tabHome"')
    sudak = html.index('  <button class="tab" data-tab="#/all" id="tabSudak"', home)
    cloud = html.index('  <button class="tab" data-tab="#/sync" id="tabSync"', sudak)
    return ''.join((html[:home], html[sudak:cloud], html[home:sudak],
                    html[cloud:start], nav, html[end:]))


def _retire_rocket(html):
    """Retire the stand-alone Rocket queue. Keep schedules and synced history."""
    html = _legacy_navigation(html)
    # The builder re-inlines pwa.css before every run, including repeat builds.
    start = html.index('<style id="pwa-inline">')
    end = html.index('</style>', start)
    styles = html[start:end].replace('from the long Menu page to Rocket.', 'from the long Menu page to a short page.')
    styles = styles.replace('.rocket-picked{padding:6px 0 18px;margin-bottom:20px;border-bottom:2px dashed var(--edge)}', '')
    styles = ''.join(line for line in styles.splitlines(True) if not line.startswith('#rocketCount{'))
    html = html[:start] + styles + html[end:]
    # v033/v034 cleared the old queue count on boot. A real Sudak count
    # now owns this API, so avoid clearing it immediately before setting it.
    html = html.replace(""" // Clear any remaining home-screen count from earlier installations.
 try{if(navigator.clearAppBadge)navigator.clearAppBadge().catch(function(){});}catch(e){}
""", "")
    if 'id="tabRocket"' not in html:
        return html

    # Exclude large inline images, packages and lesson templates from the edits.
    head = html.index('#rocketMeal{')
    styles = html.index('<style id="sudak-styles">', head)
    start = html.index('<div class="kbg"', styles)
    lessons = html.index('<script type="text/plain" data-tpl-src=', start)
    script = html.index('function isHabitsPage(hash){', lessons)
    prefix, media, content = html[:head], html[styles:start], html[lessons:script]
    html = html[head:styles] + html[start:lessons] + html[script:]

    def patch(old, new):
        nonlocal html
        if html.count(old) != 1:
            raise ValueError("Unexpected Study navigation shell: " + old[:80])
        html = html.replace(old, new, 1)

    def remove(start, end='\n'):
        nonlocal html
        first = html.index(start)
        last = html.index(end, first)
        html = html[:first] + html[last + (end == '\n'):]

    # The existing order filter drops obsolete routes and appends missing tabs.
    # Never write this normalization back over another device's profile.
    remove('  <button class="tab" data-tab="#/rocket"')
    remove('  <section class="screen" id="scr-rocket"')
    remove('        <div id="rocketMeal">')
    patch("'#/packs', '#/rocket', '#/sync'", "'#/packs', '#/sync'")
    patch("'#/rocket':'Rocket',", "")
    patch('  if(h==="#/marks"){h="#/sync";', '''  if(h==="#/rocket"){
    h="#/packs";v7UserNavigated=true;
    history.replaceState(null,"",location.pathname+location.search+h);
  }
  if(h==="#/marks"){h="#/sync";''')
    remove('  } else if(h==="#/rocket"){', '  } else if(isHabitsPage(h)){')
    patch('aria-label="Select stage for Rocket"', 'aria-label="Choose dates in Packs · 팩 날짜 선택"')
    patch('No word list. Open in Rocket. · 단어 목록이 없습니다. 로켓에서 여세요.',
          'No word list. Open in Menu. · 단어 목록이 없습니다. 메뉴에서 여세요.')
    patch('🚀</span><span class="hb-gt">Rocket</span><span class="ko" lang="ko">로켓</span>',
          '📦</span><span class="hb-gt">Packs</span><span class="ko" lang="ko">팩</span>')
    patch("v7OpenDialog('Rocket · 로켓 · '+day", "v7OpenDialog('Packs · 팩 · '+day")

    # weekly-plan.js supplies the schedule-based selection and the date picker.
    # Older queue pins stay in stored profiles but cannot re-create dated plans.
    remove('function rocketOn(code){')
    remove('function bindRockets(root){')
    patch('function rocketButton(code){', 'var rocketOn,bindRockets;\nfunction rocketButton(code){')
    remove('function renderRocket(){', 'function switchFamilyProfile(')
    remove(" if(typeof navigator.setAppBadge==='function'&&typeof Notification", '\n}\n\nvar curSec')
    patch('renderRing();renderRocket();updateRocketBadge();', 'renderRing();')
    patch('v10DeferredRender=true;updateRocketBadge();refreshSaveMark();',
          'v10DeferredRender=true;refreshSaveMark();')
    patch('explicit Rocket queue, dated reversible goals', 'dated reversible goals')
    remove('function v7Day(ts){')
    remove('function v7Selected(){')
    remove('function v7MigrateQueue(){', 'function v7PlanToday(code){')
    remove('function v7Counts(){', 'function v7Circle(')
    remove('bindRockets=function(root){')
    remove('updateRocketBadge=function(){', 'function v7TabOrder(){')
    remove(" if(box){var tip=box.querySelector('.lv-sign p');", '  // Explicitly selected Nintendo')
    patch('  // Explicitly selected Nintendo', ' if(box){\n  // Explicitly selected Nintendo')
    patch('renderAll=function(){v7MigrateQueue();v7ApplyPrefs();v7BaseRenderAll();v7RenderMeal();',
          'renderAll=function(){v7ApplyPrefs();v7BaseRenderAll();')
    remove('var v7BaseRenderHome=renderHome;', 'var v7BaseRoute=route;')
    patch(' v7MigrateQueue();v7ApplyPrefs();v7RenderNav();', ' v7ApplyPrefs();v7RenderNav();')
    patch(",note=document.createElement('p');cloud.insertBefore(", ";cloud.insertBefore(")
    remove(" note.className='v7-hint';note.textContent='Rocket badge:")
    remove(" cloud.insertBefore(note,document.getElementById('navOrderPanel').nextSibling);")
    remove(' var oldRocket=renderRocket;', ' var oldSudak=renderAllN;')
    remove('function v10RefreshQueue(code){', 'var v10OldRow=rowHTML;')
    remove('var v10OldHome=renderHome;', 'var v10OldPack=apackHTML;')
    patch("var KEYS={rocket:'rocketBoxOrder',sudak:'sudakBoxOrder'};", "var KEYS={sudak:'sudakBoxOrder'};")
    patch("which==='rocket'?'rocketList':'allBox'", "'allBox'")
    patch("independently ordered Rocket and Sudak cards.", "per-profile Sudak card order.")
    patch("It never changes rocket selection,", "It never changes dates,")
    remove('#rocketMeal{', '.v7-hint{')
    remove('#rocketList .v9-sort-card{', '#allBox .v9-sort-card.apack{')
    remove('.tile.v10-rocket-active .dish{', '.v10-etym-list{')
    remove('.v9-sort-card.v10-rocket-active{')
    patch('.v10-queue-tools{padding:9px}', '')
    patch('.meal-heading h3{font-size:16px}.meal-heading img{width:62px;height:62px;flex-basis:62px}', '')
    patch('independently arranged Rocket and Sudak cards.', 'reorderable Sudak cards.')

    # Compare the actual route, not the highlighted tab. Menu and Cloud remain
    # valid destinations from section, Habits, wallpaper and widget pages.
    # Packs handles the day-to-week shortcut in its own capture-phase listener.
    patch('  t.onclick = function(){ go(t.getAttribute("data-tab")); };',
          '''  t.onclick = function(){
    var next=t.getAttribute("data-tab");
    if(next===(location.hash||"#/") && t.classList.contains("on")){
      v7UserNavigated=true;return;
    }
    go(next);
  };''')
    patch('''function(s){ s.classList.remove("on"); });
  $("#scr-"+id).classList.add("on");''', '''function(s){
    s.classList.toggle("on",s.id==="scr-"+id);
  });''')
    patch('  if((location.hash||"") === "#/all") renderAllN();',
          '  if(location.hash==="#/all" && $("#scr-all").classList.contains("on")) renderAllN();')
    patch(''' v7TabOrder().forEach(function(r){var b=document.querySelector('.tab[data-tab="'+r+'"]');if(b)b.parentNode.appendChild(b);});''',
          ''' var bar=document.querySelector('#tabs .tabs-in');
 v7TabOrder().forEach(function(r,i){
  var b=bar.querySelector('.tab[data-tab="'+r+'"]');
  if(b&&bar.children[i]!==b)bar.insertBefore(b,bar.children[i]||null);
 });''')
    start = html.index('<div class="kbg"')
    boundary = html.index('function isHabitsPage(hash){')
    return ''.join((prefix, html[:start], media, html[start:boundary], content, html[boundary:]))
