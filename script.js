(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function plural(n, forms) {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return forms[0];
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return forms[1];
    return forms[2];
  }

  /* Общие переменные аудио и финала */
  let audioCtx = null;
  let masterCompressor = null;
  let finaleRunning = false;
  let elkaAudio = null;
  let finaleLyricTimer = null;
  let finaleFireworksTimer = null;

  /* =====================================================
     SVG-иконки
  ===================================================== */
  const svg = (inner) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

  const ICONS = {
    gift: svg(`
      <rect x="3.5" y="9" width="17" height="11" rx="2"/>
      <path d="M12 9v11"/>
      <path d="M3.5 13h17"/>
      <path d="M12 9c-1.8 0-3.5-.8-3.5-2.2S9.7 4 10.7 4c1.4 0 1.3 2.2 1.3 5Z"/>
      <path d="M12 9c1.8 0 3.5-.8 3.5-2.2S14.3 4 13.3 4c-1.4 0-1.3 2.2-1.3 5Z"/>
    `),
    swirl: svg(`
      <path d="M4 8.5h8.5a2.5 2.5 0 1 0-2.4-3.2"/>
      <path d="M4 12.5h12.5a2.5 2.5 0 1 1-2.4 3.2"/>
      <path d="M4 16.5h6"/>
    `),
    moon: svg(`
      <path d="M20 14.2A8 8 0 1 1 9.8 4a6.4 6.4 0 0 0 10.2 10.2Z"/>
    `),
    home: svg(`
      <path d="M3.5 11 12 3.5 20.5 11"/>
      <path d="M5.5 9.5V20h13V9.5"/>
      <path d="M10 20v-5h4v5"/>
    `),
    compass: svg(`
      <circle cx="12" cy="12" r="8.5"/>
      <path d="M15.2 8.8 13.4 13.4 8.8 15.2 10.6 10.6 15.2 8.8Z"/>
    `),
    hammer: svg(`
      <path d="M13.8 4.5 19.5 10.2 17.3 12.4 11.6 6.7 13.8 4.5Z"/>
      <path d="M11.6 8.5 4 16.1a1.8 1.8 0 0 0 2.5 2.5l7.6-7.6"/>
    `),
    bowl: svg(`
      <path d="M3.8 11.5h16.4a8.2 8.2 0 0 1-16.4 0Z"/>
      <path d="M9 8.5c0-1.2.7-2.2 1.8-2.7"/>
      <path d="M13.2 8.5c0-1.2.7-2.2 1.8-2.7"/>
    `),
    mushroom: svg(`
      <path d="M5 12.5C5 8.6 8.1 5.5 12 5.5s7 3.1 7 7H5Z"/>
      <path d="M9.5 12.5v4.2c0 1.6 1.1 2.8 2.5 2.8s2.5-1.2 2.5-2.8v-4.2"/>
      <path d="M9.6 9.2h.01"/>
      <path d="M14.4 9.2h.01"/>
    `),
    book: svg(`
      <path d="M4.5 5.5c2.2-.8 4.6-.8 7.5.2v12.8c-2.9-1-5.3-1-7.5-.2V5.5Z"/>
      <path d="M19.5 5.5c-2.2-.8-4.6-.8-7.5.2v12.8c2.9-1 5.3-1 7.5-.2V5.5Z"/>
    `),
    globe: svg(`
      <circle cx="12" cy="12" r="8.5"/>
      <path d="M3.5 12h17"/>
      <path d="M12 3.5c2.4 2.2 3.6 5 3.6 8.5s-1.2 6.3-3.6 8.5c-2.4-2.2-3.6-5-3.6-8.5S9.6 5.7 12 3.5Z"/>
    `),
    tree: svg(`
      <path d="M12 3 7 10h3l-4 6h4l-3 5h10l-3-5h4l-4-6h3L12 3Z"/>
    `),
    spark: svg(`
      <path d="M12 3.5l1.7 6.3 6.3 1.7-6.3 1.7L12 19.5l-1.7-6.3L4 11.5l6.3-1.7L12 3.5Z"/>
    `),
    trophy: svg(`
      <path d="M7 4h10v4a5 5 0 0 1-10 0V4Z"/>
      <path d="M7 6H4v2a3 3 0 0 0 3 3"/>
      <path d="M17 6h3v2a3 3 0 0 1-3 3"/>
      <path d="M12 13v4"/>
      <path d="M8 20h8"/>
    `),
  };

  /* =====================================================
     Музыка: CRYSTAL.mp3 до конца квеста, затем elka.mp3
  ===================================================== */
  const bgMusic = $('#bgMusic');
  const musicToggle = $('#musicToggle');
  const BG_VOLUME = 0.22;

  let userMuted = false;
  let bgUnlocked = false;

  function updateMusicIcon() {
    if (!musicToggle) return;

    let isMuted = userMuted;

    if (finaleRunning) {
      if (elkaAudio) isMuted = userMuted || elkaAudio.paused;
    } else if (bgMusic) {
      isMuted = userMuted || bgMusic.paused;
    }

    musicToggle.classList.toggle('muted', isMuted);
  }

  function startBgMusic() {
    if (!bgMusic || finaleRunning || userMuted) return;

    bgMusic.loop = true;
    bgMusic.volume = BG_VOLUME;

    const p = bgMusic.play();
    if (p && p.then) {
      p.then(() => updateMusicIcon()).catch(() => updateMusicIcon());
    } else {
      updateMusicIcon();
    }
  }

  function stopBgMusic() {
    if (!bgMusic) return;
    try { bgMusic.pause(); } catch (e) {}
  }

  function unlockAudioOnce() {
    if (bgUnlocked) return;
    bgUnlocked = true;
    if (!finaleRunning && !userMuted) startBgMusic();
  }

  if (bgMusic) {
    bgMusic.loop = true;
    bgMusic.volume = BG_VOLUME;
    startBgMusic();

    ['pointerdown', 'touchstart', 'keydown', 'click'].forEach((evt) => {
      document.addEventListener(evt, unlockAudioOnce, { passive: true });
    });
  }

  if (musicToggle) {
    musicToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      ensureAudio();

      if (finaleRunning) {
        if (elkaAudio) {
          if (elkaAudio.paused) {
            elkaAudio.play().catch(() => {});
            userMuted = false;
          } else {
            elkaAudio.pause();
            userMuted = true;
          }
        }
        updateMusicIcon();
        return;
      }

      userMuted = !userMuted;

      if (userMuted) {
        stopBgMusic();
      } else {
        bgUnlocked = true;
        startBgMusic();
      }

      updateMusicIcon();
    });
  }

  updateMusicIcon();

  /* =====================================================
     Снег
  ===================================================== */
  const snowCanvas = $('#snow');
  const snowCtx = snowCanvas.getContext('2d');
  let snowflakes = [];

  function initSnow() {
    snowCanvas.width = window.innerWidth;
    snowCanvas.height = window.innerHeight;
    const count = Math.max(30, Math.floor(window.innerWidth / 16));
    snowflakes = Array.from({ length: count }, () => ({
      x: Math.random() * snowCanvas.width,
      y: Math.random() * snowCanvas.height,
      r: rand(0.8, 2.6),
      speed: rand(0.25, 1.0),
      drift: rand(-0.25, 0.25),
      opacity: rand(0.25, 0.7),
    }));
  }

  function drawSnow() {
    snowCtx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);
    snowCtx.fillStyle = '#dff4ff';

    for (const f of snowflakes) {
      snowCtx.globalAlpha = f.opacity;
      snowCtx.beginPath();
      snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      snowCtx.fill();

      f.y += f.speed;
      f.x += f.drift;

      if (f.y > snowCanvas.height + 4) {
        f.y = -4;
        f.x = Math.random() * snowCanvas.width;
      }
      if (f.x > snowCanvas.width + 4) f.x = -4;
      if (f.x < -4) f.x = snowCanvas.width + 4;
    }

    snowCtx.globalAlpha = 1;
    requestAnimationFrame(drawSnow);
  }

  initSnow();
  drawSnow();

  /* =====================================================
     Салют
  ===================================================== */
  const fxCanvas = $('#fx');
  const fxCtx = fxCanvas.getContext('2d');
  let fxParticles = [];
  let fxRunning = false;

  function initFx() {
    fxCanvas.width = window.innerWidth;
    fxCanvas.height = window.innerHeight;
  }

  function spawnFireworks(x, y) {
    const colors = ['#7fdcff', '#9db8ff', '#ffffff', '#4f86ff', '#b6e3ff', '#ffd166'];
    const color = pick(colors);
    const count = 34;

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + rand(-0.1, 0.1);
      const speed = rand(1.4, 4.2);

      fxParticles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        color,
        size: rand(1.2, 3),
        decay: rand(0.014, 0.024),
      });
    }

    if (!fxRunning) {
      fxRunning = true;
      requestAnimationFrame(drawFx);
    }
  }

  function drawFx() {
    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);

    for (let i = fxParticles.length - 1; i >= 0; i--) {
      const p = fxParticles[i];

      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.06;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.life -= p.decay;

      if (p.life <= 0) {
        fxParticles.splice(i, 1);
        continue;
      }

      fxCtx.globalAlpha = Math.max(0, p.life);
      fxCtx.fillStyle = p.color;
      fxCtx.beginPath();
      fxCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      fxCtx.fill();
    }

    fxCtx.globalAlpha = 1;

    if (fxParticles.length) {
      requestAnimationFrame(drawFx);
    } else {
      fxRunning = false;
      fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    }
  }

  initFx();

  document.addEventListener('click', (e) => {
    if (
      e.target.closest(
        'a, button, input, .gift, #mushroom, .golden-egg, .hidden-ball, .modal-panel, .modal-overlay, .search-box, #treeSvg, #achievementsGrid'
      )
    ) {
      return;
    }
    spawnFireworks(e.clientX, e.clientY);
  });

  /* =====================================================
     Обратный отсчет до 2027
  ===================================================== */
  const cd = {
    days: $('#cdDays'),
    hours: $('#cdHours'),
    min: $('#cdMin'),
    sec: $('#cdSec'),
    daysL: $('#cdDaysL'),
    hoursL: $('#cdHoursL'),
    minL: $('#cdMinL'),
    secL: $('#cdSecL'),
  };

  function updateCountdown() {
    const now = new Date();
    const target = new Date(2027, 0, 1, 0, 0, 0);
    let diff = Math.max(0, target - now);

    const days = Math.floor(diff / 86400000);
    diff -= days * 86400000;
    const hours = Math.floor(diff / 3600000);
    diff -= hours * 3600000;
    const minutes = Math.floor(diff / 60000);
    diff -= minutes * 60000;
    const seconds = Math.floor(diff / 1000);

    cd.days.textContent = String(days).padStart(2, '0');
    cd.hours.textContent = String(hours).padStart(2, '0');
    cd.min.textContent = String(minutes).padStart(2, '0');
    cd.sec.textContent = String(seconds).padStart(2, '0');

    cd.daysL.textContent = plural(days, ['день', 'дня', 'дней']);
    cd.hoursL.textContent = plural(hours, ['час', 'часа', 'часов']);
    cd.minL.textContent = plural(minutes, ['минута', 'минуты', 'минут']);
    cd.secL.textContent = plural(seconds, ['секунда', 'секунды', 'секунд']);
  }

  setInterval(updateCountdown, 1000);
  updateCountdown();

  /* =====================================================
     Состояние квеста
  ===================================================== */
  const TOTAL_TASKS = 5;

  const quest = {
    giftsOpened: new Set(),
    treeDone: false,
    ballsFound: 0,
    ballsTotal: 0,
    wishDone: false,
    loveDone: false,
    allDone: false,
  };

  /* =====================================================
     Секретные ачивки
  ===================================================== */
  const ACHIEVEMENTS = {
    quest: {
      title: 'Пройден квест',
      desc: 'Все 5 заданий выполнены',
      icon: 'trophy',
      accent: '#7fdcff',
    },
    main: {
      title: 'Главный на сайте',
      desc: 'Найден и позван гриб',
      icon: 'mushroom',
      accent: '#b6e3ff',
    },
    blue: {
      title: 'Синий гриб',
      desc: 'Найден секретный синий гриб',
      icon: 'mushroom',
      accent: '#4f86ff',
    },
  };

  const ACH_STORAGE_KEY = 'archive2027_achievements';
  const unlockedAchievements = new Set();

  try {
    const saved = JSON.parse(localStorage.getItem(ACH_STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) {
      saved.forEach((id) => {
        if (ACHIEVEMENTS[id]) unlockedAchievements.add(id);
      });
    }
  } catch (e) {}

  function saveAchievements() {
    try {
      localStorage.setItem(ACH_STORAGE_KEY, JSON.stringify([...unlockedAchievements]));
    } catch (e) {}
  }

  function renderAchievements() {
    const grid = $('#achievementsGrid');
    const countEl = $('#achCount');
    if (!grid) return;

    grid.innerHTML = '';

    Object.entries(ACHIEVEMENTS).forEach(([id, ach]) => {
      const isUnlocked = unlockedAchievements.has(id);
      const el = document.createElement('div');
      el.className = 'achievement ' + (isUnlocked ? 'unlocked' : 'locked');
      el.dataset.achievement = id;

      if (isUnlocked) {
        el.innerHTML = `
          <div class="ach-icon" style="color:${ach.accent}">${ICONS[ach.icon]}</div>
          <div class="ach-title">${ach.title}</div>
          <div class="ach-desc">${ach.desc}</div>
        `;
      } else {
        el.innerHTML = `
          <div class="ach-locked-icon">?</div>
          <div class="ach-title">???</div>
          <div class="ach-desc">Секретная ачивка</div>
        `;
      }

      grid.appendChild(el);
    });

    if (countEl) {
      countEl.textContent = `${unlockedAchievements.size} / ${Object.keys(ACHIEVEMENTS).length}`;
    }
  }

  function showAchievementToast(title, text) {
    const toast = document.createElement('div');
    toast.className = 'achievement-toast';
    toast.innerHTML = `
      <div class="achievement-toast-icon">${ICONS.trophy}</div>
      <div>
        <div class="achievement-toast-title">${title}</div>
        <div class="achievement-toast-text">${text}</div>
      </div>
    `;
    document.body.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 420);
    }, 4200);
  }

  function unlockAchievement(id) {
    if (!ACHIEVEMENTS[id] || unlockedAchievements.has(id)) return;
    unlockedAchievements.add(id);
    saveAchievements();
    renderAchievements();
    const ach = ACHIEVEMENTS[id];
    showAchievementToast('Ачивка открыта!', `${ach.title} — ${ach.desc}`);
  }

  renderAchievements();

  /* =====================================================
     Карточки от секторов и сайтов
  ===================================================== */
  const giftsData = [
    {
      name: 'Сектор Литораль',
      heading: 'Сектор Литораль желает тебе',
      role: 'водные поделки',
      icon: 'swirl',
      accent: '#7fdcff',
      text: 'чтобы в новом 2027 году все складывалось так же легко и красиво, как водные поделки. Пусть идеи текут рекой, а настроение всегда будет на глубине счастья.',
      tags: 'литораль вода водные поделки сектор',
    },
    {
      name: 'Сектор Букинистики',
      heading: 'Сектор Букинистики желает тебе',
      role: 'книги · весной новая книга',
      icon: 'book',
      accent: '#9db8ff',
      text: 'чтобы в 2027 году было больше добрых историй и уютных страниц. И да: скоро выйдет еще одна книга — весной точно! Пусть она найдет своего читателя.',
      tags: 'букинистика книги сектор весна новая книга',
    },
    {
      name: 'Сектор Мицелий',
      heading: 'Сектор Мицелий желает тебе',
      role: 'создание грибочков',
      icon: 'mushroom',
      accent: '#b6e3ff',
      text: 'чтобы идеи росли и крепли, как грибница: тихо, дружно и повсюду. Пусть в новом году будет много поводов для творчества и маленьких открытий.',
      tags: 'мицелий грибы грибочки сектор',
    },
    {
      name: 'Сектор Керамики',
      heading: 'Сектор Керамики желает тебе',
      role: 'вазочки и мастер-классы',
      icon: 'bowl',
      accent: '#eaf6ff',
      text: 'чтобы руки лепили счастье, а вазочки радовали глаз. Обязательно попробуй себя в мастер-классах — вдруг это твое? Пусть 2027 год будет теплым, как обожженная глина.',
      tags: 'керамика вазочки мастер-классы сектор',
    },
    {
      name: 'Любимые сайты',
      heading: 'Любимые сайты желают тебе',
      role: 'которые я делаю по фану профессии',
      icon: 'globe',
      accent: '#5ac8fa',
      text: 'чтобы любимое дело продолжало радовать и вдохновлять. Спасибо, что ты рядом с «Архивом — творческой мастерской»! Пусть в 2027 году будет еще больше интересных проектов.',
      tags: 'сайты любимые сайты профессия фан',
    },
  ];

  const giftsGrid = $('#giftsGrid');
  const CARD_PHRASES = ['О, карточка!', 'Мне нравится!', 'Открывай-открывай!', 'Красота!'];

  function renderGifts() {
    giftsGrid.innerHTML = '';

    giftsData.forEach((g, i) => {
      const el = document.createElement('div');
      el.className = 'gift';
      el.dataset.index = i;
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.style.setProperty('--gift-accent', g.accent);

      el.innerHTML = `
        <div class="gift-face">
          <div class="gift-icon">${ICONS[g.icon]}</div>
          <div class="gift-name">${g.name}</div>
          <div class="hint">нажми, чтобы открыть</div>
        </div>
        <div class="gift-content">
          <div class="gift-role">${g.role}</div>
          <h3>${g.heading}</h3>
          <p>${g.text}</p>
        </div>
      `;

      const toggle = () => {
        if (el.classList.contains('opened')) {
          el.classList.remove('opened');
        } else {
          openGift(el);
        }
      };

      el.addEventListener('click', toggle);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle();
        }
      });

      giftsGrid.appendChild(el);
    });
  }

  function openGift(el) {
    el.classList.add('opened');

    const idx = Number(el.dataset.index);
    if (!quest.giftsOpened.has(idx)) {
      quest.giftsOpened.add(idx);
      updateQuest();
    }

    const rect = el.getBoundingClientRect();
    spawnFireworks(rect.left + rect.width / 2, rect.top + rect.height / 2);
    mushroomHop();
    mushroomSay(pick(CARD_PHRASES), 2200);
    spawnMushroomParticles(5);
  }

  function focusGift(i) {
    const el = document.querySelector(`.gift[data-index="${i}"]`);
    if (!el) return;

    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('highlight');
    void el.offsetWidth;
    el.classList.add('highlight');

    setTimeout(() => el.classList.remove('highlight'), 2000);
    setTimeout(() => {
      if (!el.classList.contains('opened')) openGift(el);
    }, 450);
  }

  renderGifts();

  /* =====================================================
     Елочка
  ===================================================== */
  const treeSvg = $('#treeSvg');
  const treeHint = $('#treeHint');
  const ornaments = $$('#treeSvg .ornament');
  const star = $('#star');
  let lit = 0;

  ornaments.forEach((orn) => {
    orn.addEventListener('click', () => {
      if (orn.classList.contains('lit')) return;

      orn.classList.add('lit');
      lit++;

      const r = orn.getBoundingClientRect();
      spawnFireworks(r.left + r.width / 2, r.top + r.height / 2);

      if (lit === ornaments.length && !quest.treeDone) {
        quest.treeDone = true;
        treeSvg.classList.add('complete');
        star.setAttribute('fill', '#ffd166');
        treeHint.textContent = 'Елочка сияет! С Новым 2027 годом!';
        treeHint.style.color = 'var(--accent-ice)';

        mushroomDance(3000);
        mushroomSay('Елочка горит! Ура!', 3400);
        spawnMushroomParticles(9);

        for (let i = 0; i < 5; i++) {
          setTimeout(() => {
            spawnFireworks(
              rand(window.innerWidth * 0.15, window.innerWidth * 0.85),
              rand(window.innerHeight * 0.15, window.innerHeight * 0.5)
            );
          }, i * 180);
        }
      } else if (!quest.treeDone) {
        const left = ornaments.length - lit;
        treeHint.textContent = `Осталось ${left} ${plural(left, ['шарик', 'шарика', 'шариков'])}`;
      }

      updateQuest();
    });
  });

  /* =====================================================
     Пожелания
  ===================================================== */
  const WISHES = [
    'Пусть 2027 год принесет тебе столько счастья, сколько снежинок в снегопад.',
    'Желаю, чтобы каждый день нового года был ярче гирлянды на елке.',
    'Пусть Дед Мороз положит под елку все, что ты загадал, и еще немного сверху.',
    'Пусть в 2027 году сбудутся не только планы, но и мечты.',
    'Желаю тебе удачи, как у того, кто первым нашел подарок под елкой.',
    'Пусть новый год будет таким же теплым, как наши объятия.',
    'Желаю, чтобы все дороги в новом году вели к счастью, а все новости были хорошими.',
    'Пусть этот год подарит еще больше вдохновения, творчества и совместных приключений.',
    'Желаю, чтобы каждый твой день начинался с улыбки, а заканчивался объятиями.',
    'С Новым 2027 годом! Спасибо, что ты с «Архивом — творческой мастерской».',
    'Почти год работы над «Архивом» — и это только начало!',
    'Пусть 2027 год принесет еще больше творческих побед — как первая выставка в 2026!',
  ];

  const wishBtn = $('#wishBtn');
  const wishText = $('#wishText');
  let lastWish = -1;

  wishBtn.addEventListener('click', () => {
    let i;
    do {
      i = Math.floor(Math.random() * WISHES.length);
    } while (i === lastWish && WISHES.length > 1);
    lastWish = i;

    wishText.classList.remove('show');
    void wishText.offsetWidth;
    wishText.textContent = WISHES[i];
    wishText.classList.add('show');

    if (!quest.wishDone) {
      quest.wishDone = true;
      updateQuest();
    }

    const r = wishBtn.getBoundingClientRect();
    spawnFireworks(r.left + r.width / 2, r.top + r.height / 2);
    mushroomHop();
    mushroomSay(pick(['Хорошее пожелание!', 'Пусть сбудется!', 'Загадай еще!']), 2000);
  });

  /* =====================================================
     Поиск
  ===================================================== */
  const searchInput = $('#searchInput');
  const searchDropdown = $('#searchDropdown');

  function scrollToSection(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const searchIndex = [
    ...giftsData.map((g, i) => ({
      icon: g.icon,
      title: g.name,
      meta: 'Карточка',
      accent: g.accent,
      tags: (g.name + ' ' + g.heading + ' ' + g.role + ' ' + g.text + ' ' + g.tags).toLowerCase(),
      action: () => focusGift(i),
    })),
    {
      icon: 'mushroom',
      title: 'Гриб',
      meta: 'Главный по сайту',
      accent: '#7fdcff',
      tags: 'гриб грибочек мицелий лес',
      action: () => {
        mushroomDance(2400);
        mushroomSay('Меня ищут!', 2600);
        unlockAchievement('main');
      },
    },
    {
      icon: 'tree',
      title: 'Елочка',
      meta: 'Раздел',
      accent: '#7fdcff',
      tags: 'елка елочка шарики гирлянда',
      action: () => scrollToSection('tree'),
    },
    {
      icon: 'spark',
      title: 'Пожелание',
      meta: 'Раздел',
      accent: '#9db8ff',
      tags: 'пожелание пожелания желания',
      action: () => scrollToSection('wishes'),
    },
    {
      icon: 'spark',
      title: 'Квест',
      meta: 'Задания',
      accent: '#7fdcff',
      tags: 'квест задания прогресс шарики',
      action: () => scrollToSection('quest'),
    },
    {
      icon: 'trophy',
      title: 'Секретные ачивки',
      meta: 'Раздел',
      accent: '#7fdcff',
      tags: 'ачивки достижения секреты',
      action: () => scrollToSection('achievements'),
    },
  ];

  function openSearch() { searchDropdown.classList.add('open'); }
  function closeSearch() { searchDropdown.classList.remove('open'); }

  function renderSearch(q) {
    const query = q.trim().toLowerCase();
    searchDropdown.innerHTML = '';

    if (!query) {
      searchDropdown.innerHTML =
        '<div class="search-placeholder">Попробуй: «гриб», «Литораль», «елка»</div>';
      return;
    }

    const results = searchIndex.filter(
      (item) => item.title.toLowerCase().includes(query) || item.tags.includes(query)
    );

    if (!results.length) {
      searchDropdown.innerHTML = '<div class="search-placeholder">Ничего не нашлось</div>';
      return;
    }

    results.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'search-result-item';
      row.innerHTML = `
        <div class="search-result-icon" style="color:${item.accent}">${ICONS[item.icon]}</div>
        <div>
          <div class="search-result-title">${item.title}</div>
          <div class="search-result-meta">${item.meta}</div>
        </div>
      `;

      row.addEventListener('click', () => {
        closeSearch();
        item.action();
      });

      searchDropdown.appendChild(row);
    });
  }

  searchInput.addEventListener('focus', () => {
    renderSearch(searchInput.value);
    openSearch();
  });

  searchInput.addEventListener('input', () => {
    renderSearch(searchInput.value);
    openSearch();
  });

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const first = searchDropdown.querySelector('.search-result-item');
      if (first) first.click();
    }
    if (e.key === 'Escape') {
      searchInput.blur();
      closeSearch();
    }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-box')) closeSearch();
  });

  /* =====================================================
     Гриб
  ===================================================== */
  const mushroomEl = $('#mushroom');
  const mushroomSprite = $('#mushroomSprite');
  const mushroomBubble = $('#mushroomBubble');
  const callMushroomBtn = $('#callMushroomBtn');

  const IDLE_MUSHROOM_GIF = './mushroom_icy_blue_sparkles_fixed.gif';
  const DANCE_MUSHROOM_GIF = './molly-gang-hestia.gif';

  const LOVE_CLICKS = 5;
  const SPIN_CLICKS = 3;
  const SPIN_WINDOW = 2000;

  const mushroom = {
    x: 0,
    targetX: 0,
    dir: 1,
    baseSpeed: 70,
    speed: 70,
    state: 'idle',
    nextThink: 0,
    busyUntil: 0,
    clicks: 0,
    clickTimes: [],
    eggLaid: false,
    peckTarget: null,
    called: false,
    loveClicks: 0,
    rushing: false,
  };

  const MUSHROOM_PHRASES = [
    'С Новым 2027 годом!',
    'Ты уже загадал желание?',
    'Не забудь про оливье!',
    'Я гриб. Я тут главный.',
    'Погладь меня еще раз',
    'Куда пошел? Я с тобой!',
    'Карточки ждут... или нет?',
    'Я обожаю «Архив»!',
    'Почти год работы ради канала!',
    'В 2026 прошла первая выставка!',
    '«Архив» собирался целый год!',
    'Год труда — и вот он, канал!',
    'Первая выставка — это было круто!',
    'Мандаринку будешь?',
    'Снег — это моя стихия!',
    'Нажми на шарики на елке!',
    'Поиск в шапке — попробуй «гриб»',
    'Учителя, спасибо, что следите за моим творчеством!',
    'Спасибо, что следите за моей профессией!',
    'Вы подписаны просто и следите за моим творчеством!',
    'Спасибо учителям и подписчикам — я вас обожаю!',
    'Спасибо, что вы со мной уже почти год!',
  ];

  function mushroomWidth() { return mushroomEl.offsetWidth || 160; }
  function mushroomMinX() { return 8; }
  function mushroomMaxX() { return Math.max(8, window.innerWidth - mushroomWidth() - 8); }

  function mushroomSetX(x) {
    mushroom.x = Math.min(mushroomMaxX(), Math.max(mushroomMinX(), x));
    mushroomEl.style.transform = `translateX(${mushroom.x}px)`;
  }

  function mushroomFace(dir) {
    mushroom.dir = dir;
    mushroomEl.classList.toggle('left', dir < 0);
  }

  function mushroomSay(text, ms = 2600) {
    mushroomBubble.textContent = text;
    mushroomBubble.classList.add('show');
    clearTimeout(mushroomSay._t);
    mushroomSay._t = setTimeout(() => mushroomBubble.classList.remove('show'), ms);
  }

  function mushroomSetGif(url) {
    const img = mushroomSprite.querySelector('.mushroom-gif');
    if (img && img.getAttribute('src') !== url) {
      img.src = url;
    }
  }

  function mushroomWalkTo(x, speed = mushroom.baseSpeed) {
    mushroomEl.classList.remove('spin', 'dance', 'finale');
    mushroom.busyUntil = 0;
    mushroom.speed = speed;
    mushroom.targetX = Math.min(mushroomMaxX(), Math.max(mushroomMinX(), x));
    mushroomFace(mushroom.targetX >= mushroom.x ? 1 : -1);
    mushroom.state = 'walk';
    mushroomEl.classList.add('walking');
    mushroomEl.classList.toggle('running', speed > mushroom.baseSpeed + 20);
    mushroomSetGif(IDLE_MUSHROOM_GIF);
  }

  function mushroomStop() {
    mushroom.state = 'idle';
    mushroomEl.classList.remove('walking', 'running');
    mushroom.speed = mushroom.baseSpeed;
    mushroom.nextThink = performance.now() + rand(1400, 4200);
  }

  function mushroomDance(ms = 2000) {
    if (mushroom.state === 'spin' || finaleRunning) return;
    mushroom.state = 'dance';
    mushroom.busyUntil = performance.now() + ms;
    mushroomEl.classList.remove('walking', 'running', 'hop', 'spin');
    mushroomEl.classList.add('dance');
    mushroomSetGif(DANCE_MUSHROOM_GIF);
    spawnMushroomParticles(6);
  }

  function mushroomSpin(ms = 1500) {
    mushroom.state = 'spin';
    mushroom.busyUntil = performance.now() + ms;
    mushroomEl.classList.remove('walking', 'running', 'hop', 'dance');
    mushroomEl.classList.add('spin');
    mushroomSetGif(IDLE_MUSHROOM_GIF);
    spawnMushroomParticles(7);
  }

  function mushroomHop() {
    if (mushroom.state === 'dance' || mushroom.state === 'spin' || finaleRunning) return;
    mushroomEl.classList.remove('hop');
    void mushroomEl.offsetWidth;
    mushroomEl.classList.add('hop');
    clearTimeout(mushroomHop._t);
    mushroomHop._t = setTimeout(() => mushroomEl.classList.remove('hop'), 600);
  }

  /* ----- Частицы ----- */
  const PARTICLE_TYPES = ['spark', 'dot', 'flake'];
  const PARTICLE_COLORS = ['#7fdcff', '#eaf6ff', '#9db8ff', '#5ac8fa', '#b6e3ff'];
  const GOLD_COLORS = ['#ffd166', '#fff3b0', '#ffb347', '#ffe08a'];

  function spawnBurst(x, y, count = 5, colors = PARTICLE_COLORS) {
    for (let i = 0; i < count; i++) {
      const el = document.createElement('span');
      const type = pick(PARTICLE_TYPES);
      const color = pick(colors);
      const size = rand(7, 13);

      el.className = `particle p-${type}`;
      el.style.width = size + 'px';
      el.style.height = size + 'px';
      el.style.background = color;
      el.style.filter = `drop-shadow(0 0 5px ${color})`;
      el.style.left = x + rand(-28, 28) + 'px';
      el.style.top = y + rand(-16, 16) + 'px';
      el.style.setProperty('--dx', rand(-80, 80) + 'px');
      el.style.setProperty('--dy', rand(-120, -45) + 'px');

      document.body.appendChild(el);
      setTimeout(() => el.remove(), 1200);
    }
  }

  function spawnMushroomParticles(count = 5, colors = PARTICLE_COLORS) {
    const rect = mushroomSprite.getBoundingClientRect();
    if (!rect.width) return;
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height * 0.28, count, colors);
  }

  /* ----- Звук ----- */
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        audioCtx = new AC();
        masterCompressor = audioCtx.createDynamicsCompressor();
        masterCompressor.threshold.value = -14;
        masterCompressor.knee.value = 18;
        masterCompressor.ratio.value = 8;
        masterCompressor.attack.value = 0.003;
        masterCompressor.release.value = 0.2;
        masterCompressor.connect(audioCtx.destination);
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  }

  /* Мягкий приятный «бульк» — чистые синусы, без вибрации */
  function mushroomSound() {
    if (!audioCtx) return;
    const t = audioCtx.currentTime;
    const dest = masterCompressor || audioCtx.destination;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(300, t + 0.16);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.42, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(t);
    osc.stop(t + 0.32);

    const osc2 = audioCtx.createOscillator();
    const gain2 = audioCtx.createGain();

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1040, t);
    osc2.frequency.exponentialRampToValueAtTime(700, t + 0.12);

    gain2.gain.setValueAtTime(0.0001, t);
    gain2.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
    gain2.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

    osc2.connect(gain2);
    gain2.connect(dest);
    osc2.start(t);
    osc2.stop(t + 0.2);
  }

  function chimeSound() {
    if (!audioCtx) return;
    const t = audioCtx.currentTime;
    const dest = masterCompressor || audioCtx.destination;

    [880, 1320, 1760].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.value = freq;

      gain.gain.setValueAtTime(0.0001, t + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.22, t + i * 0.06 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.06 + 0.5);

      osc.connect(gain);
      gain.connect(dest);

      osc.start(t + i * 0.06);
      osc.stop(t + i * 0.06 + 0.55);
    });
  }

  /* ----- Мозги гриба ----- */
  function mushroomThink(now) {
    if (mushroom.state !== 'idle' || now < mushroom.nextThink || finaleRunning) return;

    if (Math.random() < 0.35) {
      const cards = $$('.gift').filter((el) => {
        const r = el.getBoundingClientRect();
        return r.top > 90 && r.bottom < window.innerHeight - 220;
      });

      if (cards.length) {
        const card = pick(cards);
        const r = card.getBoundingClientRect();
        mushroom.peckTarget = card;
        mushroomWalkTo(r.left + r.width / 2 - mushroomWidth() / 2);
        return;
      }
    }

    mushroom.peckTarget = null;
    mushroomWalkTo(rand(mushroomMinX(), mushroomMaxX()));
  }

  let lastMushroomT = performance.now();

  function mushroomLoop(now) {
    const dt = Math.min(0.05, (now - lastMushroomT) / 1000);
    lastMushroomT = now;

    if (mushroom.busyUntil) {
      if (now >= mushroom.busyUntil && !finaleRunning) {
        if (mushroom.state === 'dance') {
          mushroomSetGif(IDLE_MUSHROOM_GIF);
        }
        mushroom.busyUntil = 0;
        mushroomEl.classList.remove('spin', 'dance');
        mushroom.state = 'idle';
        mushroom.nextThink = now + rand(700, 1800);
      }
    } else if (mushroom.state === 'walk') {
      const dx = mushroom.targetX - mushroom.x;
      const step = mushroom.speed * dt;

      if (Math.abs(dx) <= step) {
        mushroomSetX(mushroom.targetX);
        mushroomStop();

        if (mushroom.rushing) {
          mushroom.rushing = false;
          mushroomSay('Я тут! Кликай по мне!', 3200);
          mushroom.nextThink = now + 3800;
        } else if (mushroom.peckTarget) {
          const card = mushroom.peckTarget;
          mushroom.peckTarget = null;

          mushroomSay(pick(['Тут карточка!', 'Карточка спрятана тут!', 'Открой меня!']), 2200);
          card.classList.remove('shake');
          void card.offsetWidth;
          card.classList.add('shake');
          setTimeout(() => card.classList.remove('shake'), 600);
          spawnMushroomParticles(4);
        }
      } else {
        mushroomSetX(mushroom.x + Math.sign(dx) * step);
      }
    } else if (mushroom.state === 'idle') {
      mushroomThink(now);
    }

    requestAnimationFrame(mushroomLoop);
  }

    mushroomSprite.addEventListener('click', (e) => {
    e.stopPropagation();
    ensureAudio();
    mushroomSound();

    if (finaleRunning) return;

    mushroom.clicks++;

    const now = performance.now();
    mushroom.clickTimes.push(now);
    mushroom.clickTimes = mushroom.clickTimes.filter((t) => now - t < SPIN_WINDOW);

    spawnMushroomParticles(5);
    mushroomHop();

    // 1. Быстрые 3 клика — крутимся на 360° (работает всегда)
    if (mushroom.clickTimes.length >= SPIN_CLICKS) {
      mushroom.clickTimes = [];

      if (mushroom.called && !quest.loveDone) {
        mushroom.loveClicks++;
      }

      mushroomSpin(1700);
      mushroomSay(
        pick(['Кручусь-верчусь!', 'Кручусь-верчусь буквально!', '360 градусов!']),
        2200
      );

      if (mushroom.called && !quest.loveDone) updateQuest();
      return;
    }

    // 2. Пока не позвали — напоминаем
    if (!mushroom.called) {
      mushroomSay(
        pick([
          'Сначала позови меня кнопкой «Позвать гриб»!',
          'Позови меня сначала — кнопка в начале страницы!',
        ]),
        2800
      );
      return;
    }

    // 3. Признание в любви после 5 кликов
    if (!quest.loveDone) {
      mushroom.loveClicks++;

      if (mushroom.loveClicks >= LOVE_CLICKS) {
        quest.loveDone = true;
        mushroomSay('Я обожаю «Архив — творческую мастерскую»! И тебя! С Новым 2027 годом!', 5600);
        mushroomDance(3200);
        spawnMushroomParticles(10, GOLD_COLORS);

        const r = mushroomSprite.getBoundingClientRect();
        spawnFireworks(r.left + r.width / 2, r.top + r.height / 2);

        updateQuest();
        return;
      }

      updateQuest();
    }

    // 4. 12 кликов — синий грибок
    if (mushroom.clicks >= 12 && !mushroom.eggLaid) {
      mushroomDropSpore();
      return;
    }

    // 5. Обычные реакции
    if (Math.random() < 0.22) {
      mushroomDance(rand(1600, 2400));
      mushroomSay(pick(['Танцую!', 'Шурх-шурх!', 'Дискотека!']), 2200);
    } else {
      mushroomSay(pick(MUSHROOM_PHRASES), 2600);
    }
  });

  function mushroomDropSpore() {
    mushroom.eggLaid = true;
    mushroomSay('Я оставил тебе кое-что... Кликни!', 4500);
    spawnMushroomParticles(9, PARTICLE_COLORS);

    const egg = document.createElement('button');
    egg.type = 'button';
    egg.className = 'golden-egg';
    egg.setAttribute('aria-label', 'Синий гриб');
    egg.innerHTML = `
      <svg viewBox="0 0 64 72" width="52" height="58" aria-hidden="true">
        <defs>
          <linearGradient id="blueCapBtn" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#b6e3ff"/>
            <stop offset="45%" stop-color="#7fdcff"/>
            <stop offset="100%" stop-color="#4f86ff"/>
          </linearGradient>
          <linearGradient id="blueStemBtn" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f4fbff"/>
            <stop offset="100%" stop-color="#b6d8ff"/>
          </linearGradient>
        </defs>
        <ellipse cx="32" cy="66" rx="16" ry="4" fill="rgba(0,0,0,0.35)"/>
        <path d="M24 38 h16 v14 c0 6-3 10-8 10 s-8-4-8-10 V38 Z" fill="url(#blueStemBtn)" stroke="#dff4ff" stroke-width="1.8"/>
        <path d="M8 38 C8 20 18 10 32 10 s24 10 24 28 c0 3-2 5-5 5 H13 c-3 0-5-2-5-5 Z" fill="url(#blueCapBtn)" stroke="#eaf6ff" stroke-width="1.8"/>
        <circle cx="22" cy="25" r="3.5" fill="#eaf6ff" opacity="0.9"/>
        <circle cx="36" cy="19" r="2.5" fill="#eaf6ff" opacity="0.85"/>
        <circle cx="44" cy="31" r="3" fill="#eaf6ff" opacity="0.9"/>
        <circle cx="17" cy="35" r="2" fill="#eaf6ff" opacity="0.8"/>
        <path d="M18 24 c2-5 6-8 11-9" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity="0.7"/>
      </svg>
    `;

    let left = mushroom.dir > 0 ? mushroom.x - 48 : mushroom.x + mushroomWidth() + 4;
    left = Math.min(window.innerWidth - 56, Math.max(8, left));
    egg.style.left = left + 'px';

    document.body.appendChild(egg);

    egg.addEventListener('click', (ev) => {
      ev.stopPropagation();
      egg.remove();
      spawnFireworks(ev.clientX, ev.clientY);
      unlockAchievement('blue');
      openEggModal();
    });
  }

  const eggModal = $('#eggModal');

  function openEggModal() {
    eggModal.classList.add('active');
    mushroomSay('Ура! Ты нашел секретный синий гриб!', 3000);

    [0, 200, 400].forEach((d) =>
      setTimeout(() => {
        spawnFireworks(
          rand(window.innerWidth * 0.2, window.innerWidth * 0.8),
          rand(window.innerHeight * 0.2, window.innerHeight * 0.5)
        );
      }, d)
    );
  }

  function closeEggModal() { eggModal.classList.remove('active'); }

  $('#eggModalClose').addEventListener('click', closeEggModal);
  $('#eggModalOk').addEventListener('click', closeEggModal);
  eggModal.addEventListener('click', (e) => {
    if (e.target === eggModal) closeEggModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeEggModal();
  });

  callMushroomBtn.addEventListener('click', () => {
    ensureAudio();
    mushroom.called = true;
    mushroom.rushing = true;
    mushroom.peckTarget = null;

    const rect = callMushroomBtn.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const targetX = centerX - mushroomWidth() / 2;

    mushroomWalkTo(targetX, 160);
    mushroomSay('Бегу-бегу!', 2000);
    updateQuest();
    unlockAchievement('main');
  });

  mushroomSetX(window.innerWidth * 0.64);
  mushroomFace(-1);
  mushroom.state = 'idle';
  mushroom.nextThink = performance.now() + 2200;
  requestAnimationFrame(mushroomLoop);

  setTimeout(() => mushroomSay('Привет! Я гриб. Нажми на меня!', 4500), 1400);

  /* Предзагрузка гифки танца */
  const preloadDanceGif = new Image();
  preloadDanceGif.src = DANCE_MUSHROOM_GIF;

  /* =====================================================
     Спрятанные шарики
  ===================================================== */
  const hiddenBalls = $$('.hidden-ball');
  quest.ballsTotal = hiddenBalls.length;

  hiddenBalls.forEach((ball) => {
    ball.addEventListener('click', (e) => {
      e.stopPropagation();
      if (ball.classList.contains('found')) return;

      ensureAudio();
      chimeSound();

      ball.classList.add('found');
      quest.ballsFound++;

      const r = ball.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;

      spawnFireworks(cx, cy);
      spawnBurst(cx, cy, 6);

      setTimeout(() => ball.remove(), 520);
      updateQuest();
    });
  });

  /* =====================================================
     Квест: прогресс и подсказки
  ===================================================== */
  function updateQuest() {
    const totalGifts = giftsData.length;
    const totalTree = ornaments.length;
    const totalBalls = quest.ballsTotal;

    const doneGifts = quest.giftsOpened.size >= totalGifts;
    const doneTree = quest.treeDone;
    const doneBalls = quest.ballsFound >= totalBalls;
    const doneWish = quest.wishDone;
    const doneLove = quest.loveDone;

    const tasks = {
      gifts: doneGifts,
      tree: doneTree,
      balls: doneBalls,
      wish: doneWish,
      love: doneLove,
    };

    let completed = 0;

    Object.keys(tasks).forEach((k) => {
      const li = document.querySelector(`.quest-tasks li[data-task="${k}"]`);
      if (li) li.classList.toggle('done', tasks[k]);
      if (tasks[k]) completed++;
    });

    $('#questCount').textContent = `${completed} / ${TOTAL_TASKS}`;
    $('#questBarFill').style.width = `${(completed / TOTAL_TASKS) * 100}%`;

    $('#taskGiftsCount').textContent = `${quest.giftsOpened.size}/${totalGifts}`;
    $('#taskTreeCount').textContent = `${lit}/${totalTree}`;
    $('#taskBallsCount').textContent = `${quest.ballsFound}/${totalBalls}`;

    const hints = [];

    if (!doneGifts) {
      const left = totalGifts - quest.giftsOpened.size;
      hints.push(`Открой все карточки — осталось ${left}.`);
    }

    if (!doneTree) {
      const left = totalTree - lit;
      hints.push(`Зажги елку — осталось ${left} ${plural(left, ['шарик', 'шарика', 'шариков'])}.`);
    }

    if (!doneBalls) {
      const left = totalBalls - quest.ballsFound;
      hints.push(`Найди спрятанные шарики по сайту — осталось ${left}.`);
    }

    if (!doneWish) {
      hints.push('Нажми «Получить пожелание».');
    }

    if (!doneLove) {
      if (!mushroom.called) {
        hints.push('Сначала позови гриб кнопкой «Позвать гриб» в начале страницы, затем кликай по нему.');
      } else {
        const leftClicks = Math.max(0, LOVE_CLICKS - mushroom.loveClicks);
        hints.push(
          `Гриб услышал зов — кликай по нему еще ${leftClicks} ${plural(leftClicks, ['раз', 'раза', 'раз'])}.`
        );
      }
    }

    const hintsEl = $('#questHints');

    if (!hints.length) {
      hintsEl.innerHTML =
        '<div class="quest-hint done-hint">Все задания выполнены. С Новым 2027 годом! Спасибо, что ты с «Архивом — творческой мастерской»!</div>';
    } else {
      hintsEl.innerHTML = hints.map((h) => `<div class="quest-hint">${h}</div>`).join('');
    }

    if (completed === TOTAL_TASKS && !quest.allDone) {
      quest.allDone = true;
      unlockAchievement('quest');
      startFinale();
    }
  }

  updateQuest();

  /* =====================================================
     Финал: бесконечная песенка елочки, танец гриба и салюты
  ===================================================== */
  function startFinaleFireworksForever() {
    function tick() {
      if (!finaleRunning) return;

      const x = rand(window.innerWidth * 0.08, window.innerWidth * 0.92);
      const y = rand(window.innerHeight * 0.08, window.innerHeight * 0.62);
      spawnFireworks(x, y);

      if (Math.random() < 0.4) {
        setTimeout(() => {
          if (!finaleRunning) return;
          spawnFireworks(
            rand(window.innerWidth * 0.1, window.innerWidth * 0.9),
            rand(window.innerHeight * 0.1, window.innerHeight * 0.6)
          );
        }, 140);
      }

      finaleFireworksTimer = setTimeout(tick, rand(450, 900));
    }

    tick();
  }

  function startElkaLoop() {
    ensureAudio();
    stopBgMusic();

    if (elkaAudio) {
      try { elkaAudio.pause(); } catch (e) {}
      elkaAudio = null;
    }

    const audio = new Audio('./elka.mp3');
    elkaAudio = audio;
    audio.loop = false;
    audio.volume = 0.85;

    const SONG_START = 10;
    const SONG_END = 36;

    const lines = [
      { text: 'С Новым 2027 годом!', start: 0, end: 4500 },
      { text: 'Я рада, что вы подписаны на мой канал «Архив — творческая мастерская»!', start: 4500, end: 12000 },
      { text: 'Почти год я работала над каналом, и в 2026 прошла моя первая выставка!', start: 12000, end: 21000 },
      { text: 'Спасибо учителям и подписчикам, что следите за моим творчеством!', start: 21000, end: 26000 },
    ];

    const cycleLen = 26000;

    function cycleLyrics() {
      if (!finaleRunning) return;

      lines.forEach((line) => {
        setTimeout(() => {
          if (!finaleRunning) return;
          mushroomSay(line.text, line.end - line.start + 400);
        }, line.start);
      });

      clearTimeout(finaleLyricTimer);
      finaleLyricTimer = setTimeout(cycleLyrics, cycleLen);
    }

    function seekToSongStart() {
      try {
        audio.currentTime = SONG_START;
      } catch (e) {}
    }

    audio.addEventListener('loadedmetadata', seekToSongStart, { once: true });
    audio.addEventListener('canplay', seekToSongStart, { once: true });

    audio.addEventListener('timeupdate', () => {
      if (!finaleRunning) return;
      if (audio.currentTime >= SONG_END || audio.currentTime < SONG_START - 0.5) {
        try {
          audio.currentTime = SONG_START;
        } catch (e) {}
      }
    });

    audio.addEventListener('ended', () => {
      if (!finaleRunning) return;
      seekToSongStart();
      audio.play().catch(() => {});
    });

    audio.load();

    const playNow = () => {
      seekToSongStart();
      audio.play().then(() => {
        cycleLyrics();
      }).catch(() => {
        setTimeout(() => {
          if (!finaleRunning) return;
          seekToSongStart();
          audio.play().then(() => cycleLyrics()).catch(() => {});
        }, 400);
      });
    };

    playNow();

    audio.addEventListener('error', () => {
      cycleLyrics();
    });
  }

  function startFinale() {
    if (finaleRunning) return;
    finaleRunning = true;

    ensureAudio();
    userMuted = false;
    updateMusicIcon();

    stopBgMusic();

    mushroom.called = true;
    mushroom.rushing = false;
    mushroom.peckTarget = null;

    mushroomEl.classList.remove('walking', 'running', 'hop', 'spin');
    mushroomEl.classList.add('dance', 'finale');
    mushroomSetGif(DANCE_MUSHROOM_GIF);

    mushroom.state = 'dance';
    mushroom.busyUntil = performance.now() + 1e9;
    mushroom.nextThink = mushroom.busyUntil;

    startElkaLoop();
    startFinaleFireworksForever();
  }

  /* =====================================================
     Ресайз
  ===================================================== */
  window.addEventListener('resize', () => {
    initSnow();
    initFx();
    mushroomSetX(mushroom.x);
  });
})();
