(function () {
  "use strict";

  var test = window.EXAM_QUESTIONS;
  var questions = test.questions;
  var totalSeconds = test.timeLimitMinutes * 60;
  var timer = null;
  var secondsLeft = totalSeconds;
  var running = false;
  var submitted = false;
  var box = document.getElementById("pt-box");
  var form = document.getElementById("pt-form");
  var clock = document.getElementById("pt-clock");
  var startButton = document.getElementById("pt-start");
  var submitButton = document.getElementById("pt-submit");
  var resetButton = document.getElementById("pt-reset");
  var message = document.getElementById("pt-msg");
  var answerKey = document.getElementById("pt-key");
  var score = document.getElementById("pt-score");
  var breakdown = document.getElementById("pt-breakdown");
  var domainNames = {
    1: "Agentic Architecture & Orchestration",
    2: "Tool Design & MCP Integration",
    3: "Claude Code Configuration & Workflows",
    4: "Prompt Engineering & Structured Output",
    5: "Context Management & Reliability"
  };

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[character];
    });
  }

  function formatTime(seconds) {
    var minutes = Math.floor(seconds / 60);
    var remainder = seconds % 60;
    return String(minutes).padStart(2, "0") + ":" + String(remainder).padStart(2, "0");
  }

  function renderQuestions() {
    form.innerHTML = questions.map(function (question, index) {
      var number = index + 1;
      var options = question.o.map(function (option, optionIndex) {
        var letter = String.fromCharCode(65 + optionIndex);
        return '<label class="q-option"><input type="radio" name="pt-q-' + number +
          '" value="' + optionIndex + '"><span class="option-letter">' + letter +
          '</span><span class="option-text">' + escapeHtml(option) + "</span></label>";
      }).join("");
      return '<section class="q" id="q-pt-' + number + '"><div class="qh"><span class="qmeta">' +
        escapeHtml(question.t) + '</span><span class="qmeta">Question ' + number +
        " of " + questions.length + '</span></div><p class="qt">' +
        escapeHtml(question.q) + '</p><fieldset class="q-options"><legend class="sr-only">Choose one answer</legend>' +
        options + '</fieldset><p class="feedback" id="pt-feedback-' + number +
        '" hidden></p></section>';
    }).join("");
  }

  function updateClock() {
    clock.textContent = formatTime(Math.max(secondsLeft, 0));
    clock.classList.toggle("low", secondsLeft <= 300);
  }

  function gradeTest() {
    var correct = 0;
    var domains = {};
    for (var domain = 1; domain <= 5; domain += 1) {
      domains[domain] = { correct: 0, total: 0 };
    }

    questions.forEach(function (question, index) {
      var number = index + 1;
      var selected = form.querySelector('input[name="pt-q-' + number + '"]:checked');
      var isCorrect = selected && Number(selected.value) === question.a;
      var domain = Number(question.t.split(".")[0]);
      var feedback = document.getElementById("pt-feedback-" + number);
      var expected = String.fromCharCode(65 + question.a);
      domains[domain].total += 1;

      if (isCorrect) {
        correct += 1;
        domains[domain].correct += 1;
      }

      feedback.innerHTML = (isCorrect ? "<strong>Correct.</strong> " :
        selected ? "<strong>Incorrect.</strong> " : "<strong>Not answered.</strong> ") +
        "Correct answer: " + expected + ". " + escapeHtml(question.e);
      feedback.hidden = false;
    });

    var percentage = Math.round((correct / questions.length) * 100);
    score.textContent = "Score: " + correct + " of " + questions.length + " (" + percentage + "%). " +
      (percentage >= test.passTarget ? "At or above the " + test.passTarget + "% practice target." :
        "Below the " + test.passTarget + "% practice target.");
    breakdown.innerHTML = '<table><thead><tr><th>Domain</th><th>Correct</th><th>Questions</th><th>Score</th></tr></thead><tbody>' +
      Object.keys(domains).map(function (domain) {
        var result = domains[domain];
        var domainPercentage = Math.round((result.correct / result.total) * 100);
        return "<tr><td>" + domainNames[domain] + "</td><td>" + result.correct +
          "</td><td>" + result.total + "</td><td>" + domainPercentage + "%</td></tr>";
      }).join("") + "</tbody></table>";
    form.querySelectorAll("input").forEach(function (input) {
      input.disabled = true;
    });
    submitted = true;
    submitButton.disabled = true;
    startButton.textContent = "Retake test";
    answerKey.hidden = false;
    return { percentage: percentage, correct: correct };
  }

  function finish(automatic) {
    if (!running) return;
    running = false;
    window.clearInterval(timer);
    var elapsed = totalSeconds - Math.max(secondsLeft, 0);
    var result = gradeTest();
    message.textContent = (automatic ? "Time is up — the test was submitted automatically. " : "Submitted. ") +
      "Time used: " + formatTime(elapsed) + ". " +
      (result.percentage >= test.passTarget ?
        "Use the domain breakdown and explanations to guide your review." :
        "Review the explanations and weaker domains before trying again.");
  }

  function startTest() {
    if (running) return;
    if (submitted) resetTest();
    renderQuestions();
    box.hidden = false;
    answerKey.hidden = true;
    answerKey.open = false;
    secondsLeft = totalSeconds;
    updateClock();
    running = true;
    submitButton.disabled = false;
    message.textContent = "Test in progress. Answers and the key stay hidden until you submit.";
    timer = window.setInterval(function () {
      secondsLeft -= 1;
      updateClock();
      if (secondsLeft <= 0) finish(true);
    }, 1000);
    box.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function resetTest() {
    running = false;
    submitted = false;
    window.clearInterval(timer);
    timer = null;
    form.replaceChildren();
    box.hidden = true;
    score.textContent = "";
    breakdown.replaceChildren();
    answerKey.hidden = false;
    answerKey.open = false;
    secondsLeft = totalSeconds;
    updateClock();
    submitButton.disabled = true;
    startButton.textContent = "Start timed test";
    message.textContent = "";
  }

  startButton.addEventListener("click", startTest);
  submitButton.addEventListener("click", function () {
    finish(false);
  });
  resetButton.addEventListener("click", resetTest);
  updateClock();
})();
