/* Optional, manually advanced attention prompts. No timer, storage or sacred inputs. */
(() => {
  'use strict';
  if (document.documentElement.dataset.contentLayer !== 'meditation-room') return;
  const byId = id => document.getElementById(id);
  const room = byId('natural-attention');
  const setup = byId('attention-setup');
  const panel = byId('attention-panel');
  const start = byId('attention-start');
  const heading = byId('attention-heading');
  const instruction = byId('attention-instruction');
  const support = byId('attention-support');
  const anchorLabel = byId('attention-anchor-label');
  const back = byId('attention-back');
  const next = byId('attention-next');
  const end = byId('attention-end');
  const status = byId('attention-state');
  if (![room, setup, panel, start, heading, instruction, support, anchorLabel, back, next, end, status].every(Boolean)) return;

  // Original app guidance. This short introduction is not a translation of MN 118.
  const guides = Object.freeze({
    breath: Object.freeze([
      Object.freeze({title: 'Arrive as you are.', text: 'Find a position that feels supported. Your eyes can stay open.', support: 'There is no special posture to achieve. Stay with this prompt for as long as you wish.'}),
      Object.freeze({title: 'Let the breath be.', text: 'Let your breathing find its own pace. Notice where a breath is easiest to feel.', support: 'You do not need to take a bigger breath or match a count. If this feels uncomfortable, end the guide and choose surroundings instead.'}),
      Object.freeze({title: 'Notice, then return.', text: 'When your attention wanders, notice that and gently return to the sensation of breathing.', support: 'Wandering is something to notice. You do not need to empty your mind.'}),
      Object.freeze({title: 'Make a little room.', text: 'Rest here with breathing as it is, while also noticing the support beneath you.', support: 'Nothing needs to change. You can continue, go back, or end whenever you choose.'}),
      Object.freeze({title: 'Return to your day.', text: 'Notice the space around you. Let your attention open out and take your time before moving on.', support: 'Choose Finish when you are ready. Nothing about this practice is recorded.'})
    ]),
    surroundings: Object.freeze([
      Object.freeze({title: 'Arrive as you are.', text: 'Find a position that feels supported. Keep your eyes open if that feels comfortable.', support: 'Your breathing can take care of itself. Stay with this prompt for as long as you wish.'}),
      Object.freeze({title: 'Notice some support.', text: 'Notice the contact of your feet, your seat, or your hands with a surface.', support: 'Choose whichever point of contact is comfortable to notice. You can end at any time.'}),
      Object.freeze({title: 'Let the room be here.', text: 'Rest your attention on a steady shape nearby, or on a sound you can hear.', support: 'There is no need to search for a particular sound or feeling. Choose what is available and comfortable.'}),
      Object.freeze({title: 'Gently return.', text: 'If your attention wanders, return to your chosen contact, sight or sound.', support: 'You can choose a different anchor, go back, or end. There is no result to achieve.'}),
      Object.freeze({title: 'Return to your day.', text: 'Take in the space around you. Choose when you are ready to move on.', support: 'Choose Finish when you are ready. Nothing about this practice is recorded.'})
    ])
  });
  const paGuides = Object.freeze({
    breath: Object.freeze([
      {title:'ਜਿਵੇਂ ਹੋ, ਤਿਵੇਂ ਆ ਬੈਠੋ।',text:'ਅਜਿਹੀ ਸਥਿਤੀ ਵਿੱਚ ਬੈਠੋ ਜਿਸ ਵਿੱਚ ਸਹਾਰਾ ਮਹਿਸੂਸ ਹੋਵੇ। ਅੱਖਾਂ ਖੁੱਲ੍ਹੀਆਂ ਰੱਖ ਸਕਦੇ ਹੋ।',support:'ਕਿਸੇ ਖ਼ਾਸ ਆਸਣ ਦੀ ਲੋੜ ਨਹੀਂ। ਜਿੰਨਾ ਚਿਰ ਚਾਹੋ ਇਸ ਸੇਧ ਨਾਲ ਰਹੋ।'},
      {title:'ਸਾਹ ਨੂੰ ਆਪਣੀ ਲੈ ਵਿੱਚ ਚੱਲਣ ਦਿਓ।',text:'ਸਾਹ ਦੀ ਲੈ ਬਦਲਣ ਦੀ ਲੋੜ ਨਹੀਂ। ਮਹਿਸੂਸ ਕਰੋ ਕਿ ਸਾਹ ਦਾ ਅਹਿਸਾਸ ਕਿੱਥੇ ਸੌਖਾ ਲੱਗਦਾ ਹੈ।',support:'ਵੱਡਾ ਸਾਹ ਲੈਣ ਜਾਂ ਗਿਣਤੀ ਨਾਲ ਚੱਲਣ ਦੀ ਲੋੜ ਨਹੀਂ। ਜੇ ਬੇਆਰਾਮੀ ਹੋਵੇ, ਸੇਧ ਮੁਕਾ ਕੇ ਆਲੇ-ਦੁਆਲੇ ਨੂੰ ਚੁਣੋ।'},
      {title:'ਧਿਆਨ ਹਟੇ ਤਾਂ ਹੌਲੀ ਮੁੜੋ।',text:'ਜਦੋਂ ਧਿਆਨ ਭਟਕੇ, ਉਸ ਨੂੰ ਵੇਖੋ ਅਤੇ ਹੌਲੀ ਜਿਹੇ ਸਾਹ ਦੇ ਅਹਿਸਾਸ ਵੱਲ ਮੁੜ ਆਓ।',support:'ਧਿਆਨ ਦਾ ਭਟਕਣਾ ਵੀ ਵੇਖਣ ਵਾਲੀ ਗੱਲ ਹੈ। ਮਨ ਨੂੰ ਖਾਲੀ ਕਰਨ ਦੀ ਲੋੜ ਨਹੀਂ।'},
      {title:'ਥੋੜ੍ਹੀ ਥਾਂ ਦਿਓ।',text:'ਸਾਹ ਜਿਵੇਂ ਚੱਲ ਰਿਹਾ ਹੈ ਉਸ ਨਾਲ ਰਹੋ ਅਤੇ ਹੇਠਾਂ ਮਿਲ ਰਹੇ ਸਹਾਰੇ ਨੂੰ ਵੀ ਮਹਿਸੂਸ ਕਰੋ।',support:'ਕੁਝ ਬਦਲਣਾ ਜ਼ਰੂਰੀ ਨਹੀਂ। ਜਦੋਂ ਚਾਹੋ ਅੱਗੇ ਵਧੋ, ਪਿੱਛੇ ਜਾਓ ਜਾਂ ਮੁਕਾ ਦਿਓ।'},
      {title:'ਆਪਣੇ ਦਿਨ ਵੱਲ ਮੁੜੋ।',text:'ਆਲੇ-ਦੁਆਲੇ ਦੀ ਥਾਂ ਵੱਲ ਧਿਆਨ ਦਿਓ। ਉੱਠਣ ਜਾਂ ਅੱਗੇ ਵਧਣ ਤੋਂ ਪਹਿਲਾਂ ਆਪਣਾ ਸਮਾਂ ਲਓ।',support:'ਤਿਆਰ ਹੋ ਕੇ ਮੁਕਾਓ ਚੁਣੋ। ਇਸ ਅਭਿਆਸ ਦਾ ਕੋਈ ਰਿਕਾਰਡ ਨਹੀਂ ਰੱਖਿਆ ਜਾਂਦਾ।'}
    ]),
    surroundings: Object.freeze([
      {title:'ਜਿਵੇਂ ਹੋ, ਤਿਵੇਂ ਆ ਬੈਠੋ।',text:'ਅਜਿਹੀ ਸਥਿਤੀ ਵਿੱਚ ਬੈਠੋ ਜਿਸ ਵਿੱਚ ਸਹਾਰਾ ਮਹਿਸੂਸ ਹੋਵੇ। ਜੇ ਠੀਕ ਲੱਗੇ ਤਾਂ ਅੱਖਾਂ ਖੁੱਲ੍ਹੀਆਂ ਰੱਖੋ।',support:'ਸਾਹ ਨੂੰ ਆਪਣੇ ਆਪ ਚੱਲਣ ਦਿਓ। ਜਿੰਨਾ ਚਿਰ ਚਾਹੋ ਇਸ ਸੇਧ ਨਾਲ ਰਹੋ।'},
      {title:'ਸਹਾਰੇ ਨੂੰ ਮਹਿਸੂਸ ਕਰੋ।',text:'ਪੈਰਾਂ, ਬੈਠਣ ਵਾਲੀ ਥਾਂ ਜਾਂ ਹੱਥਾਂ ਦੀ ਕਿਸੇ ਸਤਹ ਨਾਲ ਛੋਹ ਮਹਿਸੂਸ ਕਰੋ।',support:'ਉਹ ਛੋਹ ਚੁਣੋ ਜਿਸ ਵੱਲ ਧਿਆਨ ਦੇਣਾ ਆਰਾਮਦਾਇਕ ਲੱਗੇ। ਜਦੋਂ ਚਾਹੋ ਮੁਕਾ ਸਕਦੇ ਹੋ।'},
      {title:'ਆਲੇ-ਦੁਆਲੇ ਵੱਲ ਧਿਆਨ ਦਿਓ।',text:'ਨੇੜੇ ਕਿਸੇ ਟਿਕੀ ਹੋਈ ਸ਼ਕਲ ਨੂੰ ਵੇਖੋ ਜਾਂ ਸੁਣਾਈ ਦੇ ਰਹੀ ਆਵਾਜ਼ ਵੱਲ ਧਿਆਨ ਦਿਓ।',support:'ਕਿਸੇ ਖ਼ਾਸ ਆਵਾਜ਼ ਜਾਂ ਅਹਿਸਾਸ ਨੂੰ ਲੱਭਣ ਦੀ ਲੋੜ ਨਹੀਂ। ਜੋ ਉਪਲਬਧ ਅਤੇ ਆਰਾਮਦਾਇਕ ਹੋਵੇ, ਉਹ ਚੁਣੋ।'},
      {title:'ਹੌਲੀ ਜਿਹੇ ਮੁੜ ਆਓ।',text:'ਧਿਆਨ ਭਟਕੇ ਤਾਂ ਆਪਣੀ ਚੁਣੀ ਹੋਈ ਛੋਹ, ਦਿੱਖ ਜਾਂ ਆਵਾਜ਼ ਵੱਲ ਮੁੜੋ।',support:'ਆਸਰਾ ਬਦਲ ਸਕਦੇ ਹੋ, ਪਿੱਛੇ ਜਾ ਸਕਦੇ ਹੋ ਜਾਂ ਮੁਕਾ ਸਕਦੇ ਹੋ। ਕੋਈ ਨਤੀਜਾ ਹਾਸਲ ਕਰਨਾ ਜ਼ਰੂਰੀ ਨਹੀਂ।'},
      {title:'ਆਪਣੇ ਦਿਨ ਵੱਲ ਮੁੜੋ।',text:'ਆਲੇ-ਦੁਆਲੇ ਦੀ ਥਾਂ ਨੂੰ ਵੇਖੋ। ਅੱਗੇ ਵਧਣ ਦਾ ਸਮਾਂ ਆਪ ਚੁਣੋ।',support:'ਤਿਆਰ ਹੋ ਕੇ ਮੁਕਾਓ ਚੁਣੋ। ਇਸ ਅਭਿਆਸ ਦਾ ਕੋਈ ਰਿਕਾਰਡ ਨਹੀਂ ਰੱਖਿਆ ਜਾਂਦਾ।'}
    ])
  });
  const copy = {
    en:{start:'Begin attention guide',back:'Back',next:'Continue',finish:'Finish',end:'End guide',breath:'Natural-breath attention',surroundings:'Attention to surroundings',ready:'Ready whenever you are. Nothing is recorded.',complete:'The guide has ended. Take your time before moving on.',ended:'The guide has ended. Begin again whenever you choose.',hidden:'The guide ended while the page was hidden. Begin again whenever you choose.',left:'The guide ended when you left the page. Begin again whenever you choose.',language:'The language changed and the guide ended. Begin again whenever you choose.'},
    pa:{start:'ਧਿਆਨ ਦੀ ਸੇਧ ਸ਼ੁਰੂ ਕਰੋ',back:'ਪਿੱਛੇ',next:'ਅੱਗੇ',finish:'ਮੁਕਾਓ',end:'ਸੇਧ ਮੁਕਾਓ',breath:'ਕੁਦਰਤੀ ਸਾਹ ਵੱਲ ਧਿਆਨ',surroundings:'ਆਲੇ-ਦੁਆਲੇ ਵੱਲ ਧਿਆਨ',ready:'ਜਦੋਂ ਤੁਸੀਂ ਤਿਆਰ ਹੋ। ਕੋਈ ਰਿਕਾਰਡ ਨਹੀਂ ਰੱਖਿਆ ਜਾਂਦਾ।',complete:'ਸੇਧ ਮੁੱਕ ਗਈ ਹੈ। ਅੱਗੇ ਵਧਣ ਤੋਂ ਪਹਿਲਾਂ ਆਪਣਾ ਸਮਾਂ ਲਓ।',ended:'ਸੇਧ ਮੁੱਕ ਗਈ ਹੈ। ਜਦੋਂ ਚਾਹੋ ਮੁੜ ਸ਼ੁਰੂ ਕਰੋ।',hidden:'ਸਫ਼ਾ ਲੁਕਣ ਵੇਲੇ ਸੇਧ ਮੁੱਕ ਗਈ ਸੀ। ਜਦੋਂ ਚਾਹੋ ਮੁੜ ਸ਼ੁਰੂ ਕਰੋ।',left:'ਸਫ਼ਾ ਛੱਡਣ ਵੇਲੇ ਸੇਧ ਮੁੱਕ ਗਈ ਸੀ। ਜਦੋਂ ਚਾਹੋ ਮੁੜ ਸ਼ੁਰੂ ਕਰੋ।',language:'ਭਾਸ਼ਾ ਬਦਲ ਗਈ ਹੈ ਅਤੇ ਸੇਧ ਮੁੱਕ ਗਈ ਹੈ। ਜਦੋਂ ਚਾਹੋ ਮੁੜ ਸ਼ੁਰੂ ਕਰੋ।'}
  };
  const languageSelect = byId('meditation-language');
  let language = 'en';
  let activeGuide = null;
  let step = 0;
  function text(key){return copy[language][key];}

  function showPrompt() {
    const prompt = activeGuide[step];
    heading.textContent = prompt.title;
    instruction.textContent = prompt.text;
    support.textContent = prompt.support;
    back.disabled = step === 0;
    next.textContent = text(step === activeGuide.length - 1 ? 'finish' : 'next');
    heading.focus();
  }

  function finish(key, restoreFocus) {
    if (!activeGuide) return;
    activeGuide = null;
    step = 0;
    panel.hidden = true;
    setup.hidden = false;
    room.dataset.state = 'idle';
    heading.textContent = '';
    instruction.textContent = '';
    support.textContent = '';
    status.textContent = text(key);
    if (restoreFocus) start.focus();
  }

  function setLanguage(value) {
    const wasActive=!!activeGuide;
    finish('language', false);
    language=value==='pa'?'pa':'en';
    document.documentElement.lang=language;
    document.documentElement.dataset.language=language;
    if(languageSelect)languageSelect.value=language;
    start.textContent=text('start');back.textContent=text('back');next.textContent=text('next');end.textContent=text('end');
    status.textContent=text(wasActive?'language':'ready');
    document.querySelector('.entrances').setAttribute('aria-label',language==='pa'?'ਥਾਂ ਚੁਣੋ':'Choose a space');
    for(const a of document.querySelectorAll('a[href="breathing.html"],a[href="breathing.html?lang=pa"]'))a.setAttribute('href',language==='pa'?'breathing.html?lang=pa':'breathing.html');
  }

  start.addEventListener('click', () => {
    if (activeGuide || document.hidden) return;
    const selection = document.querySelector('input[name="attention-anchor"]:checked');
    const anchor = selection?.value;
    if (anchor !== 'breath' && anchor !== 'surroundings') return;
    activeGuide = (language==='pa'?paGuides:guides)[anchor];
    step = 0;
    setup.hidden = true;
    panel.hidden = false;
    room.dataset.state = 'active';
    anchorLabel.textContent = text(anchor);
    status.textContent = '';
    showPrompt();
  });

  back.addEventListener('click', () => {
    if (!activeGuide || step === 0) return;
    step -= 1;
    showPrompt();
  });
  next.addEventListener('click', () => {
    if (!activeGuide) return;
    if (step === activeGuide.length - 1) {
      finish('complete', true);
      return;
    }
    step += 1;
    showPrompt();
  });
  end.addEventListener('click', () => finish('ended', true));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && activeGuide) {
      event.preventDefault();
      finish('ended', true);
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) finish('hidden', false);
  });
  window.addEventListener('pagehide', () => finish('left', false));
  if(languageSelect){
    languageSelect.disabled=false;
    languageSelect.addEventListener('change',()=>setLanguage(languageSelect.value));
  }
  setLanguage(new URLSearchParams(location.search).get('lang'));
  start.disabled = false;
})();
