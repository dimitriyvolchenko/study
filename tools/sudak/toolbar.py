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


THEMES = (
    ('auto', 'Auto', '자동', icon('<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor"/>')),
    ('light', 'Light', '라이트', icon('<circle cx="12" cy="12" r="4.25"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42m0-14.14-1.42 1.42m-11.3 11.3-1.42 1.42"/>')),
    ('rain', 'Rain', '비', RAIN),
    ('dark', 'Dark', '다크', icon('<path d="M20.5 14A8.8 8.8 0 1 1 10 3.5 7.6 7.6 0 0 0 20.5 14Z"/>')),
    ('night', 'Night', '밤', icon('<path d="M17 16.5a7.5 7.5 0 1 1-10-10 7.7 7.7 0 0 0 10 10ZM16 2v6m-3-3h6m.5 5.5V13M18.25 11.75h2.5"/>')),
    ('dusk', 'Dusk', '해질녘', icon('<path d="M2 15h20M6 19h12M7 15a5 5 0 0 1 10 0M12 4v2m-8 2 1.5 1.5M20 8l-1.5 1.5"/>')),
)


def embed_toolbar(html):
    def change(old, new, count=1):
        nonlocal html
        if html.count(old) != count:
            raise ValueError(f"Study toolbar anchor changed: {old[:66]}")
        html = html.replace(old, new)

    # Upgrade the legacy shell once. The icon artwork and scripts below are
    # refreshed on every build, including builds from a published index.
    if 'state.rain = s.rain === true;' not in html:
        change('state.theme = s.theme||"auto";', 'state.theme = s.theme||"auto";\n      state.rain = s.rain === true;')
        change('d.documentElement.setAttribute("data-theme", t);', 'applyStudyPalette(d, t);')
        change('id="logoBtn" aria-label="Home"', 'id="logoBtn" aria-label="Study · Home"')
        change('id="rback">', 'id="rback" aria-label="Back">')
        change('Light, dark, or follow the phone setting.', 'Choose a theme or follow the phone setting.')
        change("b.disabled=true;b.textContent='Saving';", 'drawSaveControl(b,true);')
        change("b.disabled=false;b.innerHTML='Hard save<span lang=\"ko\">저장</span>';", 'drawSaveControl(b,false);')
        change("b.innerHTML='Hard save<span lang=\"ko\">저장</span>';", 'drawSaveControl(b,false);')
        change("b.setAttribute('aria-label','Hard save progress to GitHub');", '')
        change('$("#ringVal").textContent = st.pct+"%";', '$("#ringVal").textContent = st.pct+"%";\n  $("#ringBtn").setAttribute("aria-label","Marks · "+st.pct+"%");')

    # One button moves between the main bar and lesson reader. Remove the
    # separate Rain shortcut and legacy click handlers when upgrading.
    if 'id="rainBtn"' in html:
        first = html.index('  <button type="button" class="icobtn" id="rainBtn"')
        html = html[:first] + html[html.index('  <button class="ring" id="ringBtn"', first):]
        change('$("#rainBtn").onclick = function(){ setTheme(state.rain ? state.theme : "rain"); };\n', '')
    handler = '$("#themeBtn").onclick = function(){ setTheme(isDark() ? "light" : "dark"); };\n'
    if handler in html:
        change(handler, '')
    if 'dockStudyTheme(host);' not in html:
        change('if(b&&host&&b.parentNode!==host)host.appendChild(b);}',
               'if(b&&host&&b.parentNode!==host)host.appendChild(b);dockStudyTheme(host);}')

    def insert_after(anchor, stop, body):
        nonlocal html
        first = html.index(anchor) + len(anchor)
        end = html.index(stop, first)
        html = html[:first] + body + html[end:]

    options = ''.join(f'        <button type="button" data-th="{key}" data-name="{label}">{art}{label}'
                      f'<span class="sm-sub" lang="ko">{ko}</span></button>\n'
                      for key, label, ko, art in THEMES)
    insert_after('<div class="seg" id="themeSeg">', '      </div>', '\n' + options)
    insert_after('id="back" style="visibility:hidden" aria-label="Back">', '</button>', BACK)
    insert_after('id="rback" aria-label="Back">', '</button>', BACK)
    insert_after("var glyph='", "';\n  button.innerHTML=glyph;", SNOW)
    reader = (HERE / "rain-reader.css").read_text(encoding="utf-8")
    js = (HERE / "toolbar.js").read_text(encoding="utf-8").replace("__RAIN_READER_CSS__", json.dumps(reader))
    if "</script" in js.lower():
        raise ValueError("Invalid toolbar source")
    first = html.index("function systemDark(){")
    first = html.index("\n}", first) + 2
    last = html.index("/* ---------- сводный список уроков", first)
    return html[:first] + "\n" + js + "\n" + html[last:]
