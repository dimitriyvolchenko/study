"""Upgrade the legacy Study shell without editing lesson payloads or profile data."""


def embed_menu(html):
    if 'function applyCollapsedSummary(root){' not in html:
        if 'id="sudak-menu-v29"' not in html:
            raise ValueError('Missing Sudak disclosure anchor')
        return html
    # Replace the v012 disclosure, which only existed with a non-empty summary,
    # with the one owned by weekly-packs.js (including the empty-day case).
    start = html.index("  function applyCollapsedSummary(root){")
    end = html.index("\n})();", start)
    html = html[:start] + html[end:]
    html = html.replace('</head>', '<meta id="sudak-menu-v29" name="study-menu" content="en ko">\n</head>', 1)

    # Restrict substitutions to menu markup and the legacy shell. Course templates
    # sometimes contain the very same English controls as the main application.
    top = html.index('<nav class="nav"')
    close = html.index('id="applyUpdate"', top)
    close = html.index('</section>',close)
    bottom = html.index('function renderHome()')
    last = html.index('/* SUDAK SCRIPTS START */',bottom)
    markup, script = html[top:close], html[bottom:last]
    def sub(ko):
        return f'<span class="sm-sub" lang="ko">{ko}</span>'

    # Static menu labels. Use an inline translation for compact controls.
    labels = {
        'App update':'앱 업데이트', 'Offline · PWA':'오프라인 앱',
        'Force update the app':'앱 강제 업데이트', 'Download for offline use':'오프라인용 다운로드',
        'Update app':'앱 업데이트', 'Switch profile':'프로필 전환', 'Confirm':'확인',
        'Password of Papa':'아빠의 비밀번호', 'Repository owner':'저장소 소유자',
        'Repository name':'저장소 이름', 'Branch':'브랜치', 'Access token':'액세스 토큰',
        'Save key to the app':'앱에 키 저장', 'Copy the key from the app':'앱에서 키 복사',
        'Save to GitHub':'GitHub에 저장', 'Load from GitHub':'GitHub에서 불러오기',
        'Save key to file':'키를 파일로 저장', 'Load key from file':'파일에서 키 불러오기',
        'Make a key link':'키 링크 만들기', 'Scan for new lessons':'새 수업 검색',
        'Download file':'파일 다운로드', 'Load file':'파일 불러오기',
        'Auto':'자동', 'On':'켜기', 'Off':'끄기', 'Light':'라이트', 'Dark':'다크',
        'Sections finished':'완료한 단원', 'Today':'오늘', '+1 day':'내일',
        'Complete':'완료', 'Duo complete':'두 개 완료', 'Story learned':'이야기 학습 완료',
        'Toggle':'강조 전환', 'Open':'열기', 'Nintendo':'닌텐도',
    }
    def captions(source):
        for en, ko in labels.items():
            for end_tag in ('button', 'span', 'label', 'b', 'div'):
                key = f'>{en}</{end_tag}>'
                if key in source:
                    source = source.replace(key, f'>{en}{sub(ko)}</{end_tag}>')
        return source
    markup = captions(markup)
    markup = markup.replace('<b class="ko">라면집</b><small id="navSub">',
                            '<b>Study <span lang="ko">라면집</span></b><small id="navSub">')
    markup = markup.replace('id="switchNo">Cancel', 'id="switchNo">Cancel'+sub('취소'))
    markup = markup.replace('<span class="ko">배달</span>', '<span class="ko">클라우드</span>')
    markup = markup.replace('>주문서</span><span class="chev">', '>학습 기록</span><span class="chev">')
    script = captions(script)
    strip = script.index("function renderStrip(){")
    board = script.index("function renderBoard(){",strip)
    script = script[:strip] + """function renderStrip(){
  var en={bowl:'Bibimbap',plate:'Tteokbokki',cup1:'Noodles',cup2:'Ramyeon',teapot:'Tea'};
  $("#strip").innerHTML='<span class="lb">Today<span lang="ko">오늘의 메뉴</span></span>'+STRIP.map(function(it){
    return '<span class="it"><img src="'+IMG[it.k]+'" alt=""><span>'+en[it.k]+'<span lang="ko">'+it.ko+'</span></span></span>';
  }).join("");
}
""" + script[board:]
    for old, new in (
        ("b.innerHTML='Hard<br>save'", """b.innerHTML='Hard save<span lang="ko">저장</span>'"""),
        ("safe=esc(label),c=esc(code)", "safe=esc(StudyMenu.title(label)),c=esc(code)"),
        ("'Пароль папы не подошел.'", "'Incorrect password for Dad. · 아빠의 비밀번호가 틀렸습니다.'"),
        ('"Пароль папы не подошел."', '"Incorrect password for Dad. · 아빠의 비밀번호가 틀렸습니다."'),
        ('"Возвращаю экран входа..."','"Returning to sign-in… · 로그인 화면으로 돌아가는 중…"'),
        ('Rocket badge enabled','Rocket badge enabled · 로켓 배지 켜짐'),
        ('Allow notifications in system settings for the badge','Allow notifications for badges · 알림을 허용하세요'),
        ('Badge unavailable on this device','Badge unavailable · 배지 사용 불가'),
        ('Обновить программу, не удаляя прогресс и настройки.',
         'Keep progress and settings when updating.' + sub('학습 기록과 설정을 유지하며 업데이트합니다.')),
        ("badge.textContent='Enable Rocket badge'", "badge.innerHTML='Enable Rocket badge"+sub('로켓 배지 켜기')+"'"),
        ('bb.textContent = state.iconsHidden ? "Show icons" : "Hide icons"',
         'bb.textContent = state.iconsHidden ? "Show icons · 아이콘 보기" : "Hide icons · 아이콘 숨기기"'),
        ('b.textContent = h ? "Show" : "Hide"', 'b.textContent = h ? "Show · 보기" : "Hide · 숨기기"'),
        ('<label>Block <select', '<label>Block <span lang="ko">블록</span> <select'),
        ('esc(s.title)', 'esc(StudyMenu.title(s.title))'), ('esc(s.ko)', 'esc(StudyMenu.korean(s))'),
        ('esc(g.s.title)', 'esc(StudyMenu.title(g.s.title))'), ('esc(g.s.ko)', 'esc(StudyMenu.korean(g.s))'),
        ('esc(g.label||s.title)', 'esc(StudyMenu.title(g.label||s.title))'),
        ('esc(it.secTitle)', 'esc(StudyMenu.title(it.secTitle))'),
        ('esc(sec.title||\'Study\')', "esc(StudyMenu.title(sec.title)||'Study')"),
        ('esc(sec.ko)', 'esc(StudyMenu.korean(sec))'),
        ('sub.textContent = SECBYID[curSec].title;', 'sub.textContent = StudyMenu.title(SECBYID[curSec].title);'),
        ("esc(PROF.name)", "esc(StudyMenu.profile(PROF))"),
        ("(PROF?PROF.name:'No profile')", "(PROF?StudyMenu.profile(PROF):'No profile · 프로필 없음')"),
        ("' left today</p>'", """' left today<span class="sm-sub" lang="ko">오늘 계획 '+c.today+'개 · 남은 수업 '+Math.max(0,c.today-c.done)+'개</span></p>'"""),
        ("'Этимология в этом уроке не указана.'", "'No word origin provided. · 어원 정보가 없습니다.'"),
        ('lang="ko" aria-hidden="true">어원</span>', 'lang="en">Origin · <span lang="ko">어원</span></span>'),
        ("(n===1?'entry':'entries')+'</span>'", """(n===1?'entry':'entries')+'<span lang="ko">'+n+'개</span></span>'"""),
        ('Arrange each list with ☰ or ↑ ↓ below it. C checks recall. Tap … to read a longer word origin.',
         '☰ ↑ ↓ Reorder · 순서 변경　 C Check · 복습'),
        ('This lesson does not provide a word list. Open it from Rocket.',
         'No word list. Open in Rocket. · 단어 목록이 없습니다. 로켓에서 여세요.'),
        ("' learned</i></div>'", "' learned · 학습 완료</i></div>'"),
    ):
        script = script.replace(old,new)

    head = html[:top]
    middle = html[close:bottom].replace('<div class="word-pack-controls"><small>Word Pack</small>',
                                       '<div class="word-pack-controls"><small>Word Pack · 단어 팩</small>')
    return head + markup + middle + script + html[last:]
