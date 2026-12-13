(function () {
  var page = document.querySelector('.domain-page');
  var index = document.getElementById('section-index');
  if (!page || !index) return;

  var domainNumber = Number(page.className.match(/\bdomain-(\d)\b/)[1]);
  var lessonSections = Array.prototype.slice.call(
    document.querySelectorAll('article > section.chapter[id^="t' + domainNumber + '-"]')
  );
  var taskLinks = Array.prototype.slice.call(
    document.querySelectorAll('.domain-index .tasks a:not([data-practice-link])')
  );
  var extraLinks = Array.prototype.slice.call(
    document.querySelectorAll('.section-index-extra a[data-section-link]')
  );
  var activeTaskId = '';
  var scheduled = false;
  var labels = {
    'Key points': 'Key points',
    'Definitions & explanations': 'Definitions',
    'How it works': 'How it works',
    'Practical example': 'Practical example',
    'Important things to remember': 'Remember',
    'Common mistakes & exam traps': 'Exam traps',
    'Current state vs exam guide': 'Current state',
    'Build exercise (hands-on)': 'Build exercise',
    'Key takeaways': 'Key takeaways',
    'Revision pointers': 'Revision pointers'
  };

  function currentTask() {
    var passed = lessonSections.filter(function (section) {
      return section.getBoundingClientRect().top <= 170;
    });
    return passed[passed.length - 1] || lessonSections[0];
  }

  function renderIndex(task) {
    if (!task || activeTaskId === task.id) return;
    activeTaskId = task.id;
    index.replaceChildren();

    var headings = Array.prototype.slice.call(task.querySelectorAll('h3[id]'));
    headings.forEach(function (heading, position) {
      var link = document.createElement('a');
      link.href = '#' + heading.id;
      link.dataset.sectionLink = heading.id;
      var number = document.createElement('span');
      number.className = 'n';
      number.textContent = String(position + 1).padStart(2, '0');
      link.appendChild(number);

      var headingText = heading.textContent.trim();
      var title = document.createElement('span');
      title.textContent = labels[headingText] || headingText;
      link.appendChild(title);
      index.appendChild(link);
    });

    taskLinks.forEach(function (link) {
      var isActive = link.getAttribute('href') === '#' + task.id;
      link.classList.toggle('cur', isActive);
      if (isActive) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  function updateActiveLink() {
    scheduled = false;
    var task = currentTask();
    renderIndex(task);

    if (!task) return;
    var headings = Array.prototype.slice.call(task.querySelectorAll('h3[id]'));
    var activeHeading = headings.filter(function (heading) {
      return heading.getBoundingClientRect().top <= 180;
    }).pop() || headings[0];
    var currentHash = window.location.hash;
    var quizActive = currentHash === '#dq' + domainNumber || currentHash.indexOf('#q-d' + domainNumber + '-') === 0;

    index.querySelectorAll('a[data-section-link]').forEach(function (link) {
      var active = !quizActive && Boolean(activeHeading && link.dataset.sectionLink === activeHeading.id);
      link.classList.toggle('on', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    extraLinks.forEach(function (link) {
      var active = currentHash === link.getAttribute('href').slice(link.getAttribute('href').indexOf('#'));
      link.classList.toggle('on', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });

  }

  function scheduleUpdate() {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(updateActiveLink);
  }

  page.querySelector('.domain-index').addEventListener('click', function (event) {
    var link = event.target.closest('a[href^="#"]');
    if (!link) return;
    var target = document.getElementById(link.getAttribute('href').slice(1));
    if (!target) return;

    event.preventDefault();
    window.history.pushState(null, '', link.getAttribute('href'));
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    updateActiveLink();
  });

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate);
  window.addEventListener('hashchange', scheduleUpdate);
  scheduleUpdate();
}());
