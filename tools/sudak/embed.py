"""Embed Sudak's phone views in the existing offline, single-file Study application."""
import json
from pathlib import Path

from .answer_embed import embed_answers
from .weekly_navigation import embed_navigation
from .sudak_motion import embed_motion
from .menu_shell import embed_menu
from .account_menu import embed_accounts
from .toolbar import embed_toolbar

SOURCE = Path(__file__).resolve().parent
SCRIPTS = ("sudak-answer-input.js", "sudak-crossword-engine.js", "sudak-glass.js", "sudak-crossword.js",
           "sudak-expertology.js", "sudak-widgets.js", "weekly-plan.js", "weekly-export.js",
           "sudak-pdf-cards.js", "sudak-pdf.js", "sudak-pdf-dialog.js",
           "weekly-checking.js", "weekly-packs.js", "weekly-habits.js", "sudak-integration.js", "study-lessons.js",
           "new-lessons.js", "study-catalogue.js", "section-order.js", "spotlight.js", "sudak-badge.js",
           "sudak-scroll.js")
STYLES = ("sudak-glass.css", "sudak-crossword.css", "sudak-expertology.css", "sudak-widgets.css",
          "weekly-navigation.css", "weekly-packs.css", "weekly-checking.css", "weekly-habits.css",
          "sudak-motion.css", "study-menu.css", "study-lessons.css", "sudak-badge.css", "sudak-pdf.css",
          "toolbar.css", "rain.css", "new-lessons.css", "section-order.css", "spotlight.css",
          "sudak-scroll.css")


def embed_block(html, content, start, end, anchor):
    block = f"{start}\n{content}\n{end}\n"
    if start in html:
        first = html.index(start)
        last = html.index(end, first) + len(end)
        return html[:first] + block.rstrip("\n") + html[last:]
    index = html.index(anchor)
    return html[:index] + block + html[index:]


def embed_wallpaper(html):
    start = "/* Study v014 — W tab with exact source wallpaper + template gallery. */"
    end = "/* Study v016 presentation and update entry point. */"
    first = html.index(start)
    last = html.index(end, first)
    studio = (SOURCE / "walkman-wallpaper.js").read_text(encoding="utf-8").strip()
    if not studio.startswith(start) or "</script" in studio.lower():
        raise ValueError("Invalid wallpaper studio source")
    return html[:first] + studio + "\n\n\n" + html[last:]


def embed_sudak(html):
    html = embed_wallpaper(html)
    html = embed_answers(html)
    html = embed_navigation(html)
    # The legacy fallback in Habits only has an edit time for older grades.
    # A Packs edit also supplies the study date it was recorded against.
    for name in ("m", "r"):
        legacy = f"habISO(new Date({name}.t))===day"
        html = html.replace(legacy, f"({name}.day||habISO(new Date({name}.t)))===day")
    # Limit all Sudak consumers, including PiP, widgets and games, to the same days.
    html = html.replace("if(!rocketOn(it.c))return;", "if(!StudyWeek.visible(it.c))return;")
    html = html.replace("v7Selected().filter(function(it){return !it.guide&&STORIES[it.code]&&!(PACKS[it.code]||[]).length;})",
                        "StudyWeek.reading()")
    # Direct position selection uses the same commit and inactive-card ordering as drag and arrows.
    html = html.replace("window.StudyBoxOrder={saved:saved,ordered:ordered};",
                        "window.StudyBoxOrder={saved:saved,ordered:ordered,move:move};")
    html = html.replace("if(it.div||!it.c||it.guide||!(PACKS[it.c]||[]).length)return;",
                        "if(it.div||!it.c||((it.guide||!(PACKS[it.c]||[]).length)&&!studyExpertReading(sec.id,it)))return;")
    # The reader also labels practical cases as guides. These have normal
    # study controls in Sudak, unlike the ungraded instruction pages.
    html = html.replace('if(it.guide) return;                       /* инструкция',
                        'if(!studyCanGrade(it)) return;             /* инструкция')
    html = html.replace("return i.sec===sec && !i.guide;", "return i.sec===sec && studyCanGrade(i);")
    html = html.replace("var LIST = ALL.filter(function(i){ return !i.guide; });",
                        "var LIST = ALL.filter(studyCanGrade);")
    html = html.replace("""(it.guide ? '' : '<div class="marks">'+mk""",
                        """(!studyCanGrade(it) ? '' : '<div class="marks">'+mk""")
    # Keep untouched courses discoverable on the home screen. Only promoted
    # cards (lessons and their review) count towards study progress.
    html = html.replace('Words at C1-C2 level and forensic vocabulary. Every card has an association, an explanation, etymology and a Famous block. The newest set is on top; what is already learned sits below the dashed line.',
                        'C1–C2 vocabulary, exam topics and forensic English. Hold 새 수업 for 5 seconds to choose a new block.')
    html = html.replace("ALL.forEach(function(it){\n    if(!studyCanGrade(it))",
                        "StudyShelf.catalogue().forEach(function(it){\n    if(!studyCanGrade(it))")
    html = html.replace("ALL.filter(function(i){ return i.sec===sec && studyCanGrade(i); });",
                        "StudyShelf.catalogue().filter(function(i){ return i.sec===sec && studyCanGrade(i); });")
    html = html.replace("var LIST = ALL.filter(studyCanGrade);",
                        "var LIST = StudyShelf.catalogue().filter(studyCanGrade);")
    # Include the block review as a schedulable pack without changing group membership.
    html = html.replace("var list=[],total=0,learned=0;\n  (sec.live||[]).forEach(function(it){",
                        "var list=[],total=0,learned=0;\n  StudyShelf.items(sec).forEach(function(it){")
    html = embed_motion(html)
    html = embed_menu(html)
    # Change only the home grid, leaving the source catalogue and Packs intact.
    start = html.index("function renderHome(){")
    stop = html.index("function rowHTML(", start)
    home = html[start:stop].replace(
        "var live = SECTIONS.filter(function(s){ return s.live.some(function(x){ return !x.div; }); });",
        "var live = StudySections.order();"
    ).replace("esc(StudyMenu.title(s.title))", "esc(StudySections.title(s))")
    if "var live = StudySections.order();" not in home or "StudySections.title(s)" not in home:
        raise ValueError("Section order integration missing")
    html = html[:start] + home + html[stop:]
    # A partial group in the advanced English package must never absorb the
    # first lessons of the original course and invalidate its saved reviews.
    boundary = "if(chunk.length && ((chunk[0].pkg==='dad-ege-advanced') !== (it.pkg==='dad-ege-advanced')))flush();"
    group_start = "var it=by[row.c];if(!it)return;"
    html = html.replace(group_start + "if(!chunk.length)firstLabel=label;",
                        group_start + boundary + "if(!chunk.length)firstLabel=label;")
    if html.count(boundary) != 1:
        raise ValueError("Advanced English group boundary missing")
    html = embed_accounts(html)
    html = embed_toolbar(html)
    menu = (SOURCE / "study-menu.js").read_text(encoding="utf-8").strip()
    if "</script" in menu.lower():
        raise ValueError("Unsafe closing tag in menu source")
    html = embed_block(html, "<script>\n" + menu + "\n</script>",
                       "<!-- STUDY MENU START -->", "<!-- STUDY MENU END -->", "</head>")
    # Upgrade existing single-file releases before refreshing the embedded Sudak sources.
    for old_build in ("v016-flat-2026-11-17", "v017-sudak-2026-11-23",
                      "v018-sudak-2026-11-23", "v019-sudak-2026-11-27",
                      "v020-sudak-pip-2026-11-29", "v021-sudak-pip-2026-11-29",
                      "v022-sudak-pip-2026-11-29", "v023-sudak-2026-11-30",
                      "v024-sudak-2026-11-30", "v025-french-bashkir-2026-12-01",
                      "v026-sudak-pip-2026-12-07",
                      "v027-sudak-pip-2026-12-11", "v028-weekly-packs-2026-12-13",
                      "v029-sudak-menu-2026-12-14", "v030-visual-packs-2026-12-14",
                      "v030-visual-packs-r2-2026-12-14", "v031-move-lessons-2026-12-14",
                      "v032-rocket-dates-2026-12-14", "v033-shared-grades-2026-12-14",
                      "v034-shared-grades-2026-12-14", "v035-learnt-badges-2026-12-14",
                      "v036-weekday-colors-2026-12-14", "v037-sudak-pdf-2026-12-16",
                      "v038-packs-progress-2026-12-16", "v039-packs-checking-2026-12-16",
                      "v040-portrait-rain-2026-12-18", "v041-menu-review-2026-12-24",
                      "v042-new-lessons-2026-12-24", "v043-spotlight-2026-12-24",
                      "v044-pip-fit-2026-12-27"):
        html = html.replace(old_build, "v045-sudak-scroll-2026-12-30")
    for old_label in ("Study v016 · Flat files · 17.11.2026", "Study v017 · Sudak · 23.11.2026",
                      "Study v018 · Sudak · 23.11.2026", "Study v019 · Sudak · 27.11.2026",
                      "Study v020 · Sudak PiP · 29.11.2026", "Study v021 · Sudak PiP · 29.11.2026",
                      "Study v022 · Sudak PiP · 29.11.2026", "Study v023 · Sudak · 30.11.2026",
                      "Study v024 · Sudak · 30.11.2026", "Study v025 · Français / Башҡортса · 01.12.2026",
                      "Study v026 · Sudak PiP · 07.12.2026",
                      "Study v027 · Sudak PiP · 11.12.2026", "Study v028 · Weekly Packs · 13.12.2026",
                      "Study v029 · Sudak Menu · 14.12.2026",
                      "Study v030 · Visual Packs · 14.12.2026",
                      "Study v030 · Visual Packs R2 · 14.12.2026",
                      "Study v031 · Move Lessons · 14.12.2026",
                      "Study v032 · Rocket Dates · 14.12.2026",
                      "Study v033 · Shared Grades · 14.12.2026",
                      "Study v034 · Shared Grades · 14.12.2026",
                      "Study v035 · Learnt & Badges · 14.12.2026",
                      "Study v036 · Weekday Colors · 14.12.2026",
                      "Study v037 · Sudak PDF · 16.12.2026",
                      "Study v038 · Packs Progress · 16.12.2026",
                      "Study v039 · Packs Checking · 16.12.2026",
                      "Study v040 · Portrait & Rain · 18.12.2026",
                      "Study v041 · Menu & Review · 24.12.2026",
                      "Study v042 · New Lessons · 24.12.2026",
                      "Study v043 · Spotlight · 24.12.2026",
                      "Study v044 · PiP Fit · 27.12.2026"):
        html = html.replace(old_label, "Study v045 · Sudak Scroll · 30.12.2026")
    old = "target:String(w.target),\n  translation:v10Text"
    new = "target:String(w.target),\n  lang:(cfg.lang&&cfg.lang.code)||'',ipa:w.ipa||'',\n  translation:v10Text"
    html = html.replace(old, new)
    html = html.replace("if(cached&&cached.raw===raw)return cached.entries;",
                        "if(cached&&cached.raw===raw&&cached.pack===PACKS[code])return cached.entries;")
    html = html.replace("v10EntryCache[code]={raw:raw,entries:entries}",
                        "v10EntryCache[code]={raw:raw,pack:PACKS[code],entries:entries}")
    # A progress update from a sibling tab can use the same in-place refresh as cloud sync.
    html = html.replace("mergeProgress(JSON.parse(e.newValue));renderAll();",
                        "mergeProgress(JSON.parse(e.newValue));if(location.hash==='#/all')v10RenderSyncResult();else renderAll();")
    css = "\n".join((SOURCE / name).read_text(encoding="utf-8") for name in STYLES)
    js = "\n\n".join((SOURCE / name).read_text(encoding="utf-8") for name in SCRIPTS)
    scriptable = (SOURCE.parents[1] / "Study-Sudak.js").read_text(encoding="utf-8")
    js = js.replace("__STUDY_SCRIPTABLE_SOURCE__", json.dumps(scriptable, ensure_ascii=True).replace("<", r"\u003c"))
    if "</script" in js.lower() or "</style" in css.lower():
        raise ValueError("Unsafe closing tag in a Sudak source file")
    html = embed_block(html, '<style id="sudak-styles">\n' + css + '\n</style>',
                       "<!-- SUDAK STYLES START -->", "<!-- SUDAK STYLES END -->", "</head>")
    html = embed_block(html, js, "/* SUDAK SCRIPTS START */", "/* SUDAK SCRIPTS END */",
                       "/* ---------- старт ---------- */")
    pip_css = (SOURCE / "sudak-pip.css").read_text(encoding="utf-8").rstrip()
    pip_js = (SOURCE / "sudak-pip.js").read_text(encoding="utf-8").rstrip()
    # Keep PiP cues offline and separate from the original definitions and quiz data.
    for marker, filename in (("__PIP_GLOSSES__", "pip-glosses.json"),
                             ("__PIP_KEYWORDS__", "pip-keywords.json"),
                             ("__PIP_SCHOOL__", "pip-school.json")):
        cues = json.loads((SOURCE / filename).read_text(encoding="utf-8"))
        if pip_js.count(marker) != 1 or not cues or not all(
            term.strip() and isinstance(cue, str) and cue.strip() for term, cue in cues.items()
        ):
            raise ValueError(f"Invalid PiP cues in {filename}")
        pip_js = pip_js.replace(marker, json.dumps(cues, ensure_ascii=False, separators=(",", ":")))
    if "</style" in pip_css.lower() or "</script" in pip_js.lower():
        raise ValueError("Unsafe closing tag in a PiP source file")
    html = embed_block(html, '<style id="sudak-pip-styles">\n' + pip_css + '\n</style>',
                       "<!-- SUDAK PIP START -->", "<!-- SUDAK PIP END -->", "</head>")
    return embed_block(html, pip_js, "/* SUDAK PIP START */", "/* SUDAK PIP END */",
                       "/* ---------- старт ---------- */")
