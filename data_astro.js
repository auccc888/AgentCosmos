    const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
    if (tg) {
      tg.ready();
      tg.expand();
      if (typeof tg.disableVerticalSwipes === 'function') tg.disableVerticalSwipes();
      if (typeof tg.enableClosingConfirmation === 'function') tg.enableClosingConfirmation();
    }

    const APP_VERSION = '5.31.21';
    const LAST_UPDATED_AT = '12.12.2026 13:12';
    { const _vb = document.getElementById('appVersionBadge'); if (_vb) _vb.textContent = 'v' + APP_VERSION; }

    // Вставь сюда свой Block ID с partner.adsgram.ai (например '1234'), чтобы включить реальную рекламу:
    const ADSGRAM_BLOCK_ID = '64685';

    let _adBusy = false;
    const MAX_ADS_PER_DAY = 5;
    const AD_COOLDOWN_SEC = 300;
    function getAdDayKey() {
      const d = new Date();
      return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    }
    function getAdLimitState() {
      const today = getAdDayKey();
      const savedDay = localStorage.getItem('ss_ad_day') || '';
      const count = savedDay === today ? Number(localStorage.getItem('ss_ad_count') || '0') : 0;
      const lastTs = Number(localStorage.getItem('ss_ad_last_ts') || '0');
      const cdLeft = Math.max(0, AD_COOLDOWN_SEC - Math.floor((Date.now() - lastTs) / 1000));
      const remaining = Math.max(0, MAX_ADS_PER_DAY - count);
      return { today, count, remaining, cdLeft, canWatch: remaining > 0 && cdLeft === 0 };
    }
    function recordAdWatched() {
      const st = getAdLimitState();
      localStorage.setItem('ss_ad_day', st.today);
      localStorage.setItem('ss_ad_count', String(st.count + 1));
      localStorage.setItem('ss_ad_last_ts', String(Date.now()));
    }
    function fmtAdCd(sec) {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${m}:${String(s).padStart(2, '0')}`;
    }
    function isRewardAdReady() {
      return Boolean(ADSGRAM_BLOCK_ID && String(ADSGRAM_BLOCK_ID).trim()) || isOwnerAdmin();
    }
    function showRewardedAd(onReward) {
      if (_adBusy) return;
      const st = getAdLimitState();
      if (st.remaining <= 0) {
        showToast('📅 Лимит: 5 реклам в день исчерпано (приходи завтра)');
        return;
      }
      if (st.cdLeft > 0) {
        showToast(`⏳ Перезарядка рекламы: ${fmtAdCd(st.cdLeft)}`);
        return;
      }
      const finishSuccess = () => {
        recordAdWatched();
        onReward();
      };
      if (ADSGRAM_BLOCK_ID && String(ADSGRAM_BLOCK_ID).trim() && window.Adsgram) {
        _adBusy = true;
        try {
          const AdController = window.Adsgram.init({ blockId: String(ADSGRAM_BLOCK_ID).trim() });
          AdController.show().then((result) => {
            _adBusy = false;
            if (result && result.done) finishSuccess();
            else showToast('ℹ️ Досмотри ролик до конца, чтобы получить награду');
          }).catch(() => {
            _adBusy = false;
            showToast('⏳ Реклама сейчас недоступна, попробуй чуть позже');
          });
        } catch {
          _adBusy = false;
          showToast('⏳ Реклама сейчас недоступна');
        }
        return;
      }
      if (isOwnerAdmin()) {
        _adBusy = true;
        showToast('🎬 Тест-реклама (впиши ADSGRAM_BLOCK_ID с partner.adsgram.ai)...');
        setTimeout(() => {
          _adBusy = false;
          finishSuccess();
        }, 1500);
        return;
      }
      showToast('⏳ Реклама скоро будет доступна');
    }
    function isOwnerAdmin() {
      const u = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
      if (u && (u.username || '').toLowerCase() === 'agentikss') return true;
      // Allow local Acode / localhost preview only, never on public https://
      if (!u && (location.protocol === 'file:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) return true;
      return false;
    }

    // Real Telescope Specs (D = aperture mm, F = focal length mm)
    const TRIPODS = [
      { id: 'tripod_light', tier: 1, cost: 0, minAlt: 6, maxAlt: 82, full360: false,
        name: { ru: 'Лёгкий фотоштатив LT-1', ua: 'Легкий фотоштатив LT-1', en: 'Light Tripod LT-1' },
        desc: { ru: 'Для лёгких труб (Tier 1) • Угол Alt 6°–82°', ua: 'Для легких труб (Tier 1) • Кут Alt 6°–82°', en: 'For light scopes (Tier 1) • Alt 6°–82°' } },
      { id: 'tripod_az2', tier: 2, cost: 420, minAlt: 4, maxAlt: 85, full360: false,
        name: { ru: 'Штатив AZ-2 Стандарт', ua: 'Штатив AZ-2 Стандарт', en: 'AZ-2 Standard Tripod' },
        desc: { ru: 'Держит рефракторы до Tier 2 • Угол Alt 4°–85°', ua: 'Тримає рефрактори до Tier 2 • Кут Alt 4°–85°', en: 'Supports up to Tier 2 • Alt 4°–85°' } },
      { id: 'tripod_eq3', tier: 3, cost: 1500, minAlt: 2, maxAlt: 88, full360: false,
        name: { ru: 'Штатив EQ-3 Металл', ua: 'Штатив EQ-3 Метал', en: 'EQ-3 Steel Mount' },
        desc: { ru: 'Стальные ноги с противовесом до Tier 3 • Alt 2°–88°', ua: 'Сталеві ноги з противагою до Tier 3 • Alt 2°–88°', en: 'Steel legs & counterweight up to Tier 3 • Alt 2°–88°' } },
      { id: 'tripod_heq5', tier: 4, cost: 4800, minAlt: 0, maxAlt: 88, full360: false,
        name: { ru: 'Усиленный штатив HEQ-5 Pro', ua: 'Посилений штатив HEQ-5 Pro', en: 'HEQ-5 Pro Heavy Tripod' },
        desc: { ru: 'Тяжёлая монтировка до Tier 4 (Максутов / Добсон 250) • Alt 0°–88°', ua: 'Важка монтировка до Tier 4 • Alt 0°–88°', en: 'Heavy-duty mount up to Tier 4 • Alt 0°–88°' } },
      { id: 'tripod_eq6', tier: 5, cost: 14500, minAlt: -5, maxAlt: 89, full360: false,
        name: { ru: 'Обсерваторная колонна EQ-6R', ua: 'Обсерваторна колона EQ-6R', en: 'EQ-6R Observatory Pier' },
        desc: { ru: 'Мощная колонна для астрографов Tier 5 • Alt -5°–89°', ua: 'Потужна колона для астрографів Tier 5 • Alt -5°–89°', en: 'Observatory pier up to Tier 5 • Alt -5°–89°' } },
      { id: 'tripod_omni360', tier: 6, cost: 36000, minAlt: 0, maxAlt: 360, full360: true,
        name: { ru: 'Экваториальный штатив EQ-360° Pro', ua: 'Екваторіальний штатив EQ-360° Pro', en: 'EQ-360° Pro Equatorial Mount' },
        desc: { ru: 'Для всех телескопов (Tier 6) • Полное вращение 360° по горизонтали И вертикали!', ua: 'Для всіх телескопів (Tier 6) • Повне обертання 360° горизонтально і вертикально!', en: 'All telescopes (Tier 6) • Full 360° horizontal & vertical rotation!' } }
    ];
    const TELESCOPES = [
      { id: 'binoc', aperture: 50, focal: 300, cost: 0, tier: 1,
        name: { ru: 'Труба 50/300', ua: 'Труба 50/300', en: 'Scope 50/300' },
        desc: { ru: 'D=50мм • F=300мм • Базовая оптика для Луны', ua: 'D=50мм • F=300мм • Базова оптика для Місяця', en: 'D=50mm • F=300mm • Starter Moon optics' } },
      { id: 'f30070m', aperture: 70, focal: 300, cost: 260, tier: 1,
        name: { ru: 'F30070M (70/300)', ua: 'F30070M (70/300)', en: 'F30070M (70/300)' },
        desc: { ru: 'D=70мм • F=300мм • Компактный светосильный рефрактор', ua: 'D=70мм • F=300мм • Компактний світлосильний рефрактор', en: 'D=70mm • F=300mm • Compact wide-field refractor' } },
      { id: 'ref70', aperture: 70, focal: 700, cost: 550, tier: 2,
        name: { ru: 'Рефрактор 70/700', ua: 'Рефрактор 70/700', en: 'Refractor 70/700' },
        desc: { ru: 'D=70мм • F=700мм • Чёткие кратеры Луны, Марс и Венера', ua: 'D=70мм • F=700мм • Чіткі кратери Місяця, Марс і Венера', en: 'D=70mm • F=700mm • Crisp Moon craters, Mars & Venus' } },
      { id: 'ref90', aperture: 90, focal: 900, cost: 1100, tier: 2,
        name: { ru: 'Рефрактор 90/900 EQ2', ua: 'Рефрактор 90/900 EQ2', en: 'Refractor 90/900 EQ2' },
        desc: { ru: 'D=90мм • F=900мм • Контрастный ахромат на экваториальной монтировке', ua: 'D=90мм • F=900мм • Контрастний ахромат на екваторіальній монтировці', en: 'D=90mm • F=900mm • High-contrast EQ2 achromat' } },
      { id: 'newt130', aperture: 130, focal: 650, cost: 2200, tier: 3,
        name: { ru: 'Ньютон 130/650', ua: 'Ньютон 130/650', en: 'Newtonian 130/650' },
        desc: { ru: 'D=130мм • F=650мм • Зеркальный телескоп для планет и туманностей', ua: 'D=130мм • F=650мм • Дзеркальний телескоп для планет і туманностей', en: 'D=130mm • F=650mm • Mirror reflector for planets & nebulae' } },
      { id: 'newt150', aperture: 150, focal: 750, cost: 3800, tier: 3,
        name: { ru: 'Ньютон 150/750 EQ3', ua: 'Ньютон 150/750 EQ3', en: 'Newtonian 150/750 EQ3' },
        desc: { ru: 'D=150мм • F=750мм • Кольца Сатурна и спутники Юпитера', ua: 'D=150мм • F=750мм • Кільця Сатурна та супутники Юпітера', en: 'D=150mm • F=750mm • Saturn rings & Jupiter moons' } },
      { id: 'mak127', aperture: 127, focal: 1500, cost: 6200, tier: 4,
        name: { ru: 'Максутов 127/1500', ua: 'Максутов 127/1500', en: 'Maksutov 127/1500' },
        desc: { ru: 'D=127мм • F=1500мм • Планетный телескоп с огромным фокусом', ua: 'D=127мм • F=1500мм • Планетний телескоп з великим фокусом', en: 'D=127mm • F=1500mm • Long-focus planetary killer' } },
      { id: 'dob250', aperture: 250, focal: 1200, cost: 10500, tier: 4,
        name: { ru: 'Добсон 250/1200', ua: 'Добсон 250/1200', en: 'Dobsonian 250/1200' },
        desc: { ru: 'D=250мм • F=1200мм • Туманности, Уран, Нептун и галактики', ua: 'D=250мм • F=1200мм • Туманності, Уран, Нептун і галактики', en: 'D=250mm • F=1200mm • Deep sky, Uranus & Neptune' } },
      { id: 'astro350', aperture: 350, focal: 1600, cost: 19500, tier: 5,
        name: { ru: 'Астрограф 350/1600', ua: 'Астрограф 350/1600', en: 'Astrograph 350/1600' },
        desc: { ru: 'D=350мм • F=1600мм • Максимальная детализация Плутона и туманностей', ua: 'D=350мм • F=1600мм • Максимальна деталізація Плутона і туманностей', en: 'D=350mm • F=1600mm • Extreme deep-sky & Pluto detail' } },
      { id: 'rc500', aperture: 500, focal: 4000, cost: 34000, tier: 5,
        name: { ru: 'Ричи-Кретьен 500/4000', ua: 'Річі-Кретьєн 500/4000', en: 'Ritchey-Chretien 500/4000' },
        desc: { ru: 'D=500мм • F=4000мм • Обсерваторный гигант для сверхдальнего космоса', ua: 'D=500мм • F=4000мм • Обсерваторний гігант для далекого космосу', en: 'D=500mm • F=4000mm • Observatory-grade giant telescope' } },
      { id: 'dob600', aperture: 600, focal: 3000, cost: 48000, tier: 6,
        name: { ru: 'Добсон 600/3000 Ultra', ua: 'Добсон 600/3000 Ultra', en: 'Dobsonian 600/3000 Ultra' },
        desc: { ru: 'D=600мм • F=3000мм • Сверхсветосильный рефлектор для Эриды и глубокого космоса', ua: 'D=600мм • F=3000мм • Надсвітлосильний рефлектор для Еріди', en: 'D=600mm • F=3000mm • Massive light-bucket for Eris & deep sky' } },
      { id: 'rc800', aperture: 800, focal: 6400, cost: 115000, tier: 6,
        name: { ru: 'Ричи-Кретьен 800/6400 Pro', ua: 'Річі-Кретьєн 800/6400 Pro', en: 'Ritchey-Chretien 800/6400 Pro' },
        desc: { ru: 'D=800мм • F=6400мм • Флагманский телескоп профессиональной обсерватории', ua: 'D=800мм • F=6400мм • Флагманський телескоп обсерваторії', en: 'D=800mm • F=6400mm • Flagship observatory-class flagship' } },
      { id: 'admin_hyper', aperture: 4000, focal: 30000, cost: 0, tier: 6, adminOnly: true,
        name: { ru: 'Гипер-телескоп ELT 4000/30000 [Admin]', ua: 'Гіпер-телескоп ELT 4000/30000 [Admin]', en: 'ELT 4000/30000 Hyper-Scope [Admin]' },
        desc: { ru: 'D=4000мм • F=30000мм • Экстремальный зум >50 000x (только для владельца)', ua: 'D=4000мм • F=30000мм • Екстремальний зум >50 000x (тільки для власника)', en: 'D=4000mm • F=30000mm • Extreme >50,000x zoom (Owner only)' } }
    ];
    const EYEPIECES = [
      { id: 'ep500', focal: 500, cost: 0, label: '500mm', fovMult: 17.5, minTier: 6, adminOnly: true },
      { id: 'ep450', focal: 450, cost: 0, label: '450mm', fovMult: 15.8, minTier: 6, adminOnly: true },
      { id: 'ep400', focal: 400, cost: 0, label: '400mm', fovMult: 14.0, minTier: 6, adminOnly: true },
      { id: 'ep300', focal: 300, cost: 0, label: '300mm', fovMult: 10.5, minTier: 6, adminOnly: true },
      { id: 'ep250', focal: 250, cost: 0, label: '250mm', fovMult: 8.8, minTier: 6, adminOnly: true },
      { id: 'ep200', focal: 200, cost: 0, label: '200mm', fovMult: 7.2, minTier: 6, adminOnly: true },
      { id: 'ep150', focal: 150, cost: 2300, label: '150mm', fovMult: 5.5, minTier: 6 },
      { id: 'ep140', focal: 140, cost: 1950, label: '140mm', fovMult: 5.1, minTier: 6 },
      { id: 'ep130', focal: 130, cost: 1650, label: '130mm', fovMult: 4.8, minTier: 6 },
      { id: 'ep120', focal: 120, cost: 1350, label: '120mm', fovMult: 4.4, minTier: 6 },
      { id: 'ep110', focal: 110, cost: 1100, label: '110mm', fovMult: 4.0, minTier: 6 },
      { id: 'ep100', focal: 100, cost: 850, label: '100mm', fovMult: 3.7, minTier: 5 },
      { id: 'ep90', focal: 90, cost: 680, label: '90mm', fovMult: 3.3, minTier: 5 },
      { id: 'ep80', focal: 80, cost: 540, label: '80mm', fovMult: 2.9, minTier: 5 },
      { id: 'ep70', focal: 70, cost: 420, label: '70mm', fovMult: 2.6, minTier: 5 },
      { id: 'ep60', focal: 60, cost: 240, label: '60mm', fovMult: 2.2 },
      { id: 'ep50', focal: 50, cost: 190, label: '50mm', fovMult: 1.8 },
      { id: 'ep40', focal: 40, cost: 150, label: '40mm', fovMult: 1.5 },
      { id: 'ep25', focal: 25, cost: 0, label: '25mm', fovMult: 1.0 },
      { id: 'ep10', focal: 10, cost: 320, label: '10mm', fovMult: 0.45 },
      { id: 'ep6', focal: 6, cost: 700, label: '6mm', fovMult: 0.30 },
      { id: 'ep4', focal: 4, cost: 1300, label: '4mm', fovMult: 0.20 },
      { id: 'ep3', focal: 3, cost: 2400, label: '3mm', fovMult: 0.15 },
      { id: 'ep2', focal: 2, cost: 4800, label: '2mm', fovMult: 0.10 },
      { id: 'ep1', focal: 1, cost: 9500, label: '1mm', fovMult: 0.05 },
      { id: 'ep05', focal: 0.5, cost: 18000, label: '0.5mm', fovMult: 0.025 },
      { id: 'barlow2', isBarlow: true, factor: 2, cost: 900, label: '2x Barlow' },
      { id: 'barlow3', isBarlow: true, factor: 3, cost: 2800, label: '3x Barlow' },
      { id: 'barlow5', isBarlow: true, factor: 5, cost: 7500, label: '5x Barlow' },
      { id: 'barlow7', isBarlow: true, factor: 7, cost: 24000, label: '7x Barlow' },
      { id: 'barlow10', isBarlow: true, factor: 10, cost: 55000, label: '10x Barlow' },
      { id: 'uhc', isFilter: true, cost: 2400, label: 'UHC Filter' },
      { id: 'videocam', isGear: true, cost: 5800, label: '📹 Видео-окуляр (CMOS)', desc: 'Камера вместо окуляра + провод к ноутбуку, +45% ✨ за кадр' },
      { id: 'laptop', isGear: true, cost: 3600, label: '💻 Полевой ноутбук + 12V АКБ', desc: 'Столик с ноутбуком, провода питания и автотрекинг неба' },
      { id: 'goto_mount', isGear: true, cost: 7200, label: '🎯 Автонаводка GoTo (моторы)', desc: 'Моторизованная наводка на любой объект + пульт и кабели' },
      { id: 'autofocus', isGear: true, cost: 9800, label: '⚡ Автофокус (EAF-мотор)', desc: 'Автоматически настраивает 100% резкость при наведении на объект и смене окуляра без лишних нажатий' }
    ];

    const LOCATIONS = [
      { id: 'meadow', cost: 0, bonus: 1.0, skyTint: 0x02050e, fogDensity: 0.012,
        name: { ru: 'Ночная поляна', ua: 'Нічна галявина', en: 'Night Meadow' },
        desc: { ru: 'Тихая поляна за городом под открытым небом', ua: 'Тиха галявина за містом просто неба', en: 'Quiet country clearing with wooden deck' } },
      { id: 'balcony', cost: 400, bonus: 0.95, skyTint: 0x0d090b, fogDensity: 0.018,
        name: { ru: 'Балкон в городе', ua: 'Балкон у місті', en: 'City Balcony' },
        desc: { ru: 'Городские огни и засветка горизонта, но удобно наблюдать', ua: 'Міські вогні та засвітка горизонту', en: 'Urban skyline with sodium horizon glow' } },
      { id: 'mountain', cost: 3200, bonus: 1.25, skyTint: 0x010308, fogDensity: 0.006,
        name: { ru: 'Горная обсерватория', ua: 'Гірська обсерваторія', en: 'Mountain Observatory' },
        desc: { ru: 'Альпийское плато, чистейший Млечный Путь и +25% ✨', ua: 'Альпійське плато, чистий Чумацький Шлях і +25% ✨', en: 'Alpine Bortle-1 sky with +25% ✨ bonus' } },
      { id: 'orbit', cost: 12000, bonus: 1.60, skyTint: 0x000105, fogDensity: 0.0,
        name: { ru: 'Орбита «Джеймс Уэбб»', ua: 'Орбіта «Джеймс Вебб»', en: 'JWST Orbit' },
        desc: { ru: 'Точка Лагранжа L2 (1.5 млн км от Земли), без атмосферы и +60% ✨', ua: 'Точка Лагранжа L2 (1.5 млн км від Землі), без атмосфери і +60% ✨', en: 'Sun–Earth L2 point (1.5M km away), zero atmosphere & +60% ✨' } }
    ];

    const RARE_EVENTS_TEMPLATES = [
      { id: 'comet', reward: 450, idealFocus: 78, durMs: 75000, azSpeed: 0.08, altSpeed: 0.03, color: 0x38bdf8, radius: 0.045,
        name: { ru: 'Комета C/2026', ua: 'Комета C/2026', en: 'Comet C/2026' },
        fact: { ru: 'Редкая комета с яркой изумрудной комой и газовым хвостом.', ua: 'Рідкісна комета з яскравою комою і газовим хвостом.', en: 'Rare comet with glowing coma and ion tail.' } },
      { id: 'iss', reward: 350, idealFocus: 62, durMs: 50000, azSpeed: 0.35, altSpeed: 0.08, color: 0xfef08a, radius: 0.025,
        name: { ru: 'МКС (Орбитальная станция)', ua: 'МКС (Орбітальна станція)', en: 'ISS (Space Station)' },
        fact: { ru: 'Международная космическая станция на высоте 408 км.', ua: 'Міжнародна космічна станція на висоті 408 км.', en: 'International Space Station at 408 km altitude.' } },
      { id: 'supernova', reward: 600, idealFocus: 88, durMs: 65000, azSpeed: 0.0, altSpeed: 0.0, color: 0xe0f2fe, radius: 0.040,
        name: { ru: 'Сверхновая SN 2026', ua: 'Наднова SN 2026', en: 'Supernova SN 2026' },
        fact: { ru: 'Вспышка далёкой сверхновой звезды с дифракционными лучами.', ua: 'Спалах далекої наднової зірки.', en: 'Brilliant exploding star with diffraction spikes.' } }
    ];

    // Realistic angular sizes at dist=180: at 25mm wide view planets look like bright pinpoint stars!
    // Only zooming with 10mm / 4mm / 2x Barlow reveals discs, rings, and moons.
    const CELESTIAL_OBJECTS = [
      { id: 'moon', ra: 55.0, dec: 22.05, az: 18, alt: 32, reqTier: 1, idealFocus: 42, reward: 80, color: 0xe2e8f0, radius: 0.78,
        name: { ru: 'Луна', ua: 'Місяць', en: 'The Moon' },
        fact: { ru: 'Единственный спутник Земли (384 400 км).', ua: 'Єдиний супутник Землі (384 400 км).', en: 'Earth’s only natural satellite (384,400 km).' } },
      { id: 'venus', ra: 12.0, dec: 3.65, az: -14, alt: 22, reqTier: 1, idealFocus: 49, reward: 115, color: 0xfef3c7, radius: 0.018,
        name: { ru: 'Венера', ua: 'Венера', en: 'Venus' },
        fact: { ru: 'Ярчайшая планета — в телескоп отлично видны её серпы и фазы.', ua: 'Найяскравіша планета — у телескоп добре видно її серпи та фази.', en: 'Brightest planet — shows clear phases like the Moon.' } },
      { id: 'mercury', ra: 24.0, dec: 11.0, az: -24, alt: 14, reqTier: 2, idealFocus: 54, reward: 150, color: 0xcbd5e1, radius: 0.011,
        name: { ru: 'Меркурий', ua: 'Меркурій', en: 'Mercury' },
        fact: { ru: 'Ближайшая к Солнцу планета с кратерами и быстрой сменой фаз.', ua: 'Найближча до Сонця планета з кратерами та швидкою зміною фаз.', en: 'Closest planet to the Sun with craters and rapid phases.' } },
      { id: 'mars', ra: 96.0, dec: 24.53, az: -38, alt: 28, reqTier: 2, idealFocus: 58, reward: 165, color: 0xf87171, radius: 0.017,
        name: { ru: 'Марс', ua: 'Марс', en: 'Mars' },
        fact: { ru: 'Красная планета с полярными шапками и тёмными плато.', ua: 'Червона планета з полярними шапками та темними плато.', en: 'The Red Planet with polar ice caps and dark plains.' } },
      { id: 'jupiter', ra: 76.0, dec: 22.02, az: 48, alt: 44, reqTier: 3, idealFocus: 68, reward: 290, color: 0xfdba74, radius: 0.020, hasMoons: true,
        name: { ru: 'Юпитер', ua: 'Юпітер', en: 'Jupiter' },
        fact: { ru: 'Крупнейшая планета с облачными поясами и 4 спутниками Галилея.', ua: 'Найбільша планета з хмарними поясами та 4 супутниками Галілея.', en: 'Largest planet with cloud belts and 4 Galilean moons.' } },
      { id: 'saturn', ra: 4.0, dec: -0.47, az: -55, alt: 48, reqTier: 3, idealFocus: 74, reward: 380, color: 0xfde047, radius: 0.010, hasRings: true,
        name: { ru: 'Сатурн', ua: 'Сатурн', en: 'Saturn' },
        fact: { ru: 'В 25мм — золотистая звёздочка, в 10мм/4мм видны кольца и щель Кассини.', ua: 'У 25мм — золотиста зірочка, у 10мм/4мм видно кільця та щілину Кассіні.', en: 'Golden star at 25mm; icy rings & Cassini Division at 10mm/4mm.' } },
      { id: 'uranus', ra: 49.0, dec: 18.52, az: 32, alt: 54, reqTier: 4, idealFocus: 79, reward: 520, color: 0x67e8f9, radius: 0.0105,
        name: { ru: 'Уран', ua: 'Уран', en: 'Uranus' },
        fact: { ru: 'Ледяной гигант бирюзового цвета, вращающийся «на боку».', ua: 'Крижаний гігант бірюзового кольору, що обертається «на боці».', en: 'Pale cyan ice giant tilted sideways on its axis.' } },
      { id: 'neptune', ra: 356.0, dec: -3.03, az: -42, alt: 58, reqTier: 4, idealFocus: 83, reward: 620, color: 0x3b82f6, radius: 0.0075,
        name: { ru: 'Нептун', ua: 'Нептун', en: 'Neptune' },
        fact: { ru: 'Самая далёкая крупная планета с глубоким синим цветом и штормами.', ua: 'Найдальша велика планета з глибоким синім кольором і штормами.', en: 'Deep-blue ice giant with supersonic winds.' } },
      { id: 'earth_l2', isL2Only: true, az: 0, alt: 0, reqTier: 1, idealFocus: 72, reward: 400, color: 0x38bdf8, radius: 0.04,
        name: { ru: '🌍 Земля (вид с L2)', ua: '🌍 Земля (вид з L2)', en: '🌍 Earth (from L2)' },
        fact: { ru: 'Родная планета в 1.5 млн км от телескопа «Джеймс Уэбб» в точке Лагранжа L2.', ua: 'Рідна планета за 1.5 млн км від телескопа «Джеймс Вебб» у точці L2.', en: 'Home planet seen from JWST 1.5 million km away at Lagrange point L2.' } },
      { id: 'iss', isISS: true, ra: 45.0, dec: 28.0, az: 20, alt: 42, reqTier: 2, idealFocus: 62, reward: 350, color: 0xfef08a, radius: 0.015,
        name: { ru: 'МКС (ISS)', ua: 'МКС (ISS)', en: 'ISS Space Station' },
        fact: { ru: 'Международная космическая станция на высоте ~420 км — на большом увеличении видны солнечные батареи.', ua: 'Міжнародна космічна станція на висоті ~420 км.', en: 'International Space Station orbiting at ~420 km with visible solar arrays.' } },
      { id: 'comet', isComet: true, ra: 68.5, dec: 31.2, az: -28, alt: 46, reqTier: 2, idealFocus: 66, reward: 420, color: 0x5eead4, radius: 0.024,
        name: { ru: 'Комета C/2026 A1', ua: 'Комета C/2026 A1', en: 'Comet C/2026 A1' },
        fact: { ru: 'Яркая комета с зелёной комой, пылевым и голубым ионным хвостом, направленным от Солнца.', ua: 'Яскрава комета з подвійним хвостом, спрямованим від Сонця.', en: 'Bright comet with green coma, dust tail and blue ion tail pointing away from the Sun.' } },
      { id: 'pluto', ra: 344.0, dec: 1.69, az: 64, alt: 50, reqTier: 5, idealFocus: 89, reward: 1100, color: 0xd6d3d1, radius: 0.0115,
        name: { ru: 'Плутон', ua: 'Плутон', en: 'Pluto' },
        fact: { ru: 'Карликовая планета пояса Койпера со светлым ледяным «сердцем» Томбо.', ua: 'Карликова планета поясу Койпера зі світлим крижаним «серцем» Томбо.', en: 'Kuiper belt dwarf planet with the bright Tombaugh Regio heart.' } },
      { id: 'orion', ra: 83.82, dec: -5.39, az: 6, alt: 62, reqTier: 4, idealFocus: 85, reward: 650, color: 0xc084fc, radius: 0.55, isNebula: true,
        name: { ru: 'Туманность Ориона (M42)', ua: 'Туманність Оріона (M42)', en: 'Orion Nebula (M42)' },
        fact: { ru: 'Дымчатое облако в 1 344 св. годах от Земли.', ua: 'Димчаста хмара за 1 344 св. роки від Землі.', en: 'Glowing gas cloud 1,344 light-years away.' } },
      { id: 'andromeda', ra: 10.68, dec: 41.27, az: -78, alt: 64, reqTier: 4, idealFocus: 90, reward: 900, color: 0x93c5fd, radius: 0.65, isGalaxy: true,
        name: { ru: 'Галактика Андромеды (M31)', ua: 'Галактика Андромеди (M31)', en: 'Andromeda Galaxy (M31)' },
        fact: { ru: 'Спиральная галактика в 2.5 млн световых лет.', ua: 'Спіральна галактика за 2.5 млн світлових років.', en: 'Spiral galaxy 2.5 million light-years away.' } },
      { id: 'whirlpool', ra: 202.47, dec: 47.20, az: 112, alt: 66, reqTier: 4, idealFocus: 88, reward: 950, color: 0xf472b6, radius: 0.42, isGalaxy: true,
        name: { ru: 'Галактика Водоворот (M51)', ua: 'Галактика Вир (M51)', en: 'Whirlpool Galaxy (M51)' },
        fact: { ru: 'Спиральная галактика с двумя чёткими рукавами и спутником NGC 5195 на расстоянии 23 млн св. лет.', ua: 'Спіральна галактика з двома рукавами та супутником NGC 5195 за 23 млн св. років.', en: 'Grand-design spiral galaxy interacting with companion NGC 5195, 23M light-years away.' } },
      { id: 'sombrero', ra: 189.99, dec: -11.62, az: 124, alt: 32, reqTier: 4, idealFocus: 91, reward: 1050, color: 0xfde68a, radius: 0.40, isGalaxy: true,
        name: { ru: 'Галактика Сомбреро (M104)', ua: 'Галактика Сомбреро (M104)', en: 'Sombrero Galaxy (M104)' },
        fact: { ru: 'Галактика в Деве с гигантским светящимся балджем и чётким тёмным пылевым кольцом.', ua: 'Галактика в Діві з яскравим балджем та чітким темним пиловим кільцем.', en: 'Edge-on galaxy in Virgo with a massive luminous bulge and dark equatorial dust lane.' } },
      { id: 'ring_neb', ra: 283.40, dec: 33.03, az: 74, alt: 58, reqTier: 3, idealFocus: 82, reward: 580, color: 0x38bdf8, radius: 0.26, isNebula: true,
        name: { ru: 'Туманность Кольцо (M57)', ua: 'Туманність Кільце (M57)', en: 'Ring Nebula (M57)' },
        fact: { ru: 'Планетарная туманность в Лире с бирюзовым центром O-III, алым краем и белым карликом внутри.', ua: 'Планетарна туманність у Лірі з бірюзовим центром, багряним краєм і білим карликом.', en: 'Planetary nebula in Lyra with cyan O-III interior, crimson H-alpha rim, and central white dwarf.' } },
      { id: 'crab', ra: 83.63, dec: 22.01, az: -12, alt: 56, reqTier: 4, idealFocus: 87, reward: 780, color: 0xfb7185, radius: 0.34, isNebula: true,
        name: { ru: 'Крабовидная туманность (M1)', ua: 'Крабоподібна туманність (M1)', en: 'Crab Nebula (M1)' },
        fact: { ru: 'Остаток сверхновой 1054 года с сетью красных волокон и голубым пульсаром в центре.', ua: 'Залишок наднової 1054 року з мережею волокон і блакитним пульсаром у центрі.', en: 'Remnant of the 1054 AD supernova with tangled filaments and a central pulsar wind.' } },
      { id: 'horsehead', ra: 85.25, dec: -2.46, az: 4, alt: 40, reqTier: 5, idealFocus: 93, reward: 1180, color: 0xf43f5e, radius: 0.44, isNebula: true,
        name: { ru: 'Конская Голова (IC 434)', ua: 'Кінська Голова (IC 434)', en: 'Horsehead Nebula (IC 434)' },
        fact: { ru: 'Знаменитое тёмное пылевое облако Барнард 33 на фоне алого водородного занавеса в Орионе.', ua: 'Знаменита темна пилова хмара Барнард 33 на тлі багряної водородної завіси.', en: 'Iconic dark Barnard 33 dust silhouette rising before the crimson H-alpha curtain in Orion.' } },
      { id: 'ceres', ra: 34.0, dec: 6.63, az: -118, alt: 46, reqTier: 3, idealFocus: 72, reward: 480, color: 0x9ca3af, radius: 0.0085,
        name: { ru: 'Церера', ua: 'Церера', en: 'Ceres' },
        fact: { ru: 'Крупнейшая карликовая планета пояса астероидов с яркими соляными пятнами Оккатора.', ua: 'Найбільша карликова планета поясу астероїдів із яскравими плямами Оккатора.', en: 'Largest dwarf planet in the asteroid belt with bright Occator salt spots.' } },
      { id: 'haumea', ra: 112.0, dec: 37.9, az: 134, alt: 56, reqTier: 5, idealFocus: 91, reward: 1250, color: 0xf1f5f9, radius: 0.009, hasMoons: true,
        name: { ru: 'Хаумеа', ua: 'Хаумеа', en: 'Haumea' },
        fact: { ru: 'Быстро вращающаяся вытянутая карликовая планета-эллипсоид с ледяным кольцом.', ua: 'Швидко обертова витягнута карликова планета з крижаним кільцем.', en: 'Fast-spinning ellipsoid dwarf planet with a faint icy ring.' } },
      { id: 'makemake', ra: 126.0, dec: 38.33, az: -144, alt: 52, reqTier: 5, idealFocus: 92, reward: 1300, color: 0xd97706, radius: 0.0085,
        name: { ru: 'Макемаке', ua: 'Макемаке', en: 'Makemake' },
        fact: { ru: 'Красновато-коричневая карликовая планета пояса Койпера, покрытая метановым льдом.', ua: 'Червонувато-коричнева карликова планета поясу Койпера.', en: 'Reddish-brown Kuiper belt dwarf planet coated in methane ice.' } },
      { id: 'eris', ra: 26.0, dec: -3.5, az: 166, alt: 61, reqTier: 6, idealFocus: 94, reward: 1650, color: 0xe2e8f0, radius: 0.009, hasMoons: true,
        name: { ru: 'Эрида', ua: 'Еріда', en: 'Eris' },
        fact: { ru: 'Самая массивная карликовая планета за орбитой Плутона со спутником Дисномией.', ua: 'Наймасивніша карликова планета за орбітою Плутона із супутником Дисномією.', en: 'Most massive dwarf planet beyond Pluto with its moon Dysnomia.' } },
      { id: 'pleiades', ra: 56.75, dec: 24.12, az: 140, alt: 64, reqTier: 1, idealFocus: 46, reward: 145, color: 0x93c5fd, radius: 0.72, isCluster: true, clusterType: 'pleiades',
        name: { ru: 'Плеяды (M45)', ua: 'Плеяди (M45)', en: 'Pleiades (M45)' },
        fact: { ru: 'Рассеянное звёздное скопление «Семь Сестёр» в Тельце с голубой туманностью.', ua: 'Розсіяне зоряне скупчення «Сім Сестер» у Тельці.', en: 'The Seven Sisters open star cluster in Taurus with blue reflection glow.' } },
      { id: 'doublecluster', ra: 35.0, dec: 57.14, az: -28, alt: 74, reqTier: 2, idealFocus: 59, reward: 240, color: 0xbfdbfe, radius: 0.65, isCluster: true, clusterType: 'double',
        name: { ru: 'Двойное скопление (NGC 869)', ua: 'Подвійне скупчення (NGC 869)', en: 'Double Cluster (NGC 869/884)' },
        fact: { ru: 'Пара богатых рассеянных скоплений в Персее — тысячи молодых горячих звёзд.', ua: 'Пара багатих розсіяних скупчень у Персеї.', en: 'Twin rich open clusters in Perseus packed with hot young stars.' } },
      { id: 'm37', ra: 88.08, dec: 32.55, az: 98, alt: 52, reqTier: 3, idealFocus: 70, reward: 320, color: 0xfef08a, radius: 0.52, isCluster: true, clusterType: 'open',
        name: { ru: 'Скопление Возничего (M37)', ua: 'Скупчення Візничого (M37)', en: 'Auriga Cluster (M37)' },
        fact: { ru: 'Самое яркое и плотное рассеянное скопление созвездия Возничий (~500 звёзд).', ua: 'Найяскравіше розсіяне скупчення сузір’я Візничий.', en: 'Richest open star cluster in Auriga with ~500 stars.' } },
      { id: 'm15', ra: 322.49, dec: 12.17, az: -102, alt: 16, reqTier: 4, idealFocus: 86, reward: 540, color: 0xfde68a, radius: 0.48, isCluster: true, clusterType: 'globular',
        name: { ru: 'Шаровое скопление (M15)', ua: 'Кулясте скупчення (M15)', en: 'Pegasus Globular (M15)' },
        fact: { ru: 'Древний плотный шар из 100 000 звёзд на краю созвездия Пегас.', ua: 'Давня куля зі 100 000 зірок у сузір’ї Пегаса.', en: 'Ancient dense ball of 100,000+ stars in Pegasus.' } },
      { id: 'star_betelgeuse', ra: 88.79, dec: 7.41, az: 0, alt: 46, reqTier: 1, idealFocus: 50, reward: 120, color: 0xfb923c, radius: 0.022, isStarTarget: true, starTemp: 'red',
        name: { ru: 'Бетельгейзе (α Ori)', ua: 'Бетельгейзе (α Ori)', en: 'Betelgeuse (α Ori)' },
        fact: { ru: 'Красный сверхгигант в Орионе — больше Солнца примерно в 760 раз.', ua: 'Червоний надгігант в Оріоні (~760× Сонця).', en: 'Red supergiant in Orion, ~760× wider than the Sun.' } },
      { id: 'star_rigel', ra: 78.63, dec: -8.20, az: 10, alt: 32, reqTier: 1, idealFocus: 50, reward: 115, color: 0x93c5fd, radius: 0.017, isStarTarget: true, starTemp: 'blue',
        name: { ru: 'Ригель (β Ori)', ua: 'Рігель (β Ori)', en: 'Rigel (β Ori)' },
        fact: { ru: 'Ярчайший голубой сверхгигант Ориона — светимость выше Солнца в ~120 000 раз.', ua: 'Найяскравіший блакитний надгігант Оріона.', en: 'Luminous blue supergiant in Orion (~120,000× solar luminosity).' } },
      { id: 'star_alnitak', ra: 85.19, dec: -1.94, az: 4, alt: 38, reqTier: 1, idealFocus: 50, reward: 110, color: 0xbae6fd, radius: 0.015, isStarTarget: true, starTemp: 'blue',
        name: { ru: 'Альнитак (Пояс Ориона)', ua: 'Альнітак (Пояс Оріона)', en: 'Alnitak (Orion’s Belt)' },
        fact: { ru: 'Левая звезда Пояса Ориона — тройная система с голубым сверхгигантом (~20× Солнца).', ua: 'Ліва зірка Поясу Оріона (~20× Сонця).', en: 'Eastern star of Orion’s Belt, a triple blue supergiant (~20× Sun).' } },
      { id: 'star_alnilam', ra: 84.05, dec: -1.20, az: 5, alt: 39, reqTier: 1, idealFocus: 50, reward: 110, color: 0xbfdbfe, radius: 0.016, isStarTarget: true, starTemp: 'blue',
        name: { ru: 'Альнилам (Пояс Ориона)', ua: 'Альнілам (Пояс Оріона)', en: 'Alnilam (Orion’s Belt)' },
        fact: { ru: 'Центральная звезда Пояса Ориона — мощный голубой сверхгигант (~32× Солнца).', ua: 'Центральна зірка Поясу Оріона (~32× Сонця).', en: 'Center star of Orion’s Belt, massive blue supergiant (~32× Sun).' } },
      { id: 'star_mintaka', ra: 83.00, dec: -0.30, az: 6, alt: 40, reqTier: 1, idealFocus: 50, reward: 110, color: 0xdbeafe, radius: 0.015, isStarTarget: true, starTemp: 'blue',
        name: { ru: 'Минтака (Пояс Ориона)', ua: 'Мінтака (Пояс Оріона)', en: 'Mintaka (Orion’s Belt)' },
        fact: { ru: 'Правая звезда Пояса Ориона — кратная система голубых гигантов (~16× Солнца).', ua: 'Права зірка Поясу Оріона (~16× Сонця).', en: 'Western star of Orion’s Belt, multiple blue giant (~16× Sun).' } },
      { id: 'star_sirius', ra: 101.29, dec: -16.72, az: -12, alt: 24, reqTier: 1, idealFocus: 50, reward: 105, color: 0xe0f2fe, radius: 0.015, isStarTarget: true, starTemp: 'white', hasCompanion: true,
        name: { ru: 'Сириус (α Большого Пса)', ua: 'Сіріус (α Великого Пса)', en: 'Sirius (α Canis Majoris)' },
        fact: { ru: 'Ярчайшая звезда ночного неба со спутником — белым карликом Сириус B.', ua: 'Найяскравіша зірка нічного неба із супутником Сіріус B.', en: 'Brightest star in Earth’s night sky with white dwarf companion Sirius B.' } },
      { id: 'star_regulus', ra: 152.09, dec: 11.97, az: -55, alt: 44, reqTier: 1, idealFocus: 50, reward: 120, color: 0x93c5fd, radius: 0.015, isStarTarget: true, starTemp: 'blue', isOblate: true,
        name: { ru: 'Регул (α Льва)', ua: 'Регул (α Лева)', en: 'Regulus (α Leonis)' },
        fact: { ru: 'Сердце Льва — быстро вращающаяся сплюснутая бело-голубая звезда (оборот за 15.9 ч).', ua: 'Серце Лева — швидко обертова сплюснута біло-блакитна зірка.', en: 'Heart of Leo — fast-spinning oblate blue-white star.' } },
      { id: 'star_aldebaran', ra: 68.98, dec: 16.51, az: 22, alt: 54, reqTier: 1, idealFocus: 50, reward: 115, color: 0xfdba74, radius: 0.017, isStarTarget: true, starTemp: 'orange',
        name: { ru: 'Альдебаран (α Тельца)', ua: 'Альдебаран (α Тельця)', en: 'Aldebaran (α Tauri)' },
        fact: { ru: 'Оранжевый гигант «Глаз Тельца» — крупнее Солнца примерно в 44 раза.', ua: 'Помаранчевий гігант «Око Тельця» (~44× Сонця).', en: 'Orange giant Eye of Taurus, ~44× wider than the Sun.' } },
      { id: 'star_antares', ra: 247.35, dec: -26.43, az: 120, alt: 14, reqTier: 2, idealFocus: 54, reward: 150, color: 0xf87171, radius: 0.021, isStarTarget: true, starTemp: 'red',
        name: { ru: 'Антарес (α Скорпиона)', ua: 'Антарес (α Скорпіона)', en: 'Antares (α Scorpii)' },
        fact: { ru: 'Красный сверхгигант «Соперник Марса» — больше Солнца примерно в 680 раз.', ua: 'Червоний надгігант (~680× Сонця).', en: 'Red supergiant Rival of Mars, ~680× wider than the Sun.' } },
      { id: 'star_vega', ra: 279.23, dec: 38.78, az: 82, alt: 58, reqTier: 1, idealFocus: 50, reward: 105, color: 0xdbeafe, radius: 0.014, isStarTarget: true, starTemp: 'white',
        name: { ru: 'Вега (α Лиры)', ua: 'Вега (α Ліри)', en: 'Vega (α Lyrae)' },
        fact: { ru: 'Яркая бело-голубая звезда — эталон астрономической шкалы звёздных величин.', ua: 'Яскрава біло-блакитна зірка — еталон шкали блиску.', en: 'Brilliant blue-white star and standard zero-point for magnitude.' } },
      { id: 'star_polaris', ra: 37.95, dec: 89.26, az: 0, alt: 49, reqTier: 1, idealFocus: 50, reward: 115, color: 0xfef3c7, radius: 0.015, isStarTarget: true, starTemp: 'yellow',
        name: { ru: 'Полярная звезда (α UMi)', ua: 'Полярна зірка (α UMi)', en: 'Polaris (North Star)' },
        fact: { ru: 'Жёлтый сверхгигант-цефеида у Северного полюса мира (~46× Солнца).', ua: 'Жовтий надгігант біля Північного полюса світу.', en: 'Yellow supergiant Cepheid near the North Celestial Pole.' } },
      { id: 'star_vycma', ra: 110.74, dec: -25.77, az: -18, alt: 16, reqTier: 2, idealFocus: 62, reward: 220, color: 0xf97316, radius: 0.025, isStarTarget: true, starTemp: 'red',
        name: { ru: 'VY Большого Пса', ua: 'VY Великого Пса', en: 'VY Canis Majoris' },
        fact: { ru: 'Один из крупнейших известных красных гипергигантов — больше Солнца примерно в 1 420 раз!', ua: 'Один із найбільших червоних гіпергігантів (~1 420× Сонця).', en: 'Extreme red hypergiant ~1,420× wider than the Sun!' } },
      { id: 'star_uyscuti', ra: 276.91, dec: -12.46, az: 94, alt: 22, reqTier: 3, idealFocus: 68, reward: 280, color: 0xef4444, radius: 0.026, isStarTarget: true, starTemp: 'red',
        name: { ru: 'UY Щита', ua: 'UY Щита', en: 'UY Scuti' },
        fact: { ru: 'Колоссальный красный сверхгигант в созвездии Щит — радиус около 1 700 солнечных!', ua: 'Колосальний червоний надгігант (~1 700× Сонця).', en: 'Colossal red supergiant in Scutum (~1,700× solar radii)!' } },
      { id: 'blackhole', ra: 299.59, dec: 35.2, az: 78, alt: 67, reqTier: 5, idealFocus: 95, reward: 1800, color: 0xf97316, radius: 0.0045, isBlackHole: true,
        name: { ru: 'Чёрная дыра (Стрелец A*)', ua: 'Чорна діра (Стрілець A*)', en: 'Black Hole (Sagittarius A*)' },
        fact: { ru: 'Сверхмассивный центр Млечного Пути.', ua: 'Надмасивний центр Чумацького Шляху.', en: 'Supermassive core of the Milky Way.' } }
    ];
    // State
    let points = parseInt(localStorage.getItem('ss_points'), 10);
    if (isNaN(points)) points = 150;
    let ownedScopes = JSON.parse(localStorage.getItem('ss_scopes') || '["binoc"]');
    let ownedTripods = JSON.parse(localStorage.getItem('ss_tripods') || '["tripod_light"]');
    let equippedTripod = localStorage.getItem('ss_eq_tripod') || 'tripod_light';
    // Migrate existing players who already own higher-tier scopes
    (function migrateTripods() {
      const maxOwnedScTier = ownedScopes.reduce((mx, sid) => Math.max(mx, (TELESCOPES.find(t => t.id === sid) || {}).tier || 1), 1);
      TRIPODS.forEach(tr => { if (tr.tier <= maxOwnedScTier && !ownedTripods.includes(tr.id)) ownedTripods.push(tr.id); });
      if (!ownedTripods.includes(equippedTripod)) {
        const best = TRIPODS.filter(tr => ownedTripods.includes(tr.id)).sort((a, b) => b.tier - a.tier)[0];
        equippedTripod = best ? best.id : 'tripod_light';
      }
    })();
    let ownedLocations = JSON.parse(localStorage.getItem('ss_locs') || '["meadow"]');
    let equippedLocation = localStorage.getItem('ss_eq_loc') || 'meadow';
    function getLocation() { return LOCATIONS.find(l => l.id === equippedLocation) || LOCATIONS[0]; }
    let equippedScope = localStorage.getItem('ss_eq_scope') || 'binoc';
    let ownedOptics = JSON.parse(localStorage.getItem('ss_optics') || '["ep25"]');
    let equippedEp = localStorage.getItem('ss_eq_ep') || 'ep25';
    let equippedBarlow = localStorage.getItem('ss_eq_barlow') || (localStorage.getItem('ss_barlow') === '1' ? 'barlow2' : 'none');
    function getBarlowFactor() {
      if (!equippedBarlow || equippedBarlow === 'none') return 1;
      const b = EYEPIECES.find(e => e.id === equippedBarlow && e.isBarlow);
      return (b && ownedOptics.includes(b.id)) ? b.factor : 1;
    }
    let uhcActive = localStorage.getItem('ss_uhc') === '1';
    let videoCamActive = localStorage.getItem('ss_vcam') === '1';
    let showReticle = localStorage.getItem('ss_reticle') !== '0';
    let showConstellations = localStorage.getItem('ss_constellations') !== '0';
    const _bootNowDt = new Date(); let skyTimeHours = _bootNowDt.getHours() + _bootNowDt.getMinutes() / 60.0 + _bootNowDt.getSeconds() / 3600.0;
    let eqTracking = localStorage.getItem('ss_eq_track') === '1';
    let finderMode = false;
    let photoAlbum = [];
    try { photoAlbum = JSON.parse(localStorage.getItem('ss_album_v1') || '[]'); } catch { photoAlbum = []; }
    function savePhotoAlbum() {
      try { localStorage.setItem('ss_album_v1', JSON.stringify(photoAlbum.slice(0, 18))); }
      catch {
        photoAlbum = photoAlbum.slice(0, Math.max(4, Math.floor(photoAlbum.length / 2)));
        try { localStorage.setItem('ss_album_v1', JSON.stringify(photoAlbum)); } catch {}
      }
    }
    let weatherMode = parseInt(localStorage.getItem('ss_weather') || '0', 10) % 3;
    let activeEclipse = null; // null | 'lunar' | 'solar'
    let eclipseState = { type: null, startMs: 0, durMs: 28000, exiting: false, exitStartMs: 0, maxNotified: false };
    let visualSkyTimeHours = skyTimeHours;
    let _timeAnim = null;
    let _lastAtmoHours = -999;
    const DAILY_QUEST_POOL = [
      { id: 'q_cluster', reward: 200, target: 1, title: { ru: 'Снять звёздное скопление (M45, NGC 869, M37, M15)', ua: 'Зняти зоряне скупчення', en: 'Capture any star cluster' } },
      { id: 'q_stack',   reward: 250, target: 1, title: { ru: 'Сделать стекинг 20 кадров на ноутбуке', ua: 'Зробити стекінг 20 кадрів на ноутбуці', en: 'Stack 20 frames in Laptop mode' } },
      { id: 'q_twilight',reward: 220, target: 1, title: { ru: 'Сделать кадр на рассвете или закате', ua: 'Зробити кадр на світанку або заході', en: 'Capture a shot at dawn or sunset' } },
      { id: 'q_planet60',reward: 180, target: 1, title: { ru: 'Снять любую планету с увеличением 60×+', ua: 'Зняти планету зі збільшенням 60×+', en: 'Capture any planet at 60x+ zoom' } }
    ];
    let questProgress = JSON.parse(localStorage.getItem('ss_quests_v1') || '{}');
    function markQuestDone(qid) {
      if (!questProgress[qid]) questProgress[qid] = { done: false, claimed: false };
      if (!questProgress[qid].done) {
        questProgress[qid].done = true;
        saveState();
        const q = DAILY_QUEST_POOL.find(x => x.id === qid);
        if (q) showToast(`🎯 Задание выполнено: ${q.title[currentLang]}!`);
      }
    }
    let nightVision = localStorage.getItem('ss_nightvision') === '1';
    let soundEnabled = localStorage.getItem('ss_sound') !== '0';
    let hapticEnabled = localStorage.getItem('ss_haptic') !== '0';
    let atlas = JSON.parse(localStorage.getItem('ss_atlas') || '{}');
    let guideEnabled = localStorage.getItem('ss_guide') !== '0';
    let moonPhaseMode = localStorage.getItem('ss_phase_mode') || 'real'; // 'real' | 'manual'
    let manualMoonDay = parseFloat(localStorage.getItem('ss_phase_day') || '7.4');
    if (isNaN(manualMoonDay)) manualMoonDay = 7.4;

    const SYNODIC_MONTH = 29.53058867;
    function getMoonPhaseData() {
      let ageDays;
      if (moonPhaseMode === 'real') {
        const refNewMoonMs = Date.UTC(2000, 0, 6, 18, 14, 0);
        const diffDays = (Date.now() - refNewMoonMs) / 86400000;
        ageDays = ((diffDays % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
      } else {
        ageDays = manualMoonDay;
      }
      const angle = (ageDays / SYNODIC_MONTH) * Math.PI * 2; // 0 = New Moon, PI = Full Moon
      const illum = Math.round(((1 - Math.cos(angle)) / 2) * 100);
      let phaseName = 'Полнолуние';
      if (ageDays < 1.8 || ageDays > 27.7) phaseName = currentLang === 'en' ? 'New Moon' : currentLang === 'ua' ? 'Молодик' : 'Новолуние';
      else if (ageDays < 6.4) phaseName = currentLang === 'en' ? 'Waxing Crescent' : currentLang === 'ua' ? 'Молодий серп' : 'Растущий серп';
      else if (ageDays < 8.4) phaseName = currentLang === 'en' ? 'First Quarter' : currentLang === 'ua' ? 'Перша чверть' : 'Первая четверть';
      else if (ageDays < 13.8) phaseName = currentLang === 'en' ? 'Waxing Gibbous' : currentLang === 'ua' ? 'Прибуваючий Місяць' : 'Прибывающая Луна';
      else if (ageDays < 15.8) phaseName = currentLang === 'en' ? 'Full Moon' : currentLang === 'ua' ? 'Повня' : 'Полнолуние';
      else if (ageDays < 21.1) phaseName = currentLang === 'en' ? 'Waning Gibbous' : currentLang === 'ua' ? 'Спадаючий Місяць' : 'Убывающая Луна';
      else if (ageDays < 23.1) phaseName = currentLang === 'en' ? 'Last Quarter' : currentLang === 'ua' ? 'Остання чверть' : 'Последняя четверть';
      else phaseName = currentLang === 'en' ? 'Waning Crescent' : currentLang === 'ua' ? 'Старіючий серп' : 'Стареющий серп';
      return { ageDays, angle, illum, phaseName };
    }

    const PLANET_ORBITS = {
      mercury: { a: 0.387099, e: 0.205636, i: 7.00498, om: 48.3308,  wbar: 77.4561,  M0: 174.795, L0: 252.2509, period: 87.96926 },
      venus:   { a: 0.723336, e: 0.006777, i: 3.39468, om: 76.6799,  wbar: 131.5637, M0: 50.416,  L0: 181.9798, period: 224.7008 },
      earth:   { a: 1.000003, e: 0.016711, i: 0.00005, om: 0.0,      wbar: 102.9377, M0: 357.527, L0: 100.4646, period: 365.25636 },
      mars:    { a: 1.523710, e: 0.093394, i: 1.84969, om: 49.5595,  wbar: 336.0564, M0: 19.390,  L0: 355.4466, period: 686.980 },
      jupiter: { a: 5.202887, e: 0.048386, i: 1.30439, om: 100.4739, wbar: 14.7285,  M0: 19.668,  L0: 34.3964,  period: 4332.589 },
      saturn:  { a: 9.536676, e: 0.053862, i: 2.48599, om: 113.6624, wbar: 92.5989,  M0: 317.355, L0: 49.9542,  period: 10759.22 },
      uranus:  { a: 19.18916, e: 0.047257, i: 0.77264, om: 74.0169,  wbar: 170.9543, M0: 142.284, L0: 313.2381, period: 30685.4 },
      neptune: { a: 30.06992, e: 0.008590, i: 1.77004, om: 131.7842, wbar: 44.9648,  M0: 259.915, L0: 304.8800, period: 60189.0 },
      pluto:   { a: 39.48212, e: 0.248827, i: 17.1400, om: 110.3039, wbar: 224.0689, M0: 14.860,  L0: 238.9290, period: 90560.0 }
    };

    function wrapAz(a) { return ((a + 180) % 360 + 360) % 360 - 180; }
    const OBSERVER_LAT_DEG = 48.9;
    const OBSERVER_LON_DEG = 22.45;
    let SKY_EPOCH_MS = Date.now();
    const J2000_UTC_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
    const SIDEREAL_DEG_PER_SEC = 360.985647 / 86400.0;
    function getEffectiveNowMs() {
      const nowMs = Date.now();
      const dt = new Date(nowMs);
      const realHrs = dt.getHours() + dt.getMinutes() / 60.0 + dt.getSeconds() / 3600.0 + dt.getMilliseconds() / 3600000.0;
      let deltaHrs = getCurrentSkyTimeHours() - realHrs;
      if (deltaHrs > 12) deltaHrs -= 24;
      if (deltaHrs < -12) deltaHrs += 24;
      return nowMs + deltaHrs * 3600000.0;
    }
    function getCurrentSkyTimeHours() {
      const elapsedHrs = (Date.now() - SKY_EPOCH_MS) / 3600000.0;
      const targetH = ((skyTimeHours + elapsedHrs) % 24.0 + 24.0) % 24.0;
      return visualSkyTimeHours;
    }
    function stepSmoothSkyTime() {
      const now = Date.now();
      if (_timeAnim) {
        const p = Math.min(1, (now - _timeAnim.startMs) / _timeAnim.dur);
        const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        visualSkyTimeHours = ((_timeAnim.from + _timeAnim.delta * ease) % 24.0 + 24.0) % 24.0;
        if (p >= 1) {
          skyTimeHours = _timeAnim.to;
          SKY_EPOCH_MS = now;
          visualSkyTimeHours = skyTimeHours;
          _timeAnim = null;
        }
        updateTimeUI();
      } else {
        const elapsedHrs = (now - SKY_EPOCH_MS) / 3600000.0;
        const targetH = ((skyTimeHours + elapsedHrs) % 24.0 + 24.0) % 24.0;
        let diff = targetH - visualSkyTimeHours;
        if (diff > 12) diff -= 24;
        if (diff < -12) diff += 24;
        if (Math.abs(diff) > 0.0005) {
          visualSkyTimeHours = ((visualSkyTimeHours + diff * 0.16) % 24.0 + 24.0) % 24.0;
        } else {
          visualSkyTimeHours = targetH;
        }
      }
    }
    function getCurrentLSTDeg() {
      const dDays = (getEffectiveNowMs() - J2000_UTC_MS) / 86400000.0;
      const gmst = 280.46061837 + 360.98564736629 * dDays;
      return ((gmst + OBSERVER_LON_DEG) % 360.0 + 360.0) % 360.0;
    }
    function getHelio3D(orb, dDays) {
      const deg = Math.PI / 180;
      const L = (orb.L0 + (360 / orb.period) * dDays) * deg;
      const wbar = (orb.wbar || 0) * deg;
      const om = (orb.om || 0) * deg;
      const inc = (orb.i || 0) * deg;
      const M = L - wbar;
      const e = orb.e || 0;
      let E = M + e * Math.sin(M);
      for (let k = 0; k < 4; k++) {
        E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      }
      const xOrb = orb.a * (Math.cos(E) - e);
      const yOrb = orb.a * Math.sqrt(1 - e * e) * Math.sin(E);
      const w = wbar - om;
      const cw = Math.cos(w), sw = Math.sin(w);
      const co = Math.cos(om), so = Math.sin(om);
      const ci = Math.cos(inc), si = Math.sin(inc);
      return {
        x: (cw * co - sw * so * ci) * xOrb + (-sw * co - cw * so * ci) * yOrb,
        y: (cw * so + sw * co * ci) * xOrb + (-sw * so + cw * co * ci) * yOrb,
        z: (sw * si) * xOrb + (cw * si) * yOrb
      };
    }
    function getRealPlanetRaDec(id, dDays) {
      const orb = PLANET_ORBITS[id];
      const earth = PLANET_ORBITS.earth;
      if (!orb || !earth) return null;
      const pe = getHelio3D(earth, dDays);
      const pp = getHelio3D(orb, dDays);
      const gx = pp.x - pe.x, gy = pp.y - pe.y, gz = pp.z - pe.z;
      const eps = 23.43928 * Math.PI / 180;
      const xEq = gx;
      const yEq = gy * Math.cos(eps) - gz * Math.sin(eps);
      const zEq = gy * Math.sin(eps) + gz * Math.cos(eps);
      return {
        ra: ((Math.atan2(yEq, xEq) * 180 / Math.PI) % 360 + 360) % 360,
        dec: Math.atan2(zEq, Math.hypot(xEq, yEq)) * 180 / Math.PI
      };
    }
    function getRealSunRaDec(dDays) {
      const pe = getHelio3D(PLANET_ORBITS.earth, dDays);
      const gx = -pe.x, gy = -pe.y, gz = -pe.z;
      const eps = 23.43928 * Math.PI / 180;
      const yEq = gy * Math.cos(eps) - gz * Math.sin(eps);
      const zEq = gy * Math.sin(eps) + gz * Math.cos(eps);
      return {
        ra: ((Math.atan2(yEq, gx) * 180 / Math.PI) % 360 + 360) % 360,
        dec: Math.atan2(zEq, Math.hypot(gx, yEq)) * 180 / Math.PI
      };
    }
    function getRealMoonRaDec(dDays) {
      const deg = Math.PI / 180;
      const Lp = (218.316 + 13.176396 * dDays) * deg;
      const Mm = (134.963 + 13.064993 * dDays) * deg;
      const F  = (93.272  + 13.229350 * dDays) * deg;
      const D  = (297.850 + 12.190749 * dDays) * deg;
      const Ms = (357.529 + 0.985600  * dDays) * deg;
      const lam = Lp + (6.289 * Math.sin(Mm) + 1.274 * Math.sin(2 * D - Mm) + 0.658 * Math.sin(2 * D) + 0.214 * Math.sin(2 * Mm) - 0.186 * Math.sin(Ms)) * deg;
      const bet = (5.128 * Math.sin(F) + 0.280 * Math.sin(Mm + F) - 0.277 * Math.sin(F - Mm) - 0.173 * Math.sin(2 * D - F)) * deg;
      const eps = 23.43928 * deg;
      const xEq = Math.cos(bet) * Math.cos(lam);
      const yEq = Math.cos(bet) * Math.sin(lam) * Math.cos(eps) - Math.sin(bet) * Math.sin(eps);
      const zEq = Math.cos(bet) * Math.sin(lam) * Math.sin(eps) + Math.sin(bet) * Math.cos(eps);
      return {
        ra: ((Math.atan2(yEq, xEq) / deg) % 360 + 360) % 360,
        dec: Math.atan2(zEq, Math.hypot(xEq, yEq)) / deg
      };
    }
    function getSolarState(h = getCurrentSkyTimeHours()) {
      const dDays = (getEffectiveNowMs() - J2000_UTC_MS) / 86400000.0;
      const sunRD = getRealSunRaDec(dDays);
      const aa = raDecToAzAlt(sunRD.ra, sunRD.dec, getCurrentLSTDeg(), OBSERVER_LAT_DEG);
      return { az: aa.az, alt: aa.alt, hours: h };
    }
    function raDecToEqVec(raDeg, decDeg, radius = 1.0) {
      const ra = THREE.MathUtils.degToRad(raDeg);
      const dec = THREE.MathUtils.degToRad(decDeg);
      const cd = Math.cos(dec);
      return new THREE.Vector3(
        radius * cd * Math.cos(ra),
        radius * cd * Math.sin(ra),
        radius * Math.sin(dec)
      );
    }
    function azAltToRaDec(azDeg, altDeg, lstDeg = getCurrentLSTDeg(), latDeg = OBSERVER_LAT_DEG) {
      const az = THREE.MathUtils.degToRad(azDeg);
      const alt = THREE.MathUtils.degToRad(altDeg);
      const lat = THREE.MathUtils.degToRad(latDeg);
      const sinDec = Math.sin(alt) * Math.sin(lat) + Math.cos(alt) * Math.cos(lat) * Math.cos(az);
      const dec = THREE.MathUtils.radToDeg(Math.asin(Math.max(-1, Math.min(1, sinDec))));
      const cosDec = Math.cos(THREE.MathUtils.degToRad(dec));
      let H = 0;
      if (Math.abs(cosDec) > 1e-5) {
        const sinH = -Math.cos(alt) * Math.sin(az) / cosDec;
        const cosH = (Math.sin(alt) - Math.sin(lat) * sinDec) / (Math.cos(lat) * cosDec);
        H = THREE.MathUtils.radToDeg(Math.atan2(sinH, cosH));
      }
      return { ra: ((lstDeg - H) % 360 + 360) % 360, dec };
    }
        function raDecToAzAlt(raDeg, decDeg, lstDeg = getCurrentLSTDeg(), latDeg = OBSERVER_LAT_DEG) {
      const ra = THREE.MathUtils.degToRad(raDeg);
      const dec = THREE.MathUtils.degToRad(decDeg);
      const lst = THREE.MathUtils.degToRad(lstDeg);
      const lat = THREE.MathUtils.degToRad(latDeg);
      const H = lst - ra;
      const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(H);
      const alt = THREE.MathUtils.radToDeg(Math.asin(Math.max(-1, Math.min(1, sinAlt))));
      const N = Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(H);
      const E = -Math.cos(dec) * Math.sin(H);
      const az = THREE.MathUtils.radToDeg(Math.atan2(E, N));
      return { az: wrapAz(az), alt };
    }
    function computeEqToHorMatrices(lstDeg, latDeg) {
      const lst = THREE.MathUtils.degToRad(lstDeg);
      const lat = THREE.MathUtils.degToRad(latDeg);
      const sl = Math.sin(lst), cl = Math.cos(lst);
      const sp = Math.sin(lat), cp = Math.cos(lat);
      // Rows of eqToHor: East, Up, -North
      const m4 = new THREE.Matrix4().set(
        -sl,       cl,       0,   0,
        cp * cl,   cp * sl,  sp,  0,
        sp * cl,   sp * sl, -cp,  0,
        0,         0,        0,   1
      );
      const horToEq3 = new THREE.Matrix3().set(
        -sl, cp * cl,  sp * cl,
         cl, cp * sl,  sp * sl,
          0, sp,      -cp
      );
      return { eqToHor4: m4, horToEq3 };
    }
    function getL2EarthMoonState(nowMs) {
      const t = nowMs || window._frameNowMs || Date.now();
      const sol = getSolarState();
      const earthAz = wrapAz(sol.az + 3.4);
      const earthAlt = sol.alt + 1.9;
      const mAng = t * 0.000016;
      const eAzR = earthAz * Math.PI / 180;
      const eAltR = earthAlt * Math.PI / 180;
      const dist = 145;
      const ex = dist * Math.cos(eAltR) * Math.sin(eAzR);
      const ey = dist * Math.sin(eAltR);
      const ez = -dist * Math.cos(eAltR) * Math.cos(eAzR);
      // Tangent basis around Earth direction (right, up, forward)
      const rx = Math.cos(eAzR), ry = 0, rz = Math.sin(eAzR);
      const ux = -Math.sin(eAltR) * Math.sin(eAzR), uy = Math.cos(eAltR), uz = Math.sin(eAltR) * Math.cos(eAzR);
      const fx = Math.cos(eAltR) * Math.sin(eAzR), fy = Math.sin(eAltR), fz = -Math.cos(eAltR) * Math.cos(eAzR);
      const ox = Math.cos(mAng) * 11.5, oy = Math.sin(mAng) * 2.4, oz = Math.sin(mAng) * 4.2;
      const lx = rx * ox + ux * oy + fx * oz;
      const ly = ry * ox + uy * oy + fy * oz;
      const lz = rz * ox + uz * oy + fz * oz;
      const mx = ex + lx, my = ey + ly, mz = ez + lz;
      const mLen = Math.hypot(mx, my, mz) || 1;
      const moonAz = wrapAz(Math.atan2(mx, -mz) * 180 / Math.PI);
      const moonAlt = Math.asin(Math.max(-1, Math.min(1, my / mLen))) * 180 / Math.PI;
      return {
        mAng,
        earth: { az: earthAz, alt: earthAlt },
        moon: { az: moonAz, alt: moonAlt },
        earthVec: { x: ex, y: ey, z: ez },
        moonLocal: { x: lx, y: ly, z: lz }
      };
    }
    function getObjectCoords(obj) {
      if (obj && obj.isRareEvent) {
        const dt = (Date.now() - obj.startMs) / 1000;
        return {
          az: wrapAz(obj.az0 + dt * obj.azSpeed),
          alt: Math.max(12, Math.min(76, obj.alt0 + dt * obj.altSpeed))
        };
      }
      if (!obj) return { az: 0, alt: 30 };
      if (obj.id === 'sun') return getSolarState();
      if (obj.id === 'iss') {
        const cyc = ((window._frameNowMs || Date.now()) % 140000) / 140000;
        const az = wrapAz(-65 + cyc * 130);
        const alt = 18 + Math.sin(cyc * Math.PI) * 52;
        return { az, alt };
      }
      const dDaysNow = (getEffectiveNowMs() - J2000_UTC_MS) / 86400000.0;
      if (obj.id === 'earth_l2') {
        return getL2EarthMoonState().earth;
      }
      if (obj.id === 'moon') {
        if (typeof getLocation === 'function' && getLocation().id === 'orbit') {
          return getL2EarthMoonState().moon;
        }
        const mRD = getRealMoonRaDec(dDaysNow);
        return raDecToAzAlt(mRD.ra, mRD.dec, getCurrentLSTDeg(), OBSERVER_LAT_DEG);
      }
      if (PLANET_ORBITS[obj.id]) {
        const pRD = getRealPlanetRaDec(obj.id, dDaysNow);
        if (pRD) return raDecToAzAlt(pRD.ra, pRD.dec, getCurrentLSTDeg(), OBSERVER_LAT_DEG);
      }
      if (typeof obj.ra === 'number' && typeof obj.dec === 'number') {
        return raDecToAzAlt(obj.ra, obj.dec, getCurrentLSTDeg(), OBSERVER_LAT_DEG);
      }
      return { az: wrapAz(obj.az || 0), alt: obj.alt || 30 };
    }

    const PLANET_POLES = {
      mercury: { ra: 281.010, dec: 61.450 },
      venus:   { ra: 272.760, dec: 67.160 },
      mars:    { ra: 317.681, dec: 52.887 },
      jupiter: { ra: 268.057, dec: 64.495 },
      saturn:  { ra:  40.589, dec: 83.537 },
      uranus:  { ra: 257.311, dec: -15.175 },
      neptune: { ra: 299.360, dec: 42.950 },
      pluto:   { ra: 132.993, dec: -6.163 },
      moon:    { ra: 266.860, dec: 65.640 }
    };

    function getEllipticHelioPos(orb, d) {
      const M = (((orb.M0 || 0) + (360 / orb.period) * d) * Math.PI) / 180;
      const e = orb.e || 0;
      const eqC = (2 * e - 0.25 * e * e * e) * Math.sin(M) + 1.25 * e * e * Math.sin(2 * M);
      const lon = ((orb.L0 + (360 / orb.period) * d) * Math.PI) / 180 + eqC;
      const r = orb.a * (1 - e * e) / (1 + e * Math.cos(M + eqC));
      return { x: r * Math.cos(lon), y: r * Math.sin(lon) };
    }
    function getPlanetToEarthLonRad(id, dJ2000) {
      const orb = PLANET_ORBITS[id];
      const earth = PLANET_ORBITS.earth;
      if (!orb || !earth) return 0;
      const pe = getEllipticHelioPos(earth, dJ2000);
      const pp = getEllipticHelioPos(orb, dJ2000);
      return Math.atan2(pe.y - pp.y, pe.x - pp.x);
    }
    function getGalileanMoonsState(d) {
      const deg = Math.PI / 180;
      const V = (172.74 + 0.00111588 * d) * deg;
      const M = (357.529 + 0.9856003 * d) * deg;
      const N = (20.020 + 0.0830853 * d + 0.329 * Math.sin(V)) * deg;
      const J = (66.115 + 0.9025179 * d - 0.329 * Math.sin(V)) * deg;
      const A = 1.915 * Math.sin(M) + 0.020 * Math.sin(2 * M);
      const B = 5.555 * Math.sin(N) + 0.168 * Math.sin(2 * N);
      const K = (J / deg + A - B) * deg;
      const R = 1.00014 - 0.01671 * Math.cos(M) - 0.00014 * Math.cos(2 * M);
      const r = 5.20872 - 0.25208 * Math.cos(N) - 0.00611 * Math.cos(2 * N);
      const delta = Math.sqrt(r * r + R * R - 2 * r * R * Math.cos(K));
      const psi = Math.asin((R / delta) * Math.sin(K)) / deg;
      const dt = d - delta / 173.0;
      const u1 = (163.8069 + 203.4058646 * dt + psi - B) * deg;
      const u2 = (358.4140 + 101.2916335 * dt + psi - B) * deg;
      const u3 = (5.7176   + 50.2345180  * dt + psi - B) * deg;
      const u4 = (224.8092 + 21.4879800  * dt + psi - B) * deg;
      const G = (331.18 + 50.310482 * dt) * deg;
      const H = (87.45  + 21.569231 * dt) * deg;
      const r1 = 5.9057 - 0.0244 * Math.cos(2 * (u1 - u2));
      const r2 = 9.3966 - 0.0882 * Math.cos(2 * (u2 - u3));
      const r3 = 14.9883 - 0.0216 * Math.cos(G);
      const r4 = 26.3627 - 0.1939 * Math.cos(H);
      const lam = (34.35 + 0.083091 * d + 0.329 * Math.sin(V) + B) * deg;
      const Ds = 3.12 * Math.sin(lam + 0.74700091985);
      const Dx = 2.22 * Math.sin(psi * deg) * Math.cos(lam + 0.38397243544);
      const Dy = 1.30 * ((r - delta) / delta) * Math.sin(lam - 1.7540558983);
      const De = (Ds - Dx - Dy) * deg;
      return [
        { u: u1, rJ: r1, De },
        { u: u2, rJ: r2, De },
        { u: u3, rJ: r3, De },
        { u: u4, rJ: r4, De }
      ];
    }
    function getSaturnMoonsState(d) {
      const deg = Math.PI / 180;
      const pe = getEllipticHelioPos(PLANET_ORBITS.earth, d);
      const satOrb = PLANET_ORBITS.saturn;
      const Ms = (((satOrb.M0 || 0) + (360 / satOrb.period) * d) * deg);
      const es = satOrb.e || 0.0565;
      const eqCs = (2 * es - 0.25 * es * es * es) * Math.sin(Ms) + 1.25 * es * es * Math.sin(2 * Ms);
      const vs = Ms + eqCs;
      const rs = satOrb.a * (1 - es * es) / (1 + es * Math.cos(vs));
      const wbarS = (satOrb.L0 - satOrb.M0) * deg;
      const OmS = 113.665 * deg;
      const incS = 2.485 * deg;
      const uS = vs + wbarS - OmS;
      const xs = rs * (Math.cos(OmS) * Math.cos(uS) - Math.sin(OmS) * Math.sin(uS) * Math.cos(incS));
      const ys = rs * (Math.sin(OmS) * Math.cos(uS) + Math.cos(OmS) * Math.sin(uS) * Math.cos(incS));
      const zs = rs * Math.sin(uS) * Math.sin(incS);
      const gx = xs - pe.x, gy = ys - pe.y, gz = zs;
      const delta = Math.sqrt(gx * gx + gy * gy + gz * gz);
      const lamJ2000 = Math.atan2(gy, gx);
      const betJ2000 = Math.atan2(gz, Math.hypot(gx, gy));
      const T = d / 36525.0;
      const iRing = (28.075216 - 0.012998 * T) * deg;
      const omRing = (169.508470 + 1.394681 * T) * deg;
      const sinB = Math.sin(iRing) * Math.cos(betJ2000) * Math.sin(lamJ2000 - omRing) - Math.cos(iRing) * Math.sin(betJ2000);
      const B_rad = Math.asin(Math.max(-1, Math.min(1, sinB)));
      const lam0 = lamJ2000 - 0.697 * deg;
      const bet0 = betJ2000;
      const jde = 2451545.0 + d - 0.0057755183 * delta;
      const t1 = jde - 2411093.0;
      const t2 = t1 / 365.25;
      const t3 = (jde - 2433282.423) / 365.25 + 1950.0;
      const t4 = jde - 2411368.0;
      const t5 = t4 / 365.25;
      const t6 = jde - 2415020.0;
      const t7 = t6 / 36525.0;
      const t10 = jde - 2409786.0;
      const t11 = t10 / 36525.0;
      const W0 = 5.095 * deg * (t3 - 1866.39);
      const W1 = (74.4 + 32.39 * t2) * deg;
      const W2 = (134.3 + 92.62 * t2) * deg;
      const W3 = (42.0 - 0.5118 * t5) * deg;
      const W4 = (276.59 + 0.5118 * t5) * deg;
      const W5 = (267.2635 + 1222.1136 * t7) * deg;
      const W6 = (175.4762 + 1221.5515 * t7) * deg;
      const W7 = (2.4891 + 0.002435 * t7) * deg;
      const W8 = (113.35 - 0.2597 * t7) * deg;
      const s1 = Math.sin(28.0817 * deg), c1 = Math.cos(28.0817 * deg);
      const s2 = Math.sin(168.8112 * deg), c2 = Math.cos(168.8112 * deg);
      const e1 = 0.05589 - 0.000346 * t7;
      const subr = (lamP, p, e, a, Om, inc) => {
        const M = lamP - p;
        const e2 = e * e, e3 = e2 * e, e4 = e2 * e2, e5 = e3 * e2;
        const C = (2 * e - 0.25 * e3 + 0.0520833333 * e5) * Math.sin(M)
          + (1.25 * e2 - 0.458333333 * e4) * Math.sin(2 * M)
          + (1.083333333 * e3 - 0.671875 * e5) * Math.sin(3 * M)
          + 1.072917 * e4 * Math.sin(4 * M) + 1.142708 * e5 * Math.sin(5 * M);
        const r = a * (1 - e2) / (1 + e * Math.cos(M + C));
        const g = Om - 168.8112 * deg;
        const si = Math.sin(inc), ci = Math.cos(inc), sg = Math.sin(g), cg = Math.cos(g);
        const a1 = si * sg, a2 = c1 * si * cg - s1 * ci;
        const gam = Math.asin(Math.hypot(a1, a2));
        const u = Math.atan2(a1, a2);
        const h = c1 * si - s1 * ci * cg;
        const psi = Math.atan2(s1 * sg, h);
        return { lam: lamP + C + u - g - psi, r, gam, Om: 168.8112 * deg + u };
      };
      const s4 = [];
      // 0: Mimas
      {
        const L = (127.64 + 381.994497 * t1 - 43.57 * Math.sin(W0) - 0.72 * Math.sin(3 * W0) - 0.02144 * Math.sin(5 * W0)) * deg;
        const p = (106.1 + 365.549 * t2) * deg, M = L - p;
        const C = (2.18287 * Math.sin(M) + 0.025988 * Math.sin(2 * M) + 0.00043 * Math.sin(3 * M)) * deg;
        s4.push({ lam: L + C, r: 3.06879 / (1 + 0.01905 * Math.cos(M + C)), gam: 1.563 * deg, Om: (54.5 - 365.072 * t2) * deg });
      }
      // 1: Enceladus
      {
        const L = (200.317 + 262.7319002 * t1 + 0.25667 * Math.sin(W1) + 0.20883 * Math.sin(W2)) * deg;
        const p = (309.107 + 123.44121 * t2) * deg, M = L - p;
        const C = (0.55577 * Math.sin(M) + 0.00168 * Math.sin(2 * M)) * deg;
        s4.push({ lam: L + C, r: 3.94118 / (1 + 0.00485 * Math.cos(M + C)), gam: 0.0262 * deg, Om: (348 - 151.95 * t2) * deg });
      }
      // 2: Tethys
      {
        const lam = (285.306 + 190.69791226 * t1 + 2.063 * Math.sin(W0) + 0.03409 * Math.sin(3 * W0) + 0.001015 * Math.sin(5 * W0)) * deg;
        s4.push({ lam, r: 4.880998, gam: 1.0976 * deg, Om: (111.33 - 72.2441 * t2) * deg });
      }
      // 3: Dione
      {
        const L = (254.712 + 131.53493193 * t1 - 0.0215 * Math.sin(W1) - 0.01733 * Math.sin(W2)) * deg;
        const p = (174.8 + 30.82 * t2) * deg, M = L - p;
        const C = (0.24717 * Math.sin(M) + 0.00033 * Math.sin(2 * M)) * deg;
        s4.push({ lam: L + C, r: 6.24871 / (1 + 0.002157 * Math.cos(M + C)), gam: 0.0139 * deg, Om: (232 - 30.27 * t2) * deg });
      }
      // 4: Rhea
      {
        const pR = (342.7 + 10.057 * t2) * deg;
        const a1 = 0.000265 * Math.sin(pR) + 0.001 * Math.sin(W4);
        const a2 = 0.000265 * Math.cos(pR) + 0.001 * Math.cos(W4);
        const N = (345 - 10.057 * t2) * deg;
        const lamP = (359.244 + 79.6900472 * t1 + 0.086754 * Math.sin(N)) * deg;
        const inc = (28.0362 + 0.346898 * Math.cos(N) + 0.0193 * Math.cos(W3)) * deg;
        const Om = (168.8034 + 0.736936 * Math.sin(N) + 0.041 * Math.sin(W3)) * deg;
        s4.push(subr(lamP, Math.atan2(a1, a2), Math.hypot(a1, a2), 8.725924, Om, inc));
      }
      // 5: Titan
      {
        const L = (261.1582 + 22.57697855 * t4 + 0.074025 * Math.sin(W3)) * deg;
        const iP = (27.45141 + 0.295999 * Math.cos(W3)) * deg;
        const OmP = (168.66925 + 0.628808 * Math.sin(W3)) * deg;
        const siP = Math.sin(iP), ciP = Math.cos(iP);
        const sOW8 = Math.sin(OmP - W8), cOW8 = Math.cos(OmP - W8);
        const a1 = Math.sin(W7) * sOW8, a2 = Math.cos(W7) * siP - Math.sin(W7) * ciP * cOW8;
        const psi = Math.atan2(a1, a2), s = Math.hypot(a1, a2);
        let g = W4 - OmP - psi, varpi = W4;
        const s2g0 = Math.sin(205.7246 * deg), c2g0 = Math.cos(205.7246 * deg);
        for (let it = 0; it < 3; it++) {
          varpi = W4 + 0.37515 * deg * (Math.sin(2 * g) - s2g0);
          g = varpi - OmP - psi;
        }
        const eP = 0.029092 + 0.00019048 * (Math.cos(2 * g) - c2g0);
        const qq = 2 * (W5 - varpi);
        const theta = Math.atan2(siP * sOW8, Math.cos(W7) * siP * cOW8 - Math.sin(W7) * ciP) + W8;
        const sq = Math.sin(qq), cq = Math.cos(qq);
        const e = eP + 0.002778797 * eP * cq;
        const p = varpi + 0.159215 * deg * sq;
        const u = 2 * W5 - 2 * theta + psi;
        const h = 0.9375 * eP * eP * sq + 0.1875 * s * s * Math.sin(2 * (W5 - theta));
        const lamP = L - 0.254744 * deg * (e1 * Math.sin(W6) + 0.75 * e1 * e1 * Math.sin(2 * W6) + h);
        const inc = iP + 0.031843 * deg * s * Math.cos(u);
        const Om = OmP + 0.031843 * deg * s * Math.sin(u) / siP;
        s4.push(subr(lamP, p, e, 20.216193, Om, inc));
      }
      // 6: Iapetus
      {
        const L = (261.1582 + 22.57697855 * t4) * deg;
        const vpP = (91.796 + 0.562 * t7) * deg;
        const psiI = (4.367 - 0.195 * t7) * deg;
        const thetaI = (146.819 - 3.198 * t7) * deg;
        const phiI = (60.47 + 1.521 * t7) * deg;
        const PhiI = (205.055 - 2.091 * t7) * deg;
        const epI = 0.028298 + 0.001156 * t11;
        const vp0 = (352.91 + 11.71 * t11) * deg;
        const mu = (76.3852 + 4.53795125 * t10) * deg;
        const ipI = (18.4602 - 0.9518 * t11 - 0.072 * t11 * t11 + 0.0054 * t11 * t11 * t11) * deg;
        const OmpI = (143.198 - 3.919 * t11 + 0.116 * t11 * t11 + 0.008 * t11 * t11 * t11) * deg;
        const l = mu - vp0, g = vp0 - OmpI - psiI, g1 = vp0 - OmpI - phiI;
        const ls = W5 - vpP, gs = vpP - thetaI, lT = L - W4, gT = W4 - PhiI;
        const u1 = 2 * (l + g - ls - gs), u2 = l + g1 - lT - gT, u3 = l + 2 * (g - ls - gs), u4 = lT + gT - g1, u5 = 2 * (ls + gs);
        const aI = 58.935028 + 0.004638 * Math.cos(u1) + 0.058222 * Math.cos(u2);
        const eI = epI - 0.0014097 * Math.cos(g1 - gT) + 0.0003733 * Math.cos(u5 - 2 * g) + 0.000118 * Math.cos(u3) + 0.0002408 * Math.cos(l) + 0.0002849 * Math.cos(l + u2) + 0.000619 * Math.cos(u4);
        const wI = (0.08077 * Math.sin(g1 - gT) + 0.02139 * Math.sin(u5 - 2 * g) - 0.00676 * Math.sin(u3) + 0.0138 * Math.sin(l) + 0.01632 * Math.sin(l + u2) + 0.03547 * Math.sin(u4)) * deg;
        const pI = vp0 + wI / epI;
        const lamPI = mu - (0.04299 * Math.sin(u2) + 0.00789 * Math.sin(u1) + 0.06312 * Math.sin(ls) + 0.00295 * Math.sin(2 * ls) + 0.02231 * Math.sin(u5) - 0.0065 * Math.sin(u5 + psiI)) * deg;
        const incI = ipI + (0.04204 * Math.cos(u5 + psiI) + 0.00235 * Math.cos(l + g1 + lT + gT + phiI) + 0.0036 * Math.cos(u2 + phiI)) * deg;
        const wpI = (0.04204 * Math.sin(u5 + psiI) + 0.00235 * Math.sin(l + g1 + lT + gT + phiI) + 0.00358 * Math.sin(u2 + phiI)) * deg;
        const OmI = OmpI + wpI / Math.sin(ipI);
        s4.push(subr(lamPI, pI, eI, aI, OmI, incI));
      }
      const sL0 = Math.sin(lam0), cL0 = Math.cos(lam0), sB0 = Math.sin(bet0), cB0 = Math.cos(bet0);
      const rotToSky = (X, Y, Z) => {
        let a = X, b = c1 * Y - s1 * Z, c = s1 * Y + c1 * Z;
        const a2 = c2 * a - s2 * b, b2 = s2 * a + c2 * b;
        const A = a2 * sL0 - b2 * cL0, b3 = a2 * cL0 + b2 * sL0;
        return [A, b3 * cB0 + c * sB0, c * cB0 - b3 * sB0];
      };
      const [A0, , C0] = rotToSky(0, 0, 1);
      const D = Math.atan2(A0, C0);
      const sD = Math.sin(D), cD = Math.cos(D);
      const moons = s4.map(m => {
        const u = m.lam - m.Om, w = m.Om - 168.8112 * deg;
        const su = Math.sin(u), cu = Math.cos(u), sw = Math.sin(w), cw = Math.cos(w), sg = Math.sin(m.gam), cg = Math.cos(m.gam);
        const X = m.r * (cu * cw - su * cg * sw), Y = m.r * (su * cw * cg + cu * sw), Z = m.r * su * sg;
        const [A, B, C] = rotToSky(X, Y, Z);
        return { X: A * cD - C * sD, Y: A * sD + C * cD, Z: B };
      });
      return { B_rad, moons };
    }

    function getRealPlanetPhaseData(id) {
      if (id === 'moon') return getMoonPhaseData();
      const orb = PLANET_ORBITS[id];
      const earth = PLANET_ORBITS.earth;
      if (!orb) return null;
      const dJ2000 = (Date.now() - Date.UTC(2000, 0, 1, 12, 0, 0)) / 86400000;
      const lonE = ((earth.L0 + (360 / earth.period) * dJ2000) * Math.PI) / 180;
      const lonP = ((orb.L0 + (360 / orb.period) * dJ2000) * Math.PI) / 180;
      const xe = earth.a * Math.cos(lonE), ye = earth.a * Math.sin(lonE);
      const xp = orb.a * Math.cos(lonP), yp = orb.a * Math.sin(lonP);
      // Vector Planet -> Sun (-xp, -yp) and Planet -> Earth (xe-xp, ye-yp)
      const sx = -xp, sy = -yp;
      const ex = xe - xp, ey = ye - yp;
      const sLen = Math.hypot(sx, sy), eLen = Math.hypot(ex, ey);
      const dot = (sx * ex + sy * ey) / (sLen * eLen);
      const cross = (sx * ey - sy * ex) / (sLen * eLen);
      const phaseAngleFromEarth = Math.atan2(cross, dot); // 0 = Full (Sun behind Earth), PI = New (Sun behind planet)
      const illum = Math.round(((1 + Math.max(-1, Math.min(1, dot))) / 2) * 100);
      // Convert to light angle convention: 0 = behind target, PI = from Earth
      const lightAngle = Math.PI - phaseAngleFromEarth;
      return { angle: lightAngle, illum };
    }

    function detectLang() {
      const saved = localStorage.getItem('ss_lang');
      if (saved) return saved;
      const c = ((tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.language_code) || 'ru').toLowerCase();
      return c.startsWith('uk') ? 'ua' : c.startsWith('ru') ? 'ru' : 'en';
    }
    let currentLang = detectLang();

    function saveState() {
      localStorage.setItem('ss_points', String(Math.floor(points)));
      localStorage.setItem('ss_scopes', JSON.stringify(ownedScopes));
      localStorage.setItem('ss_tripods', JSON.stringify(ownedTripods));
      localStorage.setItem('ss_eq_tripod', equippedTripod);
      localStorage.setItem('ss_locs', JSON.stringify(ownedLocations));
      localStorage.setItem('ss_eq_loc', equippedLocation);
      localStorage.setItem('ss_eq_scope', equippedScope);
      localStorage.setItem('ss_optics', JSON.stringify(ownedOptics));
      localStorage.setItem('ss_eq_ep', equippedEp);
      localStorage.setItem('ss_eq_barlow', equippedBarlow);
      localStorage.setItem('ss_barlow', getBarlowFactor() > 1 ? '1' : '0');
      localStorage.setItem('ss_uhc', uhcActive ? '1' : '0');
      localStorage.setItem('ss_vcam', videoCamActive ? '1' : '0');
      localStorage.setItem('ss_reticle', showReticle ? '1' : '0');
      localStorage.setItem('ss_constellations', showConstellations ? '1' : '0');
      localStorage.setItem('ss_time_hours', skyTimeHours.toFixed(4));
      localStorage.setItem('ss_eq_track', eqTracking ? '1' : '0');
      localStorage.setItem('ss_weather', String(weatherMode));
      localStorage.setItem('ss_quests_v1', JSON.stringify(questProgress));
      localStorage.setItem('ss_nightvision', nightVision ? '1' : '0');
      localStorage.setItem('ss_sound', soundEnabled ? '1' : '0');
      localStorage.setItem('ss_haptic', hapticEnabled ? '1' : '0');
      localStorage.setItem('ss_atlas', JSON.stringify(atlas));
      localStorage.setItem('ss_guide', guideEnabled ? '1' : '0');
      localStorage.setItem('ss_lang', currentLang);
    }

    function showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(window._tt);
      window._tt = setTimeout(() => el.classList.remove('show'), 2200);
    }


    function getScope() {
      const sc = TELESCOPES.find(s => s.id === equippedScope);
      if (sc && (!sc.adminOnly || isOwnerAdmin())) return sc;
      return TELESCOPES[0];
    }
    function getMinScopeFov() {
      return getScope().adminOnly ? 0.00012 : 0.0055;
    }
    function getTripod() { return TRIPODS.find(t => t.id === equippedTripod) || TRIPODS[0]; }
    function getMaxTripodTier() { return ownedTripods.reduce((mx, tid) => Math.max(mx, (TRIPODS.find(t => t.id === tid) || {}).tier || 1), 1); }
    function clampScopeAlt(altDeg) {
      const tr = getTripod();
      if (tr.full360) return ((altDeg % 360) + 360) % 360;
      return Math.max(tr.minAlt, Math.min(tr.maxAlt, altDeg));
    }
    function getEp() {
      const ep = EYEPIECES.find(e => e.id === equippedEp);
      if (ep && (!ep.adminOnly || isOwnerAdmin())) return ep;
      return EYEPIECES.find(e => e.id === 'ep25') || EYEPIECES[0];
    }

    function getMaxUsefulMag(sc = getScope(), locId = equippedLocation) {
      if (sc.adminOnly) return 1000000;
      const baseMult = sc.tier <= 1 ? 1.5 : sc.tier === 2 ? 1.8 : 2.0;
      const locMult = locId === 'orbit' ? 1.35 : locId === 'mountain' ? 1.1 : locId === 'balcony' ? 0.85 : 1.0;
      return Math.round(sc.aperture * baseMult * locMult);
    }
    function getMagnification() {
      const sc = getScope();
      const ep = getEp();
      return Math.round((sc.focal / ep.focal) * getBarlowFactor());
    }

    // ================= THREE.JS 3D SKY ENGINE =================
