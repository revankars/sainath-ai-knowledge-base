(function () {
  var status = document.getElementById('progress-status');
  var storageKey = 'ai-study-portal.completed-domains';
  var completed = [];

  function showStorageError(message, error) {
    status.hidden = false;
    status.textContent = message;
    console.error(message, error);
  }

  try {
    var storedProgress = localStorage.getItem(storageKey);
    if (storedProgress) {
      var parsedProgress = JSON.parse(storedProgress);
      if (!Array.isArray(parsedProgress)) throw new Error('Stored domain progress must be an array.');
      completed = parsedProgress;
    }
  } catch (error) {
    showStorageError('Progress could not be loaded from browser storage. You can still track completed domains for this session.', error);
  }

  function saveProgress() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(completed));
    } catch (error) {
      showStorageError('Progress could not be saved. Your selected domains remain marked for this session.', error);
    }
  }

  document.querySelectorAll('.progress-toggle input').forEach(function (input) {
    input.checked = completed.indexOf(input.dataset.domain) !== -1;
    input.addEventListener('change', function () {
      completed = completed.filter(function (domain) {
        return domain !== input.dataset.domain;
      });
      if (input.checked) completed.push(input.dataset.domain);
      saveProgress();
    });
  });
}());
