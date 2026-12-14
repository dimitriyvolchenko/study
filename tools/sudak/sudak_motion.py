"""Keep the existing, per-profile reorder controls independent of the page layout."""


def embed_motion(page):
    start = page.index("function v7SetPref(key,value){")
    end = page.index("/* Study v010", start)
    html = page[start:end]

    def replace(old, new):
        nonlocal html
        if new in html:
            return
        if html.count(old) != 1:
            raise ValueError("Unexpected Study sort markup: " + old[:65])
        html = html.replace(old, new, 1)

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
    replace('Drag ☰ or use ↑ ↓ to rearrange Rocket boxes. Your Sudak order stays independent. <span class="ko">순서 변경</span>',
            'Drag ☰ or tap ↑ ↓ to reorder Rocket only. <span class="ko" lang="ko">☰를 끌거나 ↑ ↓를 눌러 로켓 순서만 변경</span>')
    replace("""Drag '+c+' to change position" title="Drag to rearrange" aria-roledescription="drag handle""",
            """Drag '+c+' to change position · '+c+' 끌어서 이동" title="Drag to rearrange · 끌어서 순서 변경" aria-roledescription="drag handle · 드래그 핸들""")
    replace("""Move '+c+' up">↑""", """Move '+c+' up · '+c+' 위로 이동">↑""")
    replace("""Move '+c+' down">↓""", """Move '+c+' down · '+c+' 아래로 이동">↓""")
    return page[:start] + html + page[end:]
