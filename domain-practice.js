(function () {
  var pageMatch = document.body.className.match(/\bdomain-(\d)\b/);
  if (!pageMatch) return;

  var key = 'd' + pageMatch[1];
  var questions = window.STUDY_QUESTIONS[key];
  var form = document.getElementById(key + '-form');
  var progress = document.getElementById(key + '-progress');
  if (!questions || !form || !progress) {
    console.error('The domain practice bank could not be initialized.', { key: key });
    return;
  }

  var letters = 'ABCD';

  function createElement(tag, className, text) {
    var element = document.createElement(tag);
    if (className) element.className = className;
    if (text != null) element.textContent = text;
    return element;
  }

  function checkedAnswer(questionIndex) {
    return form.querySelector('input[name="' + key + '_' + questionIndex + '"]:checked');
  }

  function feedbackFor(questionIndex) {
    return document.getElementById(key + '_f' + questionIndex);
  }

  function showAnswer(questionIndex, revealUnanswered) {
    var question = questions[questionIndex];
    var answer = checkedAnswer(questionIndex);
    var feedback = feedbackFor(questionIndex);
    var correct = letters[question.a] + '. ' + question.o[question.a];

    feedback.className = 'feedback show';
    if (!answer && !revealUnanswered) {
      feedback.classList.add('bad');
      feedback.textContent = 'Choose an answer before checking.';
      return false;
    }

    var isCorrect = answer && Number(answer.value) === question.a;
    feedback.classList.add(isCorrect ? 'ok' : 'bad');
    feedback.textContent = isCorrect
      ? 'Correct. ' + question.e
      : (answer ? 'Incorrect. ' : 'Not answered. ') + 'Correct answer: ' + correct + '. ' + question.e;
    form.querySelectorAll('input[name="' + key + '_' + questionIndex + '"]').forEach(function (input) {
      input.disabled = true;
    });

    var submit = form.querySelector('#submit-' + key + '-' + questionIndex);
    submit.disabled = true;
    submit.textContent = 'Answer checked';
    updateProgress();
    return true;
  }

  function updateProgress() {
    var checkedCount = form.querySelectorAll('.question-submit:disabled').length;
    var correctCount = questions.reduce(function (total, question, index) {
      var answer = checkedAnswer(index);
      return total + (answer && Number(answer.value) === question.a ? 1 : 0);
    }, 0);
    progress.textContent = 'Checked ' + checkedCount + ' of ' + questions.length + ' · ' + correctCount + ' correct.';
  }

  questions.forEach(function (question, index) {
    var card = createElement('div', 'q');
    card.id = 'q-' + key + '-' + (index + 1);
    var header = createElement('div', 'qh');
    header.appendChild(createElement('b', null, (index + 1) + '. '));
    header.appendChild(createElement('span', 'qmeta', 'Task ' + question.t));
    card.appendChild(header);
    card.appendChild(createElement('div', 'qt', question.q));

    var options = createElement('fieldset', 'q-options');
    options.appendChild(createElement('legend', 'sr-only', 'Choose one answer'));
    question.o.forEach(function (option, optionIndex) {
      var label = createElement('label', 'q-option');
      var input = createElement('input');
      input.type = 'radio';
      input.name = key + '_' + index;
      input.value = String(optionIndex);
      input.id = key + '_' + index + '_' + optionIndex;
      label.htmlFor = input.id;
      label.appendChild(input);
      label.appendChild(createElement('span', 'option-letter', letters[optionIndex]));
      label.appendChild(createElement('span', 'option-text', option));
      options.appendChild(label);
    });
    card.appendChild(options);

    var feedback = createElement('div', 'feedback');
    feedback.id = key + '_f' + index;
    card.appendChild(feedback);

    var submit = createElement('button', 'question-submit', 'Check answer');
    submit.type = 'button';
    submit.id = 'submit-' + key + '-' + index;
    submit.addEventListener('click', function () {
      showAnswer(index);
    });
    card.appendChild(submit);
    form.appendChild(card);
  });

  document.getElementById(key + '-grade').addEventListener('click', function () {
    var correct = 0;
    questions.forEach(function (question, index) {
      var answer = checkedAnswer(index);
      if (answer && Number(answer.value) === question.a) correct++;
      showAnswer(index, true);
    });
    var percent = Math.round(100 * correct / questions.length);
    document.getElementById(key + '-score').textContent =
      'Score: ' + correct + ' / ' + questions.length + ' (' + percent + '%).';
  });

  document.getElementById(key + '-reset').addEventListener('click', function () {
    form.querySelectorAll('input').forEach(function (input) {
      input.checked = false;
      input.disabled = false;
    });
    form.querySelectorAll('.feedback').forEach(function (feedback) {
      feedback.className = 'feedback';
      feedback.textContent = '';
    });
    form.querySelectorAll('.question-submit').forEach(function (button) {
      button.disabled = false;
      button.textContent = 'Check answer';
    });
    document.getElementById(key + '-score').textContent = '';
    progress.textContent = 'Checked 0 of ' + questions.length + ' · 0 correct.';
  });

  progress.textContent = 'Checked 0 of ' + questions.length + ' · 0 correct.';

  if (window.location.hash) {
    var target = document.getElementById(window.location.hash.slice(1));
    if (target) target.scrollIntoView({ block: 'start' });
  }
}());
