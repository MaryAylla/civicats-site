/* ==========================================================================
   CiviCats - Módulos: player da Trilha Sonora
   ========================================================================== */
(function () {
  'use strict';

  var box = document.getElementById('jukebox');
  var audio = document.getElementById('player-audio');
  if (!box || !audio) return;

  var $ = function (id) { return document.getElementById(id); };
  var playBtn = $('p-play'), prevBtn = $('p-prev'), nextBtn = $('p-next');
  var seek = $('p-seek'), vol = $('p-vol');
  var tCur = $('t-cur'), tDur = $('t-dur');
  var nowGroup = $('now-group'), nowTitle = $('now-title'), nowPlace = $('now-place');
  var tabs = Array.from(box.querySelectorAll('.track-tab'));
  var buttons = Array.from(box.querySelectorAll('.track-btn'));
  var current = -1;
  var filter = 'all';

  function fmt(s) {
    if (!isFinite(s)) return '0:00';
    var m = Math.floor(s / 60), r = Math.floor(s % 60);
    return m + ':' + (r < 10 ? '0' : '') + r;
  }
  function fill(input) {
    var pct = (input.value - input.min) / (input.max - input.min) * 100;
    input.style.setProperty('--fill', pct + '%');
  }

  function visibleIndexes() {
    return buttons.map(function (b, i) { return i; }).filter(function (i) {
      return filter === 'all' || buttons[i].closest('.track-item').getAttribute('data-group') === filter;
    });
  }

  function setPlayingUI(on) {
    box.classList.toggle('is-playing', on);
    playBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    playBtn.setAttribute('aria-label', on ? 'Pausar' : 'Tocar');
    playBtn.querySelector('.p-icon').innerHTML = on ? '&#10074;&#10074;' : '&#9654;';
  }

  function load(i) {
    current = i;
    var b = buttons[i];
    audio.src = b.getAttribute('data-src');
    nowGroup.textContent = b.getAttribute('data-group-name');
    nowTitle.textContent = b.getAttribute('data-title');
    nowPlace.textContent = 'Tema de: ' + b.getAttribute('data-place');
    buttons.forEach(function (x, n) {
      x.classList.toggle('is-current', n === i);
      x.setAttribute('aria-current', n === i ? 'true' : 'false');
    });
    seek.value = 0; fill(seek);
    tCur.textContent = '0:00'; tDur.textContent = '0:00';
  }

  function play(i) {
    if (i !== current) load(i);
    var p = audio.play();
    if (p && p.catch) p.catch(function () { setPlayingUI(false); });
  }

  function step(dir) {
    var list = visibleIndexes();
    if (!list.length) return;
    var pos = list.indexOf(current);
    var next = pos === -1 ? (dir > 0 ? 0 : list.length - 1) : (pos + dir + list.length) % list.length;
    play(list[next]);
  }

  buttons.forEach(function (b, i) {
    b.addEventListener('click', function () {
      if (i === current && !audio.paused) audio.pause(); else play(i);
    });
  });

  playBtn.addEventListener('click', function () {
    if (current === -1) { var l = visibleIndexes(); if (l.length) play(l[0]); return; }
    if (audio.paused) play(current); else audio.pause();
  });
  prevBtn.addEventListener('click', function () {
    // volta ao começo se já passou de 3s; senão, faixa anterior
    if (current !== -1 && audio.currentTime > 3) { audio.currentTime = 0; return; }
    step(-1);
  });
  nextBtn.addEventListener('click', function () { step(1); });

  audio.addEventListener('play', function () { setPlayingUI(true); });
  audio.addEventListener('pause', function () { setPlayingUI(false); });
  audio.addEventListener('ended', function () { setPlayingUI(false); step(1); });
  audio.addEventListener('error', function () {
    if (current === -1) return;
    setPlayingUI(false);
    nowPlace.textContent = 'Não foi possível carregar esta música. Verifique a conexão e tente de novo.';
  });
  audio.addEventListener('loadedmetadata', function () { tDur.textContent = fmt(audio.duration); });
  audio.addEventListener('timeupdate', function () {
    if (seeking) return;
    tCur.textContent = fmt(audio.currentTime);
    if (audio.duration) { seek.value = Math.round(audio.currentTime / audio.duration * 1000); fill(seek); }
  });

  var seeking = false;
  seek.addEventListener('input', function () {
    seeking = true; fill(seek);
    if (audio.duration) tCur.textContent = fmt(seek.value / 1000 * audio.duration);
  });
  seek.addEventListener('change', function () {
    if (audio.duration) audio.currentTime = seek.value / 1000 * audio.duration;
    seeking = false;
  });

  audio.volume = vol.value / 100; fill(vol);
  vol.addEventListener('input', function () { audio.volume = vol.value / 100; fill(vol); });
  fill(seek);

  /* Filtro por parte do jogo (tablist) */
  function selectTab(n, focus) {
    tabs.forEach(function (t, k) {
      var on = k === n;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.setAttribute('tabindex', on ? '0' : '-1');
    });
    filter = tabs[n].getAttribute('data-filter');
    box.querySelectorAll('.track-item').forEach(function (li) {
      li.hidden = !(filter === 'all' || li.getAttribute('data-group') === filter);
    });
    if (focus) tabs[n].focus();
  }
  tabs.forEach(function (t, n) {
    t.addEventListener('click', function () { selectTab(n); });
    t.addEventListener('keydown', function (e) {
      var to = null;
      if (e.key === 'ArrowRight') to = (n + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') to = (n - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') to = 0;
      else if (e.key === 'End') to = tabs.length - 1;
      if (to !== null) { e.preventDefault(); selectTab(to, true); }
    });
  });

  /* Botões "Ouvir o tema" dos locais da Cidade Mirim */
  document.querySelectorAll('[data-play-track]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var slug = btn.getAttribute('data-play-track');
      var i = buttons.findIndex(function (b) { return b.getAttribute('data-track') === slug; });
      if (i === -1) return;
      var group = buttons[i].closest('.track-item').getAttribute('data-group');
      if (filter !== 'all' && filter !== group) selectTab(0);
      if (i === current && !audio.paused) { audio.pause(); return; }
      play(i);
      var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      box.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    });
  });
})();
