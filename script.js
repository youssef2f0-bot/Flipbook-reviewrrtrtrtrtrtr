document.addEventListener('DOMContentLoaded', () => {
  const isRTL = true; // قراءة من اليمين لليسار

  const shell = document.getElementById('bookShell');
  const viewport = document.getElementById('viewport');
  const panWrap = document.getElementById('panwrap');
  const scaleWrap = document.getElementById('scalewrap');
  const bookEl = document.getElementById('flipbook');

  const btnForward = document.getElementById('nextBtn');  // التالي (RTL)
  const btnBack = document.getElementById('prevBtn');     // السابق (RTL)
  const indicator = document.getElementById('indicator');
  const audio = document.getElementById('flipSnd');

  const fsBtn = document.getElementById('fsBtn');
  const zoomInBtn = document.getElementById('zoomInBtn');
  const zoomOutBtn = document.getElementById('zoomOutBtn');
  const zoomResetBtn = document.getElementById('zoomResetBtn');

  // أبعاد A4 صفحة مفردة
  const A4_W = 595;
  const A4_H = 842;
  const RATIO = A4_H / A4_W; // نسبة صفحة واحدة

  // متغيرات حجم الكتاب
  let baseWidthPx = 0;     // عرض صفحة واحدة
  let baseHeightPx = 0;    // ارتفاع صفحة واحدة
  let targetWidth = 0;     // العرض الفعلي للحاوية (يأخذ في الاعتبار فرد/مزدوج)
  let targetHeight = 0;    // الارتفاع الفعلي للحاوية

  // حالة التكبير/التحريك
  const MIN_SCALE = 1;
  const MAX_SCALE = 3;
  const SCALE_STEP = 0.2;
  let scale = 1;
  let panX = 0, panY = 0;

  // ترقيم أسفل الصفحات الداخلية قبل التهيئة
  const sourcePages = bookEl.querySelectorAll('.page');
  let pageNum = 0;
  sourcePages.forEach((p) => {
    if (!p.classList.contains('cover')) {
      pageNum += 1;
      const footer = document.createElement('div');
      footer.className = 'page-footer';
      footer.textContent = 'صفحة ' + pageNum;
      p.appendChild(footer);
    }
  });

  // تهيئة المكتبة — RTL + استعمال صفحة واحدة تلقائيًا في الوضع الطولي
  const pageFlip = new St.PageFlip(bookEl, {
    width: A4_W,
    height: A4_H,
    size: 'stretch',
    minWidth: 120,
    maxWidth: 3000,
    minHeight: Math.round(120 * RATIO),
    maxHeight: Math.round(3000 * RATIO),
    maxShadowOpacity: 0.6,
    showCover: false,
    mobileScrollSupport: true,
    flippingTime: 800,
    useMouseWheel: false,
    swipeDistance: 30,
    direction: 'rtl',
    usePortrait: true
  });

  // تحميل الصفحات من الـ HTML
  pageFlip.loadFromHTML(sourcePages);

  // ابدأ من الصفحة الأولى (RTL = آخر اندكس)
  if (isRTL) {
    const lastPageIndex = pageFlip.getPageCount() - 1;
    pageFlip.turnToPage(lastPageIndex);
  }

  // Helpers المكتبة
  const getTotal = () => pageFlip.getPageCount();
  const getIndex = () => pageFlip.getCurrentPageIndex();
  const readingNumber = () => {
    const total = getTotal();
    const idx = getIndex();
    return isRTL ? (total - idx) : (idx + 1);
  };
  const canGoForward = () => {
    const idx = getIndex(), total = getTotal();
    return isRTL ? idx > 0 : idx < total - 1;
  };
  const canGoBackward = () => {
    const idx = getIndex(), total = getTotal();
    return isRTL ? idx < total - 1 : idx > 0;
  };

  function updateIndicator() {
    indicator.textContent = `${readingNumber()} / ${getTotal()} • ${Math.round(scale * 100)}%`;
    btnForward.disabled = !canGoForward();
    btnBack.disabled = !canGoBackward();
  }

  function playFlipSound() {
    if (!audio) return;
    try { audio.currentTime = 0; audio.play().catch(() => {}); } catch {}
  }

  // هل نعرض صفحة واحدة؟ (للهواتف/الوضع الطولي)
  function isSinglePageLayout() {
    return window.innerWidth < 900 || window.innerHeight > window.innerWidth;
  }

  // حساب الحجم الأساسي — يتجاهل الهيدر داخل ملء الشاشة
  function computeBaseWidth() {
    const viewportWidth = Math.min(window.innerWidth, document.documentElement.clientWidth);
    const viewportHeight = Math.min(window.innerHeight, document.documentElement.clientHeight);

    const factor = isSinglePageLayout() ? 1 : 2;
    const inFs = isActuallyFullscreen();

    const maxWidth = viewportWidth * (inFs ? 0.98 : 0.92);
    const header = document.querySelector('.app-header');
    const headerH = inFs ? 0 : (header ? header.offsetHeight : 0);
    const reserved = inFs ? 40 : 110;

    const maxHeight = Math.max(200, (viewportHeight - headerH - reserved));
    const pageWidthByW = maxWidth / factor;
    const pageWidthByH = maxHeight / RATIO;
    const MIN_PAGE_W = 140;

    baseWidthPx = Math.max(MIN_PAGE_W, Math.min(pageWidthByW, pageWidthByH, 900));
    baseHeightPx = Math.round(baseWidthPx * RATIO);
  }

  // تحديث حجم الكتاب + الحاويات
  function updateBookSize() {
    const factor = isSinglePageLayout() ? 1 : 2;
    targetWidth = Math.round(baseWidthPx * factor);
    targetHeight = baseHeightPx;

    // أبعاد الكتاب
    bookEl.style.width = targetWidth + 'px';
    bookEl.style.height = targetHeight + 'px';

    // أبعاد الـ viewport والحاويات
    viewport.style.width = targetWidth + 'px';
    viewport.style.height = targetHeight + 'px';
    panWrap.style.width = targetWidth + 'px';
    panWrap.style.height = targetHeight + 'px';
    scaleWrap.style.width = targetWidth + 'px';
    scaleWrap.style.height = targetHeight + 'px';

    // في ملء الشاشة اجعل الحاوية تملا الشاشة وتوسّط المحتوى
    if (isActuallyFullscreen()) {
      shell.style.width = '100vw';
      shell.style.height = '100vh';
    } else {
      shell.style.width = targetWidth + 'px';
      shell.style.height = targetHeight + 'px';
    }

    // اطلب من المكتبة تحديث المقاسات
    if (typeof pageFlip.update === 'function') pageFlip.update();

    // إعادة ضبط الحدود وتطبيق التحويلات
    clampPanAndApply();

    // تحديث المؤشر
    updateIndicator();
  }

  function refreshLayoutCentered() {
    computeBaseWidth();
    updateBookSize();
  }

  // تطبيق التحويلات + قيود التحريك
  function clamp(v, min, max) { return Math.max(min, Math.min(v, max)); }
  function clampPanAndApply() {
    const vpW = viewport.clientWidth;
    const vpH = viewport.clientHeight;
    const sW = targetWidth * scale;
    const sH = targetHeight * scale;

    if (sW <= vpW) panX = Math.round((vpW - sW) / 2);
    else panX = clamp(panX, vpW - sW, 0);

    if (sH <= vpH) panY = Math.round((vpH - sH) / 2);
    else panY = clamp(panY, vpH - sH, 0);

    panWrap.style.transform = `translate3d(${panX}px, ${panY}px, 0)`;
    scaleWrap.style.transform = `scale(${scale})`;

    viewport.classList.toggle('zoomed', scale > 1 + 1e-6);
    updateZoomButtonsState();
    updateIndicator();
  }

  // تكبير/تصغير
  function setScale(newScale, cx, cy) {
    const rect = viewport.getBoundingClientRect();
    const centerX = (typeof cx === 'number') ? cx : rect.width / 2;
    const centerY = (typeof cy === 'number') ? cy : rect.height / 2;

    const prev = scale;
    newScale = clamp(newScale, MIN_SCALE, MAX_SCALE);
    if (Math.abs(newScale - prev) < 1e-6) { updateZoomButtonsState(); return; }

    // احفظ النقطة تحت المؤشر قبل التكبير
    const contentX = (centerX - panX) / prev;
    const contentY = (centerY - panY) / prev;

    scale = newScale;

    // اضبط الـ pan لتثبيت نفس النقطة تحت المؤشر
    panX = centerX - contentX * scale;
    panY = centerY - contentY * scale;

    clampPanAndApply();
  }

  function zoomIn(cx, cy) { setScale(scale + SCALE_STEP, cx, cy); }
  function zoomOut(cx, cy) { setScale(scale - SCALE_STEP, cx, cy); }

  // إعادة العرض الأصلي بالكامل (بدون أي زووم) + إظهار الصفحة كاملة
  function hardResetZoom(skipClamp) {
    scale = 1;
    panX = 0;
    panY = 0;
    viewport.classList.remove('zoomed');
    scaleWrap.style.transform = 'scale(1)';
    panWrap.style.transform = 'translate3d(0,0,0)';
    updateZoomButtonsState();
    updateIndicator();
    if (!skipClamp) requestAnimationFrame(() => clampPanAndApply());
  }

  // استرجاع العرض الأصلي قبل أي زوم وإظهار الصفحة كاملة
  function restoreInitialView() {
    // صفّر الزووم ثم أعد حساب وتطبيق حجم الكتاب المناسب للنافذة الحالية
    hardResetZoom(true);
    requestAnimationFrame(() => {
      refreshLayoutCentered();
      requestAnimationFrame(() => clampPanAndApply());
    });
  }

  function updateZoomButtonsState() {
    zoomOutBtn.disabled = scale <= MIN_SCALE + 1e-6;
    zoomInBtn.disabled = scale >= MAX_SCALE - 1e-6;
    zoomResetBtn.disabled = Math.abs(scale - 1) < 1e-6;
  }

  // فور التحميل — البداية متمركزة وغير مكبّرة
  refreshLayoutCentered();

  // على قلب الصفحة — صوت + تحديث المؤشر
  pageFlip.on('flip', () => {
    playFlipSound();
    requestAnimationFrame(() => updateIndicator());
  });

  // تنقّل (RTL): التالي = flipPrev، السابق = flipNext
  const goForward = () => isRTL ? pageFlip.flipPrev() : pageFlip.flipNext();
  const goBackward = () => isRTL ? pageFlip.flipNext() : pageFlip.flipPrev();

  // أزرار التنقّل
  btnForward.addEventListener('click', goForward);
  btnBack.addEventListener('click', goBackward);

  // لوحة المفاتيح
  window.addEventListener('keydown', (e) => {
    const lower = e.key.toLowerCase();

    if (lower === 'f') {
      if (isActuallyFullscreen()) exitFullscreen(); else enterFullscreen();
      return;
    }
    if (lower === 'escape' || e.key === '0') {
      restoreInitialView();
      return;
    }
    if (e.key === '+' || e.key === '=' ) { zoomIn(); return; }
    if (e.key === '-' || e.key === '–') { zoomOut(); return; }

    if (e.key === 'ArrowLeft') {
      if (scale > 1) { panX -= 80; clampPanAndApply(); }
      else { goForward(); }
    } else if (e.key === 'ArrowRight') {
      if (scale > 1) { panX += 80; clampPanAndApply(); }
      else { goBackward(); }
    }
  });

  // Ripple للأزرار + ربط وظائف الزوم
  [zoomInBtn, zoomOutBtn, zoomResetBtn, fsBtn].forEach(btn => {
    btn.addEventListener('click', (e) => {
      const rect = btn.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      const span = document.createElement('span');
      span.className = 'ripple';
      span.style.width = span.style.height = size + 'px';
      span.style.left = (e.clientX - rect.left - size / 2) + 'px';
      span.style.top = (e.clientY - rect.top - size / 2) + 'px';
      btn.appendChild(span);
      setTimeout(() => span.remove(), 600);
    });
  });
  zoomInBtn.addEventListener('click', () => zoomIn());
  zoomOutBtn.addEventListener('click', () => zoomOut());

  // الزر المعدّل: يعيد المقاس الأصلي ويظهر الصفحة كاملة
  zoomResetBtn.addEventListener('click', restoreInitialView);

  // Wheel: تكبير مع Ctrl/⌘، وإلا تحريك أثناء التكبير
  viewport.addEventListener('wheel', (e) => {
    if (e.target.closest('.controls')) return;
    if (e.ctrlKey || e.metaKey) {
      const rect = viewport.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const step = (e.deltaY < 0) ? SCALE_STEP : -SCALE_STEP;
      setScale(scale + step, cx, cy);
      e.preventDefault();
      e.stopPropagation();
    } else if (scale > 1) {
      panX -= e.deltaX;
      panY -= e.deltaY;
      clampPanAndApply();
      e.preventDefault();
      e.stopPropagation();
    }
  }, { passive: false });

  // دبل كليك: تكبير للنقطة أو إعادة
  viewport.addEventListener('dblclick', (e) => {
    const rect = viewport.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    if (scale < 1.1) setScale(Math.min(2, MAX_SCALE), cx, cy);
    else restoreInitialView();
  });

  // سحب/تحريك + Pinch-to-zoom عبر Pointer Events
  const pointers = new Map();
  let isDragging = false;
  let isPinching = false;
  let dragStartX = 0, dragStartY = 0, startPanX = 0, startPanY = 0;
  let pinchStartDist = 0, pinchStartScale = 1;
  let pinchCenter = { x: 0, y: 0 };

  function dist(a, b) {
    const dx = b.clientX - a.clientX, dy = b.clientY - a.clientY;
    return Math.hypot(dx, dy);
  }
  function mid(a, b) { return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; }

  viewport.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.controls') || e.target.closest('.nav-arrow')) return;
    pointers.set(e.pointerId, e);

    if (pointers.size === 2) {
      const [p1, p2] = Array.from(pointers.values());
      isPinching = true;
      pinchStartDist = dist(p1, p2);
      pinchStartScale = scale;
      const m = mid(p1, p2);
      const rect = viewport.getBoundingClientRect();
      pinchCenter = { x: m.x - rect.left, y: m.y - rect.top };
      viewport.style.touchAction = 'none';
      e.preventDefault(); e.stopPropagation();
    } else if (scale > 1) {
      isDragging = true;
      dragStartX = e.clientX; dragStartY = e.clientY;
      startPanX = panX; startPanY = panY;
      panWrap.classList.add('grabbing');
      try { viewport.setPointerCapture(e.pointerId); } catch {}
      e.preventDefault(); e.stopPropagation();
    }
  });

  viewport.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e);

    if (isPinching && pointers.size >= 2) {
      const [p1, p2] = Array.from(pointers.values());
      const d = dist(p1, p2);
      const ratio = d / (pinchStartDist || 1e-6);
      const newScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, pinchStartScale * ratio));
      setScale(newScale, pinchCenter.x, pinchCenter.y);
      e.preventDefault(); e.stopPropagation();
      return;
    }

    if (isDragging) {
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      panX = startPanX + dx;
      panY = startPanY + dy;
      clampPanAndApply();
      e.preventDefault(); e.stopPropagation();
    }
  });

  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => {
    viewport.addEventListener(ev, (e) => {
      if (pointers.has(e.pointerId)) pointers.delete(e.pointerId);
      if (isPinching && pointers.size < 2) {
        isPinching = false;
        viewport.style.touchAction = '';
      }
      if (isDragging) {
        isDragging = false;
        panWrap.classList.remove('grabbing');
      }
      try { viewport.releasePointerCapture(e.pointerId); } catch {}
    });
  });

  // تحديث القياسات عند تغيير حجم النافذة
  window.addEventListener('resize', () => {
    refreshLayoutCentered();
  });

  // فك قفل الصوت على أول لمسة (مهم لـ iOS وبعض المتصفحات)
  const unlockAudio = () => {
    if (!audio) return;
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => { audio.pause(); audio.currentTime = 0; }).catch(() => {});
    }
    window.removeEventListener('pointerdown', unlockAudio);
  };
  window.addEventListener('pointerdown', unlockAudio);

  // ملء الشاشة + fallback + معالجة الخروج لتصفير الزووم وإرجاع المقاس الأصلي
  async function enterFullscreen() {
    try {
      if (shell.requestFullscreen) {
        await shell.requestFullscreen();
      } else if (shell.webkitRequestFullscreen) {
        await shell.webkitRequestFullscreen();
      } else {
        // Fallback
        shell.classList.add('pseudo-fullscreen');
        onFsChange(); // معالجة يدوية
      }
    } catch {
      shell.classList.add('pseudo-fullscreen');
      onFsChange();
    }
  }
  async function exitFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.webkitFullscreenElement) {
        await document.webkitExitFullscreen();
      } else {
        // Fallback
        shell.classList.remove('pseudo-fullscreen');
        onFsChange();
      }
    } catch {
      shell.classList.remove('pseudo-fullscreen');
      onFsChange();
    }
  }
  function isActuallyFullscreen() {
    return document.fullscreenElement === shell ||
           document.webkitFullscreenElement === shell ||
           shell.classList.contains('pseudo-fullscreen');
  }

  // توحيد المعالجة عند تغير وضع ملء الشاشة
  function onFsChange() {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      shell.classList.remove('pseudo-fullscreen'); // خرجنا من الـ fallback
    }

    // 1) إعادة العرض الأصلي بالكامل (بدون زووم)
    hardResetZoom(true);

    // 2) إعادة حساب المقاس المناسب للحالة الجديدة وتطبيقه
    requestAnimationFrame(() => {
      refreshLayoutCentered();
      requestAnimationFrame(() => clampPanAndApply());
    });

    // 3) ضمان إضافي بعد ~100ms
    setTimeout(() => refreshLayoutCentered(), 100);
  }

  // الاستماع لتغيرات ملء الشاشة
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);

  fsBtn.addEventListener('click', () => {
    if (isActuallyFullscreen()) exitFullscreen(); else enterFullscreen();
  });

  // أظهر شريط الأدوات بأنيميشن دخول
  requestAnimationFrame(() => {
    document.querySelector('.controls')?.classList.add('show');
  });
});