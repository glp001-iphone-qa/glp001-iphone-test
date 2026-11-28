/* Silent on-screen guidance. Authored practice data is validated before compilation. */
(() => {
  'use strict';
  const contract = window.GLP_BREATHING;
  const root = document.documentElement;
  if (!contract || root.dataset.contentLayer !== contract.spec.kind || root.dataset.practiceKind !== contract.spec.practice) return;
  const $ = id => document.getElementById(id);
  const stage = $('pacer-stage'), card = $('pacer-card'), orb = $('pacer-orb'), dot = $('box-dot');
  const phase = $('phase'), detail = $('phase-detail'), count = $('phase-count'), state = $('breathing-state');
  const start = $('breathing-start'), pause = $('breathing-pause'), stop = $('breathing-stop'), next = $('breathing-next');
  const patternSelect = $('breathing-pattern'), paceSelect = $('breathing-pace'), motion = $('show-motion'), languageSelect = $('breathing-language');
  const guidance = $('sigh-guidance'), ownPace = $('sigh-self-paced'), followPace = $('sigh-follow-pace');
  const returnSelfPaced = $('return-self-paced'), pacedNotice = $('sigh-paced-notice'), announcement = $('breathing-announcement');
  if (!next || !languageSelect || !$('manual-notice') || !guidance || !ownPace || !followPace || !returnSelfPaced || !pacedNotice || !announcement) return;
  const patternButtons = createChoices();
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const requestedLanguage = new URL(window.location.href).searchParams.get('lang');
  let language = contract.languages.includes(requestedLanguage) ? requestedLanguage : 'en';
  let practice = contract.getPractice(), pattern = contract.getPattern();
  let running = false, animation = null, startedAt = 0, lastTick = 0, lastPhase = '', lastSecond = -1, instruction = 0;
  let sequence = [], guidanceMode = 'manual';
  const local = value => value[language];
  const number = value => language === 'pa' ? String(value).replace(/[0-9]/g, digit => '੦੧੨੩੪੫੬੭੮੯'[Number(digit)]) : String(value);
  const ui = (key, values = {}) => {
    const message = values.seconds === 1 && ['phaseSeconds', 'phaseAccessible'].includes(key) ? key + 'One' : key;
    return local(contract.ui[message]).replace(/\{([a-z]+)\}/g, (match, name) => Object.hasOwn(values, name) ? (typeof values[name] === 'number' ? number(values[name]) : String(values[name])) : match);
  };
  const hasOptionalPace = () => practice.mode === 'manual' && practice.paces.length > 0;
  const isManual = () => practice.mode === 'manual' && (!hasOptionalPace() || guidanceMode === 'manual');
  const isPacedSigh = () => hasOptionalPace() && !isManual();

  function createChoices() {
    const options = [], buttons = [];
    for (const id of contract.practiceIds) {
      const record = contract.getPractice(id), hasHolds = record.phases.some(part => part.kind.startsWith('hold'));
      const option = document.createElement('option'); option.value = id; option.textContent = record.name.en; options.push(option);
      const button = document.createElement('button'), symbol = document.createElement('span'), copy = document.createElement('span');
      button.type = 'button'; button.className = 'practice-choice'; button.dataset.pattern = id; button.setAttribute('aria-pressed', String(id === contract.spec.id));
      symbol.className = 'choice-symbol' + (hasHolds ? ' box-symbol' : ''); symbol.setAttribute('aria-hidden', 'true');
      symbol.textContent = record.mode === 'manual' ? '↝' : hasHolds ? '□' : '◯';
      const name = document.createElement('strong'), summary = document.createElement('small'), note = document.createElement('span');
      note.className = 'choice-note'; copy.append(name, summary, note); button.append(symbol, copy); buttons.push(button);
    }
    document.querySelector('.practice-choices').replaceChildren(...buttons);
    patternSelect.replaceChildren(...options); patternSelect.value = contract.spec.id;
    return buttons;
  }

  function cancelFrame() {
    if (animation !== null) window.cancelAnimationFrame(animation);
    animation = null;
  }

  function setMotion() {
    motion.disabled = preference.matches || isManual();
    $('motion-note').hidden = !preference.matches;
    stage.dataset.motion = motion.checked && !preference.matches && !isManual() ? 'on' : 'off';
  }

  function finish(messageKey = 'stoppedStatus', paused = false) {
    running = false; cancelFrame();
    lastPhase = ''; lastSecond = -1; instruction = 0;
    stage.dataset.state = paused ? 'paused' : 'ready';
    delete stage.dataset.phase;
    orb.style.transform = 'scale(.66)';
    dot.setAttribute('cx', '7'); dot.setAttribute('cy', '7');
    phase.textContent = ui(paused ? 'pausedPhase' : 'readyPhase');
    detail.textContent = ui(paused ? 'pausedDetail' : 'readyDetail');
    count.textContent = '';
    announcement.textContent = '';
    sequence.forEach(item => item.removeAttribute('aria-current'));
    start.hidden = false; start.textContent = ui(paused ? 'restart' : 'begin');
    pause.hidden = true; stop.hidden = !paused; next.hidden = true;
    state.textContent = ui(messageKey);
  }

  function focusView(enabled) {
    root.dataset.focusGuide = enabled ? 'on' : 'off';
    $('focus-guide').setAttribute('aria-pressed', String(enabled));
    $('focus-guide').textContent = ui(enabled ? 'leaveFocus' : 'focus');
  }

  function phaseSummary(record, descriptor) {
    if (!descriptor) return ui('manualPace');
    return descriptor.phases.map(part => ui('phaseSeconds', {seconds: part.durationMs / 1000, label: local(part.shortLabels).toLocaleLowerCase(language)})).join(' · ')
      + ' · ' + ui(descriptor.hasHolds ? 'includesHolds' : 'noHolds');
  }

  function translateChoices() {
    pause.textContent = ui('pause'); stop.textContent = ui('stop'); $('skip-holds').textContent = ui('skipHolds');
    focusView(root.dataset.focusGuide === 'on');
    paceSelect.querySelector('[value="standard"]').textContent = ui('standardPace');
    paceSelect.querySelector('[value="shorter"]').textContent = ui('shorterPace');
    returnSelfPaced.textContent = ui('returnSelfPaced');
    document.querySelector('.practice-choices').setAttribute('aria-label', ui('patternsLabel'));
    for (const button of patternButtons) {
      const record = contract.getPractice(button.dataset.pattern);
      const descriptor = record.mode === 'paced' ? contract.getPattern(record.id) : null;
      button.querySelector('strong').textContent = local(record.name);
      button.querySelector('small').textContent = phaseSummary(record, descriptor);
      button.querySelector('.choice-note').textContent = local(record.choiceNote);
    }
    for (const option of patternSelect.options) {
      const record = contract.getPractice(option.value);
      const hasHolds = record.phases.some(part => part.kind.startsWith('hold'));
      option.textContent = local(record.name) + ' · ' + (record.mode === 'manual' ? ui('manualPace') : ui(hasHolds ? 'includesHolds' : 'noHolds'));
    }
    for (const link of document.querySelectorAll('a[href]')) {
      const url = new URL(link.getAttribute('href'), window.location.href);
      if (url.origin !== window.location.origin || !url.pathname.endsWith('/meditation.html')) continue;
      if (language === 'pa') url.searchParams.set('lang', 'pa'); else url.searchParams.delete('lang');
      link.setAttribute('href', 'meditation.html' + url.search + url.hash);
    }
  }

  function updatePattern(messageKey = 'selectedStatus', resetMode = false) {
    finish(messageKey);
    try {
      if (!contract.languages.includes(languageSelect.value)) throw new RangeError('Unsupported language.');
      practice = contract.getPractice(patternSelect.value);
      if (resetMode) { guidanceMode = 'manual'; if (hasOptionalPace()) paceSelect.value = 'standard'; }
      pattern = isManual() ? null : contract.getPattern(practice.id, paceSelect.value);
    } catch {
      start.disabled = true; next.hidden = true;
      state.textContent = ui('unavailable');
      return;
    }
    start.disabled = false; paceSelect.disabled = isManual();
    const mode = isManual() ? 'manual' : 'paced';
    stage.dataset.pattern = practice.id; stage.dataset.mode = mode; card.dataset.mode = mode;
    guidance.hidden = !hasOptionalPace(); ownPace.checked = guidanceMode === 'manual'; followPace.checked = guidanceMode === 'paced';
    returnSelfPaced.hidden = !isPacedSigh(); pacedNotice.hidden = !isPacedSigh();
    pacedNotice.textContent = ui('sighPacedNotice');
    $('sigh-timing-note').hidden = !isPacedSigh();
    $('sigh-timing-note').textContent = ui(paceSelect.value === 'shorter' ? 'sighShorterNote' : 'sighTimingNote');
    paceSelect.querySelector('[value="standard"]').textContent = ui(isPacedSigh() ? 'sighStandardPace' : 'standardPace');
    paceSelect.querySelector('[value="shorter"]').textContent = ui(isPacedSigh() ? 'sighShorterPace' : 'shorterPace');
    // The one-second second sip is shown visually. The spoken inhale cue includes it,
    // avoiding a separate short cue and an accumulating live-region speech queue.
    phase.setAttribute('aria-live', isPacedSigh() ? 'off' : 'polite');
    $('pattern-title').textContent = local(practice.name);
    $('pattern-description').textContent = local(practice.description);
    $('pattern-evidence').textContent = isPacedSigh() ? ui('sighPacedEvidence') : local(practice.evidence);
    const hasHolds = Boolean(pattern?.hasHolds);
    $('hold-notice').hidden = !hasHolds; $('manual-notice').hidden = !isManual();
    $('manual-notice').textContent = ui('manualNotice');
    start.setAttribute('aria-describedby', 'comfort caution' + (hasHolds ? ' hold-notice' : isManual() ? ' manual-notice' : isPacedSigh() ? ' sigh-paced-notice sigh-timing-note phase-sequence' : ''));
    $('skip-holds').hidden = !hasHolds;
    patternButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.pattern === practice.id)));
    $('pace-label').textContent = phaseSummary(practice, pattern);
    $('pace-adaptation').textContent = isPacedSigh() ? ui(paceSelect.value === 'shorter' ? 'sighShorterNote' : 'sighTimingNote') : pattern?.adapted ? ui('shorterNote') : local(practice.adaptation);
    $('phase-sequence').setAttribute('aria-label', ui(isManual() ? 'manualSequence' : 'patternSeconds'));
    const sourceLink = $('practice-source-link');
    if (sourceLink) { sourceLink.href = 'practice-sources.html#' + (isPacedSigh() ? practice.paces[0].sourceId : practice.sourceIds[0]); sourceLink.textContent = ui('sourceLink'); }
    $('phase-sequence').replaceChildren(...practice.phases.map((part, index) => {
      const item = document.createElement('li');
      if (isManual()) {
        const title = document.createElement('strong'), description = document.createElement('span');
        title.textContent = local(part.label); description.textContent = local(part.detail); description.className = 'manual-step-detail';
        item.append(title, description);
      } else {
        const duration = document.createElement('span'), seconds = pattern.phases[index].durationMs / 1000;
        item.append(document.createTextNode(local(part.shortLabel) + ' '));
        duration.textContent = ui('shortSeconds', {seconds}); item.append(duration);
        item.setAttribute('aria-label', ui('phaseAccessible', {label: local(part.label), seconds}));
      }
      return item;
    }));
    sequence = [...$('phase-sequence').children];
    setMotion();
  }

  function markInstruction() {
    const value = contract.manualFrame(instruction, practice);
    stage.dataset.phase = value.phase;
    phase.textContent = ui('manualReady'); detail.textContent = local(value.labels);
    count.textContent = '';
    sequence.forEach((item, index) => index === value.phaseIndex ? item.setAttribute('aria-current', 'step') : item.removeAttribute('aria-current'));
    next.textContent = ui(instruction === practice.phases.length - 1 ? 'firstInstruction' : 'nextInstruction');
    // This is instructional emphasis, not a physiological timing cue. The complete sequence stays visible.
    state.textContent = ui('manualRunningStatus');
  }

  function render(now) {
    if (!running) return;
    // A suspended or stalled screen must never jump into a missed hold or instruction.
    const maximumGap = pattern ? Math.min(1500, ...pattern.phases.map(part => part.durationMs)) : 1500;
    if (now - lastTick > maximumGap) { finish('interruption'); return; }
    lastTick = now;
    if (!isManual()) {
      const value = contract.frame(now - startedAt, pattern);
      stage.dataset.phase = value.phase;
      if (stage.dataset.motion === 'on') {
        orb.style.transform = 'scale(' + value.scale.toFixed(5) + ')';
        if (pattern.hasHolds) { dot.setAttribute('cx', String(7 + 86 * value.boxX)); dot.setAttribute('cy', String(7 + 86 * value.boxY)); }
      }
      if (lastSecond !== value.remainingSeconds) { count.textContent = number(value.remainingSeconds); lastSecond = value.remainingSeconds; }
      if (lastPhase !== value.phase) {
        phase.textContent = local(value.labels);
        detail.textContent = isPacedSigh() ? ui(value.phase === 'in' ? 'sighInDetail' : value.phase === 'top-up' ? 'sighSipDetail' : 'sighOutDetail') : local(value.details);
        sequence.forEach((item, index) => index === value.phaseIndex ? item.setAttribute('aria-current', 'step') : item.removeAttribute('aria-current'));
        lastPhase = value.phase;
        if (isPacedSigh() && value.phase !== 'top-up') announcement.textContent = ui(value.phase === 'in' ? 'sighInCue' : 'sighOutCue');
      }
    }
    animation = window.requestAnimationFrame(render);
  }

  languageSelect.value = language; root.lang = language; root.dataset.language = language;
  motion.checked = !preference.matches;
  motion.addEventListener('change', setMotion);
  preference.addEventListener('change', () => { if (preference.matches) motion.checked = false; setMotion(); });
  patternSelect.disabled = false; paceSelect.disabled = false; languageSelect.disabled = false; $('focus-guide').disabled = false;
  patternButtons.forEach(button => {
    button.disabled = false;
    button.addEventListener('click', () => { patternSelect.value = button.dataset.pattern; updatePattern('patternChanged', true); });
  });
  patternSelect.addEventListener('change', () => updatePattern('patternChanged', true));
  paceSelect.addEventListener('change', () => updatePattern('paceChanged'));
  for (const input of [ownPace, followPace]) input.addEventListener('change', () => {
    if (!hasOptionalPace()) return;
    guidanceMode = followPace.checked ? 'paced' : 'manual'; updatePattern('modeChanged');
  });
  returnSelfPaced.addEventListener('click', () => {
    guidanceMode = 'manual'; updatePattern('selfPacedSelected'); start.focus({preventScroll: true});
  });
  languageSelect.addEventListener('change', () => {
    if (!contract.languages.includes(languageSelect.value)) { finish('unavailable'); start.disabled = true; return; }
    language = languageSelect.value; root.lang = language; root.dataset.language = language;
    translateChoices(); updatePattern('languageChanged');
  });
  $('focus-guide').addEventListener('click', () => { focusView(root.dataset.focusGuide !== 'on'); card.scrollIntoView({block: 'start', behavior: 'instant'}); });
  $('skip-holds').addEventListener('click', () => {
    patternSelect.value = 'even'; paceSelect.value = 'shorter'; updatePattern('noHoldsSelected'); start.focus({preventScroll: true});
  });
  start.addEventListener('click', () => {
    if (running || document.hidden || start.disabled) return;
    running = true; startedAt = performance.now(); lastTick = startedAt; lastPhase = ''; lastSecond = -1; instruction = 0;
    stage.dataset.state = 'running'; start.hidden = true; pause.hidden = false; stop.hidden = false; next.hidden = !isManual();
    $('guide-settings').open = false;
    state.textContent = ui(isManual() ? 'manualRunningStatus' : 'runningStatus');
    if (isManual()) markInstruction();
    // On a phone, keep the cue and its adjacent exit controls together in view.
    (window.matchMedia('(max-width: 850px)').matches ? stage : card).scrollIntoView({block: 'start', behavior: 'instant'});
    stop.focus({preventScroll: true}); render(startedAt);
  });
  next.addEventListener('click', () => {
    if (!running || !isManual()) return;
    instruction = (instruction + 1) % practice.phases.length; markInstruction();
  });
  pause.addEventListener('click', () => { finish(isManual() ? 'manualPausedStatus' : 'pausedStatus', true); start.focus({preventScroll: true}); });
  stop.addEventListener('click', () => { finish(); start.focus({preventScroll: true}); });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (running || stage.dataset.state === 'paused') { finish(); start.focus({preventScroll: true}); }
    if (root.dataset.focusGuide === 'on') focusView(false);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (running || stage.dataset.state === 'paused')) finish('hidden');
  });
  window.addEventListener('pagehide', () => finish('left'));
  window.addEventListener('pageshow', event => { if (event.persisted) finish('returned'); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      if (!running || entries.every(entry => entry.isIntersecting)) return;
      const bounds = stage.getBoundingClientRect();
      if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) finish('offscreen');
    }).observe(stage);
  }
  translateChoices(); updatePattern('readyStatus');
})();
