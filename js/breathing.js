/* Quiet on-screen guidance. Authored practice data is validated before compilation.
   Optional tones, vibration, screen wake and the before/after check are off the record:
   nothing is stored, sent or kept after this page closes. */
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
  const lengthRow = $('session-row'), lengthSelect = $('session-length'), remaining = $('session-remaining');
  const awake = $('keep-awake'), tones = $('soft-tones'), vibration = $('gentle-vibration'), vibrationChoice = $('vibration-choice');
  const feelingCheck = $('feeling-check'), feelingPanel = $('feeling-panel'), feelingTitle = $('feeling-title'), feelingScale = $('feeling-scale');
  const feelingSkip = $('feeling-skip'), feelingScaleLabel = $('feeling-scale-label'), feelingResult = $('feeling-result');
  const deviceNote = $('device-note'), caution = $('pattern-caution'), origin = $('pattern-origin'), paceLabel = $('pace-select-label');
  if (!next || !languageSelect || !$('manual-notice') || !guidance || !ownPace || !followPace || !returnSelfPaced || !pacedNotice || !announcement
    || !lengthRow || !lengthSelect || !remaining || !awake || !tones || !vibration || !vibrationChoice || !feelingCheck || !feelingPanel
    || !feelingTitle || !feelingScale || !feelingSkip || !feelingScaleLabel || !feelingResult || !deviceNote || !caution || !origin || !paceLabel) return;
  const patternButtons = createChoices();
  const feelingButtons = createFeelingScale();
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const requestedLanguage = new URL(window.location.href).searchParams.get('lang');
  // A gentle ending: finish the current round, then a short period of ordinary breathing.
  const CLOSING_MS = 20000, LENGTHS = ['0', '1', '2', '3', '5', '10'];
  const TONE_HZ = {in: 392, 'top-up': 440, out: 330, 'hold-in': 294, 'hold-out': 294, end: 262};
  let language = contract.languages.includes(requestedLanguage) ? requestedLanguage : 'en';
  let practice = contract.getPractice(), pattern = contract.getPattern();
  let running = false, closing = false, closingAt = 0, animation = null, startedAt = 0, lastTick = 0;
  let lastPhaseIndex = -1, lastSecond = -1, lastRemaining = '', instruction = 0, endAtMs = 0, lengthMs = 0;
  let sequence = [], guidanceMode = 'manual', lengthTouched = false;
  let wake = null, wakeSession = 0, audio = null;
  // Shown, then forgotten: memory only, cleared on a new beginning and when the page is left.
  let ratings = {before: null, after: null}, feelingStage = null;
  const local = value => value[language];
  const number = value => language === 'pa' ? String(value).replace(/[0-9]/g, digit => '੦੧੨੩੪੫੬੭੮੯'[Number(digit)]) : String(value);
  const ui = (key, values = {}) => {
    const message = values.seconds === 1 && ['phaseSeconds', 'phaseAccessible'].includes(key) ? key + 'One' : key;
    return local(contract.ui[message]).replace(/\{([a-z]+)\}/g, (match, name) => Object.hasOwn(values, name) ? (typeof values[name] === 'number' ? number(values[name]) : String(values[name])) : match);
  };
  const seconds = durationMs => Math.round(durationMs / 100) / 10;
  const isLesson = () => practice.mode === 'lesson';
  const hasOptionalPace = () => practice.mode === 'manual' && practice.paces.length > 0;
  // Untimed reading: the self-paced sigh instructions and every lesson.
  const isManual = () => isLesson() || (practice.mode === 'manual' && (!hasOptionalPace() || guidanceMode === 'manual'));
  const isPacedSigh = () => hasOptionalPace() && !isManual();
  const isBreathRate = () => practice.paceChoice === 'breaths-per-minute';

  function alternating(record) { return record.phases.map(part => part.kind).join(',') === 'in,out,in,out'; }

  function createChoices() {
    const children = [], groups = [], buttons = [];
    for (const group of ['core', 'more']) {
      const members = contract.practiceIds.map(id => contract.getPractice(id)).filter(record => record.group === group);
      if (!members.length) continue;
      const optgroup = document.createElement('optgroup'); optgroup.dataset.group = group; groups.push(optgroup);
      if (group === 'more') {
        const label = document.createElement('p'); label.className = 'choice-group-label'; label.id = 'more-practices-label'; children.push(label);
      }
      for (const record of members) {
        const hasHolds = record.phases.some(part => part.kind.startsWith('hold'));
        const option = document.createElement('option'); option.value = record.id; option.textContent = record.name.en; optgroup.append(option);
        const button = document.createElement('button'), symbol = document.createElement('span'), copy = document.createElement('span');
        button.type = 'button'; button.className = 'practice-choice'; button.dataset.pattern = record.id; button.dataset.group = group;
        button.setAttribute('aria-pressed', String(record.id === contract.spec.id));
        symbol.className = 'choice-symbol' + (hasHolds ? ' box-symbol' : ''); symbol.setAttribute('aria-hidden', 'true');
        symbol.textContent = record.mode === 'lesson' ? '☰' : record.mode === 'manual' ? '↝' : hasHolds ? '□'
          : alternating(record) ? '⇄' : record.paceChoice === 'breaths-per-minute' ? '◎' : '◯';
        const name = document.createElement('strong'), summary = document.createElement('small'), note = document.createElement('span');
        note.className = 'choice-note'; copy.append(name, summary, note); button.append(symbol, copy); buttons.push(button); children.push(button);
      }
    }
    document.querySelector('.practice-choices').replaceChildren(...children);
    patternSelect.replaceChildren(...groups); patternSelect.value = contract.spec.id;
    return buttons;
  }

  function createFeelingScale() {
    const buttons = [];
    for (let value = 0; value <= 10; value++) {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'feeling-value'; button.dataset.value = String(value);
      button.addEventListener('click', () => chooseFeeling(value));
      buttons.push(button);
    }
    feelingScale.replaceChildren(...buttons);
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

  function note(message) {
    deviceNote.textContent = deviceNote.textContent ? deviceNote.textContent + ' ' + message : message;
    deviceNote.hidden = false;
  }

  // The screen wake request needs a secure page and a user gesture; it is released whenever the guide ends.
  function holdScreen() {
    if (!awake.checked || !running || document.hidden || wake) return;
    if (!navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') { note(ui('wakeUnsupported')); return; }
    const session = ++wakeSession;
    navigator.wakeLock.request('screen').then(lock => {
      if (!running || !awake.checked || document.hidden || session !== wakeSession) { lock.release().catch(() => {}); return; }
      wake = lock;
    }, () => { if (running && session === wakeSession) note(ui('wakeFailed')); });
  }

  function releaseScreen() {
    wakeSession++;
    const lock = wake; wake = null;
    if (lock) lock.release().catch(() => {});
  }

  // Generated sine tones only: no recordings, voices or downloads. Created inside a user gesture.
  function openAudio() {
    if (!tones.checked || isManual() || audio) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (typeof Context !== 'function') { note(ui('tonesUnsupported')); return; }
    try {
      audio = new Context();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch { audio = null; note(ui('tonesUnsupported')); }
  }

  function closeAudio() {
    const context = audio; audio = null;
    if (context && context.state !== 'closed') context.close().catch(() => {});
  }

  function tone(kind) {
    if (!tones.checked || !audio || audio.state === 'closed' || !Object.hasOwn(TONE_HZ, kind)) return;
    try {
      const now = audio.currentTime, oscillator = audio.createOscillator(), gain = audio.createGain();
      const peak = kind.startsWith('hold') ? .03 : .06, length = kind === 'end' ? 1.6 : .9;
      oscillator.type = 'sine'; oscillator.frequency.value = TONE_HZ[kind];
      gain.gain.setValueAtTime(.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + .08);
      gain.gain.exponentialRampToValueAtTime(.0001, now + length);
      oscillator.connect(gain); gain.connect(audio.destination);
      oscillator.start(now); oscillator.stop(now + length + .05);
    } catch { /* A tone is optional; the visual guide continues. */ }
  }

  function cue(kind) {
    if (vibration.checked && !vibrationChoice.hidden && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(kind === 'out' ? [30, 60, 30] : kind.startsWith('hold') ? 15 : 30); } catch { /* optional */ }
    }
    tone(kind);
  }

  function hideFeeling() {
    feelingStage = null; feelingPanel.hidden = true;
  }

  function askFeeling(which) {
    feelingStage = which;
    if (which === 'before') { ratings = {before: null, after: null}; feelingResult.hidden = true; feelingResult.textContent = ''; start.hidden = true; }
    feelingTitle.textContent = ui(which === 'before' ? 'feelingBeforeTitle' : 'feelingAfterTitle');
    feelingPanel.hidden = false;
    feelingTitle.focus({preventScroll: false});
  }

  function showFeelingResult() {
    const parts = [];
    if (ratings.before !== null) parts.push(ui('feelingBefore', {value: ratings.before}));
    if (ratings.after !== null) parts.push(ui('feelingAfter', {value: ratings.after}));
    // The two numbers are shown side by side without interpretation, scoring or a trend.
    feelingResult.textContent = parts.length ? parts.join(' · ') + '. ' + ui('feelingNotSaved') : '';
    feelingResult.hidden = !parts.length;
  }

  function chooseFeeling(value) {
    const which = feelingStage;
    if (!which) return;
    hideFeeling();
    if (which === 'before') { ratings.before = value; start.hidden = false; begin(); return; }
    ratings.after = value; showFeelingResult();
    (feelingResult.hidden ? start : feelingResult).focus({preventScroll: false});
  }

  function forgetFeelings() {
    if (feelingStage === 'before') start.hidden = false;
    ratings = {before: null, after: null}; hideFeeling();
    feelingResult.hidden = true; feelingResult.textContent = '';
  }

  function finish(messageKey = 'stoppedStatus', paused = false) {
    running = false; closing = false; cancelFrame(); releaseScreen(); closeAudio();
    lastPhaseIndex = -1; lastSecond = -1; lastRemaining = ''; instruction = 0;
    stage.dataset.state = paused ? 'paused' : 'ready';
    delete stage.dataset.phase;
    orb.style.transform = 'scale(.66)';
    dot.setAttribute('cx', '7'); dot.setAttribute('cy', '7');
    phase.textContent = ui(paused ? 'pausedPhase' : 'readyPhase');
    detail.textContent = ui(paused ? 'pausedDetail' : 'readyDetail');
    count.textContent = '';
    announcement.textContent = '';
    remaining.textContent = ''; remaining.hidden = true;
    deviceNote.textContent = ''; deviceNote.hidden = true;
    sequence.forEach(item => item.removeAttribute('aria-current'));
    hideFeeling();
    start.hidden = false; start.textContent = ui(isLesson() ? (paused ? 'restartLesson' : 'beginLesson') : (paused ? 'restart' : 'begin'));
    pause.hidden = true; stop.hidden = !paused; next.hidden = true;
    lengthRow.hidden = isManual(); lengthSelect.disabled = false;
    state.textContent = ui(messageKey);
  }

  function complete() {
    finish('completeStatus');
    if (feelingCheck.checked) askFeeling('after');
  }

  function focusView(enabled) {
    root.dataset.focusGuide = enabled ? 'on' : 'off';
    $('focus-guide').setAttribute('aria-pressed', String(enabled));
    $('focus-guide').textContent = ui(enabled ? 'leaveFocus' : 'focus');
  }

  function phaseSummary(record, descriptor, forChoice = false) {
    if (record.mode === 'lesson') return ui('lessonPace');
    if (!descriptor) return ui('manualPace');
    if (descriptor.paceChoice === 'breaths-per-minute') {
      if (forChoice) return ui('bpmChoiceSummary');
      return [ui('bpmPace', {bpm: descriptor.breathsPerMinute}),
        ...descriptor.phases.map(part => ui('phaseSeconds', {seconds: seconds(part.durationMs), label: local(part.shortLabels).toLocaleLowerCase(language)})),
        ui('noHolds')].join(' · ');
    }
    if (alternating(record)) return ui('alternateSummary', {seconds: seconds(descriptor.phases[0].durationMs)});
    return descriptor.phases.map(part => ui('phaseSeconds', {seconds: seconds(part.durationMs), label: local(part.shortLabels).toLocaleLowerCase(language)})).join(' · ')
      + ' · ' + ui(descriptor.hasHolds ? 'includesHolds' : 'noHolds');
  }

  function buildPaceOptions() {
    const values = practice.paces.length ? contract.pacesFor(practice.id) : ['standard', 'shorter'];
    paceSelect.replaceChildren(...values.map(value => { const option = document.createElement('option'); option.value = value; return option; }));
  }

  function translatePaceOptions() {
    for (const option of paceSelect.options) {
      if (isBreathRate()) option.textContent = ui('bpmPace', {bpm: contract.getPattern(practice.id, option.value).breathsPerMinute});
      else if (option.value === 'standard') option.textContent = ui(isPacedSigh() ? 'sighStandardPace' : 'standardPace');
      else option.textContent = ui(isPacedSigh() ? 'sighShorterPace' : 'shorterPace');
    }
    paceLabel.textContent = ui(isBreathRate() ? 'bpmLabel' : 'phaseLengthLabel');
  }

  function translateLengths() {
    for (const option of lengthSelect.options) option.textContent = option.value === '0' ? ui('lengthOpen') : ui('lengthMinutes', {minutes: Number(option.value)});
  }

  function translateChoices() {
    pause.textContent = ui('pause'); stop.textContent = ui('stop'); $('skip-holds').textContent = ui('skipHolds');
    focusView(root.dataset.focusGuide === 'on');
    translatePaceOptions(); translateLengths();
    returnSelfPaced.textContent = ui('returnSelfPaced');
    document.querySelector('.practice-choices').setAttribute('aria-label', ui('patternsLabel'));
    const moreLabel = $('more-practices-label');
    if (moreLabel) moreLabel.textContent = ui('moreGroup');
    for (const group of patternSelect.querySelectorAll('optgroup')) group.label = ui(group.dataset.group === 'more' ? 'moreGroup' : 'coreGroup');
    for (const button of patternButtons) {
      const record = contract.getPractice(button.dataset.pattern);
      const descriptor = record.mode === 'paced' ? contract.getPattern(record.id) : null;
      button.querySelector('strong').textContent = local(record.name);
      button.querySelector('small').textContent = phaseSummary(record, descriptor, true);
      button.querySelector('.choice-note').textContent = local(record.choiceNote);
    }
    for (const option of patternSelect.options) {
      const record = contract.getPractice(option.value);
      const hasHolds = record.phases.some(part => part.kind.startsWith('hold'));
      option.textContent = local(record.name) + ' · ' + (record.mode === 'lesson' ? ui('lessonPace') : record.mode === 'manual' ? ui('manualPace') : ui(hasHolds ? 'includesHolds' : 'noHolds'));
    }
    feelingSkip.textContent = ui('feelingSkip');
    feelingScaleLabel.textContent = ui('feelingScaleLabel');
    if (feelingStage) feelingTitle.textContent = ui(feelingStage === 'before' ? 'feelingBeforeTitle' : 'feelingAfterTitle');
    for (const button of feelingButtons) {
      const value = Number(button.dataset.value);
      button.textContent = number(value); button.setAttribute('aria-label', ui('feelingValue', {value}));
    }
    if (!feelingResult.hidden) showFeelingResult();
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
      const chosen = contract.getPractice(patternSelect.value), requested = paceSelect.value, changed = chosen !== practice;
      practice = chosen;
      if (resetMode) guidanceMode = 'manual';
      if (changed || resetMode) {
        buildPaceOptions();
        paceSelect.value = resetMode && practice.paces.length ? contract.defaultPace(practice.id) : resetMode ? 'standard' : requested;
      }
      pattern = isManual() ? null : contract.getPattern(practice.id, paceSelect.value);
    } catch {
      start.disabled = true; next.hidden = true;
      state.textContent = ui('unavailable');
      return;
    }
    start.disabled = false; paceSelect.disabled = isManual();
    // Lessons share the untimed instruction layout; their sequence holds every step.
    const mode = isManual() ? 'manual' : 'paced';
    stage.dataset.pattern = practice.id; stage.dataset.mode = mode; card.dataset.mode = mode; card.dataset.lesson = isLesson() ? 'on' : 'off';
    start.textContent = ui(isLesson() ? 'beginLesson' : 'begin');
    guidance.hidden = !hasOptionalPace(); ownPace.checked = guidanceMode === 'manual'; followPace.checked = guidanceMode === 'paced';
    returnSelfPaced.hidden = !isPacedSigh(); pacedNotice.hidden = !isPacedSigh();
    pacedNotice.textContent = ui('sighPacedNotice');
    $('sigh-timing-note').hidden = !isPacedSigh();
    $('sigh-timing-note').textContent = ui(paceSelect.value === 'shorter' ? 'sighShorterNote' : 'sighTimingNote');
    translatePaceOptions();
    if (!lengthTouched) lengthSelect.value = isPacedSigh() ? '5' : '3';
    lengthRow.hidden = isManual();
    // The one-second second sip is shown visually. The spoken inhale cue includes it,
    // avoiding a separate short cue and an accumulating live-region speech queue.
    phase.setAttribute('aria-live', isPacedSigh() || isLesson() ? 'off' : 'polite');
    $('pattern-title').textContent = local(practice.name);
    $('pattern-description').textContent = local(practice.description);
    caution.textContent = local(practice.caution);
    origin.textContent = local(practice.origin);
    $('pattern-evidence').textContent = isPacedSigh() ? ui('sighPacedEvidence') : local(practice.evidence);
    const hasHolds = Boolean(pattern?.hasHolds);
    $('hold-notice').hidden = !hasHolds; $('manual-notice').hidden = !isManual();
    $('manual-notice').textContent = ui(isLesson() ? 'lessonNotice' : 'manualNotice');
    start.setAttribute('aria-describedby', 'comfort caution pattern-caution' + (hasHolds ? ' hold-notice' : isManual() ? ' manual-notice' : isPacedSigh() ? ' sigh-paced-notice sigh-timing-note phase-sequence' : ''));
    $('skip-holds').hidden = !hasHolds;
    patternButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.pattern === practice.id)));
    $('pace-label').textContent = phaseSummary(practice, pattern);
    const studied = practice.paces[0]?.evidenceRelationship === 'studied-pattern';
    $('pace-adaptation').textContent = isPacedSigh() ? ui(paceSelect.value === 'shorter' ? 'sighShorterNote' : 'sighTimingNote')
      : pattern?.pace === 'shorter' ? ui(studied ? 'shorterNote' : 'shorterComfortNote') : local(practice.adaptation);
    $('phase-sequence').setAttribute('aria-label', ui(isLesson() ? 'lessonSequence' : isManual() ? 'manualSequence' : 'patternSeconds'));
    const sourceLink = $('practice-source-link');
    if (sourceLink) { sourceLink.href = 'practice-sources.html#' + (isPacedSigh() ? practice.paces[0].sourceId : practice.sourceIds[0]); sourceLink.textContent = ui('sourceLink'); }
    $('phase-sequence').replaceChildren(...practice.phases.map((part, index) => {
      const item = document.createElement('li');
      if (isManual()) {
        const title = document.createElement('strong'), description = document.createElement('span');
        title.textContent = local(part.label); description.textContent = local(part.detail); description.className = 'manual-step-detail';
        item.append(title, description);
      } else {
        const duration = document.createElement('span'), value = seconds(pattern.phases[index].durationMs);
        item.append(document.createTextNode(local(part.shortLabel) + ' '));
        duration.textContent = ui('shortSeconds', {seconds: value}); item.append(duration);
        item.setAttribute('aria-label', ui('phaseAccessible', {label: local(part.label), seconds: value}));
      }
      return item;
    }));
    sequence = [...$('phase-sequence').children];
    setMotion();
  }

  function markInstruction() {
    const value = contract.manualFrame(instruction, practice);
    stage.dataset.phase = value.phase;
    if (isLesson()) {
      phase.textContent = ui('stepOf', {step: value.phaseIndex + 1, total: value.stepCount});
      detail.textContent = local(value.labels);
      announcement.textContent = [phase.textContent, local(value.labels), local(value.details)].join('. ');
    }
    else { phase.textContent = ui('manualReady'); detail.textContent = local(value.labels); }
    count.textContent = '';
    sequence.forEach((item, index) => index === value.phaseIndex ? item.setAttribute('aria-current', 'step') : item.removeAttribute('aria-current'));
    const last = instruction === practice.phases.length - 1;
    next.textContent = ui(isLesson() ? (last ? 'firstStep' : 'nextStep') : (last ? 'firstInstruction' : 'nextInstruction'));
    // This is instructional emphasis, not a physiological timing cue. The complete sequence stays visible.
    state.textContent = ui(isLesson() ? 'lessonRunningStatus' : 'manualRunningStatus');
  }

  function showRemaining(elapsed) {
    if (!endAtMs) return;
    // Count down the chosen length; the final partial round is described, not timed.
    const left = lengthMs - elapsed;
    const text = left <= 0 ? ui('finishingBreath') : left > 60000 ? ui('remainingMinutes', {minutes: Math.ceil(left / 60000)}) : ui('remainingUnderMinute');
    if (text !== lastRemaining) { remaining.textContent = text; lastRemaining = text; }
  }

  function enterClosing(now) {
    closing = true; closingAt = now;
    stage.dataset.state = 'closing'; delete stage.dataset.phase;
    orb.style.transform = 'scale(.75)';
    dot.setAttribute('cx', '7'); dot.setAttribute('cy', '7');
    count.textContent = ''; announcement.textContent = '';
    phase.setAttribute('aria-live', 'polite');
    phase.textContent = ui('closingPhase'); detail.textContent = ui('closingDetail');
    sequence.forEach(item => item.removeAttribute('aria-current'));
    remaining.hidden = true; pause.hidden = true;
    state.textContent = ui('closingStatus');
    tone('end');
  }

  function render(now) {
    if (!running) return;
    // A suspended or stalled screen must never jump into a missed hold or instruction.
    const maximumGap = pattern ? Math.min(1500, ...pattern.phases.map(part => part.durationMs)) : 1500;
    // Ordinary breathing has no phase cue to miss. A delayed frame must still
    // allow the full closing duration; visibility and pagehide retain their exits.
    if (!closing && now - lastTick > maximumGap) { finish('interruption'); return; }
    lastTick = now;
    if (closing) {
      if (now - closingAt >= CLOSING_MS) { complete(); return; }
    } else if (!isManual()) {
      const elapsed = now - startedAt;
      if (endAtMs && elapsed >= endAtMs) enterClosing(now);
      else {
        const value = contract.frame(elapsed, pattern);
        stage.dataset.phase = value.phase;
        if (stage.dataset.motion === 'on') {
          orb.style.transform = 'scale(' + value.scale.toFixed(5) + ')';
          if (pattern.hasHolds) { dot.setAttribute('cx', String(7 + 86 * value.boxX)); dot.setAttribute('cy', String(7 + 86 * value.boxY)); }
        }
        if (lastSecond !== value.remainingSeconds) { count.textContent = number(value.remainingSeconds); lastSecond = value.remainingSeconds; }
        // Compare positions, not kinds: alternate-nostril rounds repeat the same kinds on different sides.
        if (lastPhaseIndex !== value.phaseIndex) {
          phase.textContent = local(value.labels);
          detail.textContent = isPacedSigh() ? ui(value.phase === 'in' ? 'sighInDetail' : value.phase === 'top-up' ? 'sighSipDetail' : 'sighOutDetail') : local(value.details);
          sequence.forEach((item, index) => index === value.phaseIndex ? item.setAttribute('aria-current', 'step') : item.removeAttribute('aria-current'));
          lastPhaseIndex = value.phaseIndex;
          if (isPacedSigh() && value.phase !== 'top-up') announcement.textContent = ui(value.phase === 'in' ? 'sighInCue' : 'sighOutCue');
          cue(value.phase);
        }
        showRemaining(elapsed);
      }
    }
    animation = window.requestAnimationFrame(render);
  }

  function begin() {
    if (running || document.hidden || start.disabled) return;
    hideFeeling();
    running = true; closing = false; startedAt = performance.now(); lastTick = startedAt;
    lastPhaseIndex = -1; lastSecond = -1; lastRemaining = ''; instruction = 0;
    const minutes = Number(lengthSelect.value);
    lengthMs = !isManual() && LENGTHS.includes(lengthSelect.value) ? minutes * 60000 : 0;
    // Always end on a complete round, never partway through a hold or an exhale.
    endAtMs = lengthMs ? Math.ceil(lengthMs / pattern.cycleMs) * pattern.cycleMs : 0;
    stage.dataset.state = 'running'; start.hidden = true; pause.hidden = false; stop.hidden = false; next.hidden = !isManual();
    lengthRow.hidden = true; lengthSelect.disabled = true; remaining.hidden = !endAtMs;
    deviceNote.textContent = ''; deviceNote.hidden = true;
    $('guide-settings').open = false;
    state.textContent = ui(isLesson() ? 'lessonRunningStatus' : isManual() ? 'manualRunningStatus' : 'runningStatus');
    if (isManual()) markInstruction();
    openAudio(); holdScreen();
    // On a phone, keep the cue and its adjacent exit controls together in view.
    (window.matchMedia('(max-width: 850px)').matches ? stage : card).scrollIntoView({block: 'start', behavior: 'instant'});
    stop.focus({preventScroll: true}); render(startedAt);
  }

  languageSelect.value = language; root.lang = language; root.dataset.language = language;
  motion.checked = !preference.matches;
  vibrationChoice.hidden = typeof navigator.vibrate !== 'function';
  motion.addEventListener('change', setMotion);
  preference.addEventListener('change', () => { if (preference.matches) motion.checked = false; setMotion(); });
  patternSelect.disabled = false; paceSelect.disabled = false; languageSelect.disabled = false; $('focus-guide').disabled = false;
  for (const input of [lengthSelect, awake, tones, vibration, feelingCheck]) input.disabled = false;
  patternButtons.forEach(button => {
    button.disabled = false;
    button.addEventListener('click', () => { patternSelect.value = button.dataset.pattern; updatePattern('patternChanged', true); });
  });
  patternSelect.addEventListener('change', () => updatePattern('patternChanged', true));
  paceSelect.addEventListener('change', () => updatePattern('paceChanged'));
  lengthSelect.addEventListener('change', () => { lengthTouched = true; });
  feelingCheck.addEventListener('change', () => {
    if (!feelingCheck.checked) {
      const pending = feelingStage === 'before';
      forgetFeelings();
      if (pending) start.focus({preventScroll: false});
    }
  });
  awake.addEventListener('change', () => {
    if (!awake.checked) releaseScreen();
    else if (running) holdScreen();
  });
  tones.addEventListener('change', () => {
    if (!tones.checked) closeAudio();
    else if (running) openAudio();
  });
  vibration.addEventListener('change', () => {
    if (!vibration.checked && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(0); } catch { /* optional */ }
    }
  });
  feelingSkip.addEventListener('click', () => chooseFeeling(null));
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
    // A fresh beginning (not a restart after pause) offers the optional check first.
    if (feelingCheck.checked && stage.dataset.state !== 'paused') { askFeeling('before'); return; }
    if (stage.dataset.state !== 'paused') { ratings = {before: null, after: null}; feelingResult.hidden = true; feelingResult.textContent = ''; }
    begin();
  });
  next.addEventListener('click', () => {
    if (!running || !isManual()) return;
    instruction = (instruction + 1) % practice.phases.length; markInstruction();
  });
  pause.addEventListener('click', () => { finish(isLesson() ? 'lessonPausedStatus' : isManual() ? 'manualPausedStatus' : 'pausedStatus', true); start.focus({preventScroll: true}); });
  stop.addEventListener('click', () => {
    const active = running || stage.dataset.state === 'paused';
    finish(); start.focus({preventScroll: true});
    if (active && feelingCheck.checked) askFeeling('after');
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (running || stage.dataset.state === 'paused' || feelingStage) { finish(); start.focus({preventScroll: true}); }
    if (root.dataset.focusGuide === 'on') focusView(false);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (running || stage.dataset.state === 'paused')) finish('hidden');
  });
  window.addEventListener('pagehide', () => { finish('left'); forgetFeelings(); });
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
