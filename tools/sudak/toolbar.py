"""Integrate the Study toolbar into the single-file shell without touching courses."""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent


def icon(shape):
    return ('<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
            'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + shape + '</svg>')


BACK = icon('<path d="m15 5-7 7 7 7"/>')
RAIN = icon('<path d="M6 15a4.5 4.5 0 0 1 .15-9A6 6 0 0 1 17 7a4 4 0 1 1 1 8"/>'
            '<path class="rain-drops" d="m9 14-1.5 3.5m5.5-2-2.5 6M17 16l-1.5 3.5"/>')
SNOW = icon('<path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 3 3-3M9 20l3-3 3 3'
            'M3.6 10.6l4.1-1.1-1.1-4.1m10.8 13.2-1.1-4.1 4.1-1.1'
            'M6.6 18.6l1.1-4.1-4.1-1.1m16.8-2.8-4.1-1.1 1.1-4.1"/>')


def embed_toolbar(html):
    def change(old, new, count=1):
        nonlocal html
        if html.count(old) != count:
            raise ValueError(f"Study toolbar anchor changed: {old[:66]}")
        html = html.replace(old, new)

    # Upgrade the legacy shell once. The icon artwork and scripts below are
    # refreshed on every build, including builds from a published index.
    if 'id="rainBtn"' not in html:
        change('state.theme = s.theme||"auto";', 'state.theme = s.theme||"auto";\n      state.rain = s.rain === true;')
        change('d.documentElement.setAttribute("data-theme", t);', 'applyStudyPalette(d, t);')
        change('$("#themeBtn").onclick =', '$("#rainBtn").onclick = function(){ setTheme(state.rain ? state.theme : "rain"); };\n$("#themeBtn").onclick =')
        change('  <button class="ring" id="ringBtn"', '  <button type="button" class="icobtn" id="rainBtn" aria-label="Rain · 비" aria-pressed="false"></button>\n  <button class="ring" id="ringBtn"')
        change('id="logoBtn" aria-label="Home"', 'id="logoBtn" aria-label="Study · Home"')
        change('id="rback">', 'id="rback" aria-label="Back">')
        change('Light, dark, or follow the phone setting.', 'Choose a theme or follow the phone setting.')
        start = html.index('<div class="seg" id="themeSeg">')
        end = html.index('      </div>', start)
        html = html[:end] + '        <button data-th="rain">Rain<span class="sm-sub" lang="ko">비</span></button>\n' + html[end:]
        change("b.disabled=true;b.textContent='Saving';", 'drawSaveControl(b,true);')
        change("b.disabled=false;b.innerHTML='Hard save<span lang=\"ko\">저장</span>';", 'drawSaveControl(b,false);')
        change("b.innerHTML='Hard save<span lang=\"ko\">저장</span>';", 'drawSaveControl(b,false);')
        change("b.setAttribute('aria-label','Hard save progress to GitHub');", '')
        change('$("#ringVal").textContent = st.pct+"%";', '$("#ringVal").textContent = st.pct+"%";\n  $("#ringBtn").setAttribute("aria-label","Marks · "+st.pct+"%");')

    def insert_after(anchor, stop, body):
        nonlocal html
        first = html.index(anchor) + len(anchor)
        end = html.index(stop, first)
        html = html[:first] + body + html[end:]

    insert_after('id="back" style="visibility:hidden" aria-label="Back">', '</button>', BACK)
    insert_after('id="rback" aria-label="Back">', '</button>', BACK)
    insert_after('id="rainBtn" aria-label="Rain · 비" aria-pressed="false">', '</button>', RAIN)
    insert_after('<button data-th="rain">', 'Rain<span', RAIN)
    insert_after("var glyph='", "';\n  button.innerHTML=glyph;", SNOW)
    reader = (HERE / "rain-reader.css").read_text(encoding="utf-8")
    js = (HERE / "toolbar.js").read_text(encoding="utf-8").replace("__RAIN_READER_CSS__", json.dumps(reader))
    if "</script" in js.lower():
        raise ValueError("Invalid toolbar source")
    first = html.index("function systemDark(){")
    first = html.index("\n}", first) + 2
    last = html.index("/* ---------- сводный список уроков", first)
    return html[:first] + "\n" + js + "\n" + html[last:]
