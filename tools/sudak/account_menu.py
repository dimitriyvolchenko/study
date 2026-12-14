"""Localize the sign-in and family menus without changing saved profiles."""


def embed_accounts(html):
    if 'id="gate" data-account-menu="en-ko"' in html:
        return html

    # Limit replacements to the account UI. Password checks, profile IDs, lesson
    # documents and stored progress are independent of the display language.
    gate = html.index('<div class="gate" id="gate">')
    nav = html.index('<nav class="nav"', gate)
    family = html.index('<div class="whozone" id="whoZone">', nav)
    end_family = html.index('<div class="kdeco"', family)
    lights = html.index('function renderLights(){', end_family)
    end = html.index('bindGate();', lights)

    def pair(en, ko):
        return f'{en}<span class="sm-sub" lang="ko">{ko}</span>'

    def localize(source, replacements):
        for old, new in replacements.items():
            if old not in source:
                raise ValueError(f'Missing account menu label: {old}')
            source = source.replace(old, new)
        return source

    hint = 'Enter your password · 비밀번호를 입력하세요'
    show = 'Show password · 비밀번호 보기'
    sign_in = localize(html[gate:nav], {
        'id="gate"': 'id="gate" data-account-menu="en-ko" lang="en"',
        'Кто занимается?': pair('Who’s studying?', '누가 공부하나요?'),
        'Пароль спросят один раз на этом устройстве. Дальше приложение будет открываться сразу.':
            pair('Sign in once on this device. Study will remember your account.',
                 '이 기기에서 한 번만 로그인하면 다음부터 자동으로 로그인됩니다.'),
        'Введи пароль': hint,
        'placeholder="пароль"': 'aria-labelledby="askHint" placeholder="Password · 비밀번호"',
        'Показать пароль': show,
        'id="askErr"': 'id="askErr" role="alert"',
        '>Назад</button>': '>' + pair('Back', '뒤로') + '</button>',
        '>Войти</button>': '>' + pair('Sign in', '로그인') + '</button>',
        'Если пароль не подходит - проверь раскладку и заглавные буквы. Регистр букв значения не имеет.':
            pair('Check your keyboard language. Passwords are case-insensitive.',
                 '키보드 언어를 확인하세요. 비밀번호는 대소문자를 구분하지 않습니다.'),
    })

    accounts = localize(html[family:end_family], {
        'id="whoZone"': 'id="whoZone" lang="en"',
        '<span class="ko">사용자</span>': '<span class="ko" lang="ko">계정</span>',
        '<label id="whoLabel">Пароль</label>':
            '<label id="whoLabel" for="whoPw">' + pair('Password', '비밀번호') + '</label>',
        'id="whoGo">Switch': 'id="whoGo">' + pair('Switch', '전환'),
        'id="whoNo">Cancel': 'id="whoNo">' + pair('Cancel', '취소'),
        'id="whoStatus"': 'id="whoStatus" role="status"',
        'Each account keeps its own marks, days and progress file: switching never mixes or deletes them.\n'
        "      Inside another account you can change its marks as if it were yours. Papa's password opens any account.":
            pair('Each account keeps its own progress. You can edit marks in the selected account. '
                 'Dad’s password opens any account.',
                 '학습 기록은 계정별로 저장됩니다. 선택한 계정의 기록을 수정할 수 있습니다. 아빠의 비밀번호로 모든 계정을 열 수 있습니다.'),
    })

    # Activity times are rendered once per language. All profile and status
    # strings inserted into markup are escaped by the existing shell helper.
    script = html[lights:end]
    start_note = script.index('    var note = L.st === "green"')
    end_note = script.index('    return \'<div class="kl">', start_note)
    script = script[:start_note] + '''    var note = L.st === "green" ? ["Passed at " + hhmm(L.t), hhmm(L.t) + " 평가 통과"]
             : L.st === "yellow" ? ["Studying since " + hhmm(L.t), hhmm(L.t) + "부터 학습 중"]
             : L.st === "red" ? (L.nofile ? ["No saves yet", "저장 기록 없음"]
               : L.open ? ["Opened at " + hhmm(L.open) + " · No study yet", hhmm(L.open) + " 접속 · 학습 전"]
               : ["Not opened today", "오늘 접속 안 함"])
             : L.st === "none" ? ["GitHub offline", "GitHub 연결 안 됨"] : ["Checking…", "확인 중…"];
''' + script[end_note:]
    script = localize(script, {
        'esc(p.name)': 'esc(StudyMenu.profile(p))',
        '<span class="ko">': '<span class="ko" lang="ko">',
        '<div class="tlight">': '<div class="tlight" aria-hidden="true">',
        "</b><small>'+esc(note)+'</small>":
            """ · <span lang="ko">'+esc(p.ko)+'</span></b><small>'+esc(note[0])+'</small><small lang="ko">'+esc(note[1])+'</small>""",
        '>Обновить</button>': '>' + pair('Refresh', '새로고침') + '</button>',
        '<small class="you">you</small>': '<small class="you">You · <span lang="ko">나</span></small>',
        'document.getElementById("whoLabel").textContent = "Пароль: " + p.name + " (или пароль папы)";':
            """document.getElementById("whoLabel").innerHTML = 'Password for ' + esc(StudyMenu.profile(p)) +
        (p.id === 'dad' ? '' : ' or Dad') + '<span class="sm-sub" lang="ko">' +
        esc(p.ko) + (p.id === 'dad' ? '' : ' 또는 아빠') + '의 비밀번호</span>';""",
        'Пароль не подошел. Проверь раскладку.':
            'Incorrect password. Check the keyboard language. · 비밀번호가 틀렸습니다. 키보드 언어를 확인하세요.',
        '"Открываю: " + p.name + "…"': '"Opening " + StudyMenu.profile(p) + "… · " + p.ko + " 계정 여는 중…"',
        'gateSel.name;': 'StudyMenu.profile(gateSel) + " · " + gateSel.ko;',
        'Введи пароль - спросят только один раз': hint,
        'Показать пароль': show,
        'Скрыть пароль': 'Hide password · 비밀번호 숨기기',
        'Пароль не подошел. Попробуй еще раз.': 'Incorrect password. Try again. · 비밀번호가 틀렸습니다. 다시 시도하세요.',
        'Открываю...': 'Signing in… · 로그인 중…',
    })
    return ''.join((html[:gate], sign_in, html[nav:family], accounts,
                    html[end_family:lights], script, html[end:]))
