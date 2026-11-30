"""Attach keyboard-friendly grading to the original Study reader and pack reviews."""


def embed_answers(html):
    replacements = (
        ('focusSafeLessonHTML(html));', 'focusSafeLessonHTML(studyLessonKeyboardAnswers(html)));'),
        ('return chkGrade(ck.vals[i], r[1]);',
         'return studyPackGrade(ck.vals[i], r[1], v10Entries(c)[i] || {code:c, target:r[1]});'),
        ("return chkGrade(r.answers[i]||'',a);", "return studyPackGrade(r.answers[i]||'',a,w);"),
    )
    for original, updated in replacements:
        if updated not in html:
            if html.count(original) != 1:
                raise ValueError(f"Missing or ambiguous Study grading integration: {original}")
            html = html.replace(original, updated)
    return html
