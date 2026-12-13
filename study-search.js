(function () {
  var input = document.getElementById('study-search');
  var panel = document.getElementById('search-results');
  var entries = window.STUDY_SEARCH_INDEX || [];
  var resultLimit = 8;
  var matches = [];
  var expanded = false;

  function normalize(value) {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9_]+/g, ' ').trim();
  }

  function makeExcerpt(entry, tokens) {
    var text = entry.text.replace(/\s+/g, ' ').trim();
    var normalized = normalize(text);
    var firstIndex = -1;
    tokens.forEach(function (token) {
      var index = normalized.indexOf(token);
      if (index >= 0 && (firstIndex === -1 || index < firstIndex)) firstIndex = index;
    });
    if (firstIndex < 0) return text.slice(0, 170) + (text.length > 170 ? '…' : '');

    var start = Math.max(0, firstIndex - 65);
    var end = Math.min(text.length, start + 190);
    return (start ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
  }

  function appendResult(entry, tokens) {
    var link = document.createElement('a');
    link.className = 'search-result';
    link.href = entry.url;

    var category = document.createElement('span');
    category.className = 'search-category';
    category.textContent = entry.domain;
    link.appendChild(category);

    var title = document.createElement('strong');
    title.textContent = entry.title;
    link.appendChild(title);

    var excerpt = document.createElement('span');
    excerpt.className = 'search-excerpt';
    excerpt.textContent = makeExcerpt(entry, tokens);
    link.appendChild(excerpt);
    panel.appendChild(link);
  }

  function render(tokens) {
    panel.replaceChildren();
    if (!tokens.length) {
      panel.hidden = true;
      return;
    }

    panel.hidden = false;
    var heading = document.createElement('p');
    heading.className = 'search-summary';
    heading.textContent = matches.length
      ? matches.length + ' matching study sections'
      : 'No matches. Try a lesson name, concept, term, or question keyword.';
    panel.appendChild(heading);

    var visibleCount = expanded ? matches.length : Math.min(resultLimit, matches.length);
    matches.slice(0, visibleCount).forEach(function (result) {
      appendResult(result.entry, tokens);
    });

    if (matches.length > resultLimit) {
      var toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'search-more';
      toggle.textContent = expanded ? 'Show fewer results' : 'Show all ' + matches.length + ' results';
      toggle.addEventListener('click', function () {
        expanded = !expanded;
        render(tokens);
      });
      panel.appendChild(toggle);
    }
  }

  input.addEventListener('input', function () {
    var query = normalize(input.value);
    var tokens = query ? query.split(/\s+/).filter(Boolean) : [];
    expanded = false;

    if (!tokens.length) {
      matches = [];
      render(tokens);
      return;
    }

    matches = entries.map(function (entry, originalIndex) {
      var title = normalize(entry.title);
      var text = normalize(entry.text);
      var combined = title + ' ' + text;
      if (!tokens.every(function (token) { return combined.indexOf(token) !== -1; })) return null;

      var score = tokens.reduce(function (total, token) {
        var occurrences = combined.split(token).length - 1;
        return total + (title.indexOf(token) !== -1 ? 12 + Math.min(occurrences, 5) : Math.min(occurrences, 8) * 2);
      }, 0);
      if (title.indexOf(query) !== -1) score += 30;
      else if (text.indexOf(query) !== -1) score += 8;
      return { entry: entry, score: score, originalIndex: originalIndex };
    }).filter(Boolean).sort(function (a, b) {
      return b.score - a.score || a.originalIndex - b.originalIndex;
    });

    render(tokens);
  });
}());
