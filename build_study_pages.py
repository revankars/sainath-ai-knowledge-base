import html
import json
import re
from html.parser import HTMLParser
from pathlib import Path


ROOT = Path(__file__).parent
GUIDE_PATH = ROOT / "claude-certified-architect.html"
DOMAIN_TITLES = {
    1: "Agentic Architecture &amp; Orchestration",
    2: "Tool Design &amp; MCP Integration",
    3: "Claude Code Configuration &amp; Workflows",
    4: "Prompt Engineering &amp; Structured Output",
    5: "Context Management &amp; Reliability",
}


class TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.skipped = 0

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style"}:
            self.skipped += 1

    def handle_endtag(self, tag):
        if tag in {"script", "style"} and self.skipped:
            self.skipped -= 1

    def handle_data(self, data):
        if not self.skipped:
            self.parts.append(data)


def element_by_id(source, tag, element_id):
    opener = re.compile(
        rf"<{tag}\b(?=[^>]*\bid=[\"']{re.escape(element_id)}[\"'])[^>]*>",
        re.IGNORECASE,
    )
    match = opener.search(source)
    if not match:
        raise ValueError(f"Could not find #{element_id}")

    depth = 0
    tokens = re.compile(rf"</?{tag}\b[^>]*>", re.IGNORECASE)
    for token in tokens.finditer(source, match.start()):
        if token.group().startswith("</"):
            depth -= 1
            if depth == 0:
                return match.start(), token.end(), source[match.start():token.end()]
        elif not token.group().endswith("/>"):
            depth += 1
    raise ValueError(f"Could not close #{element_id}")


def text_content(markup):
    parser = TextExtractor()
    parser.feed(markup)
    return re.sub(r"\s+", " ", " ".join(parser.parts)).strip()


def heading(markup):
    match = re.search(r"<h[1-4]\b[^>]*>(.*?)</h[1-4]>", markup, re.IGNORECASE | re.DOTALL)
    return text_content(match.group(1)) if match else "Study material"


def add_section_ids(markup, task_id):
    section_number = 0

    def replace(match):
        nonlocal section_number
        section_number += 1
        attributes = match.group(1)
        if re.search(r"\bid=", attributes):
            return match.group(0)
        return f'<h3{attributes} id="{task_id}-s{section_number}">{match.group(2)}</h3>'

    return re.sub(r"<h3\b([^>]*)>(.*?)</h3>", replace, markup, flags=re.IGNORECASE | re.DOTALL)


def rewrite_links(markup):
    def replace(match):
        fragment = match.group(1)
        domain_match = re.fullmatch(r"d([1-5])", fragment)
        task_match = re.fullmatch(r"t([1-5])-(\d+)", fragment)
        question_match = re.fullmatch(r"dq([1-5])", fragment)
        if domain_match:
            return f'href="domain-{domain_match.group(1)}.html#{fragment}"'
        if task_match:
            return f'href="domain-{task_match.group(1)}.html#{fragment}"'
        if question_match:
            return f'href="domain-{question_match.group(1)}.html#{fragment}"'
        if fragment == "pt":
            return 'href="practice-test.html#pt"'
        if fragment == "terms" or fragment.startswith("terms-d"):
            return f'href="quick-revision.html#{fragment}"'
        return match.group(0)

    return re.sub(r"""href=["']#([^"']+)["']""", replace, markup)


def get_question_data(source):
    for line in source.splitlines():
        if line.startswith("const DATA="):
            start = len("const DATA=")
            end = line.index(";const PT_MIN=")
            return json.loads(line[start:end])
    raise ValueError("Could not locate question data in the guide script")


def get_test_settings(source):
    match = re.search(r"const PT_MIN=(\d+);const PT_PASS=(\d+);", source)
    if not match:
        raise ValueError("Could not locate the timed-test settings in the guide script")
    return {"timeLimitMinutes": int(match.group(1)), "passTarget": int(match.group(2))}


def get_mini_quiz_data():
    source = (ROOT / "quizzes.html").read_text(encoding="utf-8")
    for line in source.splitlines():
        marker = "const QUIZZES="
        if marker in line:
            start = line.index(marker) + len(marker)
            quizzes, _ = json.JSONDecoder().raw_decode(line, start)
            return quizzes
    raise ValueError("Could not locate the mini-quiz data in quizzes.html")


def make_domain_page(number, title, description, lessons, overview, practice):
    task_links = "\n".join(
        f'<a href="#{task_id}" aria-label="{html.escape(task_title, quote=True)}">{number}.{i}</a>'
        for i, (task_id, task_title, _) in enumerate(lessons, start=1)
    )
    previous = f'<a href="domain-{number - 1}.html">← Previous domain</a>' if number > 1 else '<a href="index.html">← Portal home</a>'
    following = f'<a href="domain-{number + 1}.html">Next domain →</a>' if number < 5 else '<a href="quick-revision.html">Quick revision →</a>'
    practice = re.sub(
        rf'(<section\b[^>]*id="dq{number}"[^>]*>)',
        rf'\1<p>Answer and submit questions one at a time to see the explanation, or grade the full set when you are ready.</p>',
        practice,
        count=1,
    )
    practice = practice.replace("Check answers", "Grade all answers")
    practice = practice.replace(
        "</form>",
        f'</form><p class="score" id="d{number}-progress"></p>',
        1,
    )

    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Domain {number}: {html.escape(text_content(title))} study notes and practice questions.">
  <title>Domain {number} · {html.escape(text_content(title))} | AI Study Portal</title>
  <link rel="stylesheet" href="portal-theme.css">
  <script src="study-questions.js" defer></script>
  <script src="domain-practice.js" defer></script>
</head>
<body class="guide-page domain-page domain-{number}">
  <div class="topbar">
    <a class="logo display" href="index.html"><i aria-hidden="true"><b></b><b></b><b></b><b></b></i>AI Study Portal</a>
    <nav class="dtabs" aria-label="Study navigation">
      <a href="index.html">All domains</a>
      <a href="quick-revision.html">Quick revision</a>
      <a href="quizzes.html">Quizzes</a>
      <a href="practice-test.html">Mock exam</a>
    </nav>
  </div>
  <header class="domain-banner">
    <a class="portal-back" href="index.html">← AI Study Portal</a>
    <div class="tag">Domain {number} · CCAR-F</div>
    <h1>{title}</h1>
    <p>{html.escape(description)}</p>
    <span class="pill">{len(lessons)} lessons · <a href="#dq{number}">20 practice questions</a></span>
  </header>
  <main class="wrap">
    <div class="layout">
      <nav class="domain-index" aria-label="On this page">
        <h3 class="index-title">On this page</h3>
        <div class="section-index" id="section-index"></div>
        <div class="section-index-extra">
          <a href="quick-revision.html#terms-d{number}" data-section-link="terms-d{number}"><span class="n">11</span><span>Key distinctions</span></a>
          <a href="#dq{number}" data-section-link="dq{number}"><span class="n">12</span><span>Quick quiz</span></a>
        </div>
        <div class="tasks" aria-label="Domain lessons">
          {task_links}
        </div>
      </nav>
      <article>
        {rewrite_links(overview)}
        {''.join(rewrite_links(markup) for _, _, markup in lessons)}
        {rewrite_links(practice)}
        <div class="pager">{previous}{following}</div>
      </article>
    </div>
  </main>
  <footer class="portal-footer"><a href="quick-revision.html">Quick revision</a> · <a href="index.html">Study library</a></footer>
  <script src="domain-index.js"></script>
</body>
</html>"""


def make_practice_test_page(test_section):
    test_section = test_section.replace('class="card legacy-practice"', 'class="card"')
    test_section = test_section.replace('<div class="ptbar">', '<div class="ptbar" id="pt-controls">')
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="A timed, 60-question CCAR-F practice exam with domain scoring, explanations, and answer key.">
  <title>Comprehensive Timed Practice Test · CCAR-F | AI Study Portal</title>
  <link rel="stylesheet" href="portal-theme.css">
  <script src="exam-questions.js" defer></script>
  <script src="practice-test.js" defer></script>
</head>
<body class="guide-page practice-test-page">
  <div class="topbar">
    <a class="logo display" href="index.html"><i aria-hidden="true"><b></b><b></b><b></b><b></b></i>AI Study Portal</a>
    <nav class="dtabs" aria-label="Study navigation">
      <a href="index.html">All domains</a>
      <a href="quick-revision.html">Quick revision</a>
      <a href="quizzes.html">Quizzes</a>
      <a href="claude-certified-architect.html#cumq">Cumulative questions</a>
    </nav>
  </div>
  <header class="domain-banner">
    <a class="portal-back" href="index.html">← AI Study Portal</a>
    <div class="tag">Exam simulation · CCAR-F</div>
    <h1>Comprehensive Timed Practice Test</h1>
    <p>Simulate the full exam with 60 questions in 120 minutes, weighted across all five domains. The answer key stays hidden while the test is in progress.</p>
  </header>
  <main class="wrap"><div class="layout">
    <nav class="domain-index" aria-label="On this page">
      <h3 class="index-title">On this page</h3>
      <div class="section-index">
        <a href="#pt"><span class="n">01</span>Test overview</a>
        <a href="#pt-controls"><span class="n">02</span>Timer &amp; controls</a>
        <a href="#pt-key"><span class="n">03</span>Answer key</a>
      </div>
    </nav>
    <article>{test_section}</article>
  </div></main>
  <footer class="portal-footer"><a href="index.html">Back to the study library</a></footer>
</body>
</html>"""


def main():
    source = GUIDE_PATH.read_text(encoding="utf-8")
    question_data = get_question_data(source)
    test_settings = get_test_settings(source)
    mini_quizzes = get_mini_quiz_data()
    domain_questions = {f"d{number}": question_data[f"d{number}"] for number in range(1, 6)}
    (ROOT / "study-questions.js").write_text(
        "window.STUDY_QUESTIONS = " + json.dumps(domain_questions, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    (ROOT / "exam-questions.js").write_text(
        "window.EXAM_QUESTIONS = "
        + json.dumps(
            {"questions": question_data["pt"], **test_settings},
            ensure_ascii=False,
            separators=(",", ":"),
        )
        + ";\n",
        encoding="utf-8",
    )
    _, _, test_section = element_by_id(source, "section", "pt")
    (ROOT / "practice-test.html").write_text(
        make_practice_test_page(test_section),
        encoding="utf-8",
    )

    domain_ranges = {}
    for number in range(1, 6):
        start, end, overview = element_by_id(source, "section", f"d{number}")
        domain_ranges[number] = (start, end, overview)

    for number in range(1, 6):
        start, _, overview = domain_ranges[number]
        end = domain_ranges[number + 1][0] if number < 5 else element_by_id(source, "section", "terms")[0]
        segment = source[start:end]
        task_ids = re.findall(r'<section\b[^>]*\bid=["\'](t\d+-\d+)["\']', segment)
        lessons = []
        for task_id in task_ids:
            _, _, markup = element_by_id(segment, "section", task_id)
            lessons.append((task_id, heading(markup), add_section_ids(markup, task_id)))
        question_id = f"dq{number}"
        _, _, practice = element_by_id(source, "section", question_id)
        intro_match = re.search(r"<p\b[^>]*>(.*?)</p>", overview, re.IGNORECASE | re.DOTALL)
        description = text_content(intro_match.group(1)) if intro_match else text_content(overview)
        overview_display = re.sub(r"<h2\b[^>]*>.*?</h2>", "", overview, count=1, flags=re.IGNORECASE | re.DOTALL)
        (ROOT / f"domain-{number}.html").write_text(
            make_domain_page(number, DOMAIN_TITLES[number], description, lessons, overview_display, practice),
            encoding="utf-8",
        )

    _, terms_end, terms = element_by_id(source, "section", "terms")
    terms_start, _, _ = element_by_id(source, "section", "terms")
    terms = rewrite_links(source[terms_start:terms_end])
    quick_page = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Quick revision notes, definitions, exam traps, and decision points for all five CCAR-F domains.">
  <title>Quick Revision · CCAR-F | AI Study Portal</title>
  <link rel="stylesheet" href="portal-theme.css">
</head>
<body class="guide-page quick-page">
  <div class="topbar">
    <a class="logo display" href="index.html"><i aria-hidden="true"><b></b><b></b><b></b><b></b></i>AI Study Portal</a>
    <nav class="dtabs" aria-label="Study navigation">
      <a href="index.html">All domains</a><a class="on" href="quick-revision.html">Quick revision</a>
      <a href="quizzes.html">Quizzes</a><a href="claude-certified-architect.html#cumq">Cumulative questions</a><a href="practice-test.html">Mock exam</a>
    </nav>
  </div>
  <header class="domain-banner">
    <a class="portal-back" href="index.html">← AI Study Portal</a>
    <div class="tag">Final review · all five domains</div>
    <h1 class="display">Quick Revision</h1>
    <p>Definitions, distinctions, decision points, exam traps, and revision pointers from the full CCAR-F guide.</p>
  </header>
  <main class="wrap"><article>{terms}</article></main>
  <footer class="portal-footer"><a href="index.html">Back to the study library</a></footer>
</body>
</html>"""
    (ROOT / "quick-revision.html").write_text(quick_page, encoding="utf-8")

    index = []

    def add_entry(title, domain, url, markup_or_text):
        text = text_content(markup_or_text)
        index.append({"title": title, "domain": domain, "url": url, "text": text})

    for anchor in ("scope", "exam"):
        _, _, markup = element_by_id(source, "section", anchor)
        add_entry(heading(markup), "Guide overview", f"claude-certified-architect.html#{anchor}", markup)

    for number in range(1, 6):
        add_entry(
            f"Domain {number} — {text_content(DOMAIN_TITLES[number])}",
            f"Domain {number}",
            f"domain-{number}.html#d{number}",
            domain_ranges[number][2],
        )
        start = domain_ranges[number][0]
        end = domain_ranges[number + 1][0] if number < 5 else terms_start
        segment = source[start:end]
        for task_id in re.findall(r'<section\b[^>]*\bid=["\'](t\d+-\d+)["\']', segment):
            _, _, markup = element_by_id(segment, "section", task_id)
            add_entry(heading(markup), f"Domain {number} lesson", f"domain-{number}.html#{task_id}", markup)

        _, _, term_markup = element_by_id(source, "div", f"terms-d{number}")
        add_entry(
            f"Domain {number} quick revision — {text_content(DOMAIN_TITLES[number])}",
            f"Domain {number} quick revision",
            f"quick-revision.html#terms-d{number}",
            term_markup,
        )

        for question_number, question in enumerate(question_data[f"d{number}"], start=1):
            text = " ".join([question["q"], *question["o"], question["e"]])
            add_entry(
                f"Domain {number} practice question {question_number}",
                f"Domain {number} practice",
                f"domain-{number}.html#q-d{number}-{question_number}",
                text,
            )

    add_entry("Quick revision — all domains", "Quick revision", "quick-revision.html#terms", terms)
    for question_number, question in enumerate(question_data["cum"], start=1):
        text = " ".join([question["q"], *question["o"], question["e"]])
        add_entry(
            f"Cumulative review question {question_number}",
            "Cumulative practice",
            f"claude-certified-architect.html#q-cum-{question_number}",
            text,
        )
    for quiz in mini_quizzes:
        for question_number, question in enumerate(quiz["qs"], start=1):
            text = " ".join([question["q"], *question["o"], question["w"]])
            add_entry(
                f"CCAR-F mini quiz {quiz['n']} question {question_number}",
                f"Mini quiz {quiz['n']} · Domain {question['d']}",
                f"quizzes.html?quiz={quiz['n']}&question={question_number}#v-quiz",
                text,
            )
    for question_number, question in enumerate(question_data["pt"], start=1):
        text = " ".join([question["q"], *question["o"], question["e"]])
        add_entry(
            f"Timed practice question {question_number}",
            "Timed practice",
            "practice-test.html#pt",
            text,
        )

    (ROOT / "study-search-index.js").write_text(
        "window.STUDY_SEARCH_INDEX = " + json.dumps(index, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print(f"Generated 5 domain pages, quick revision, practice test, and {len(index)} searchable entries.")


if __name__ == "__main__":
    main()
