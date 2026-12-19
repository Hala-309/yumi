/* واجهة التطبيق: اليوم، المواد، مهامي، الإعدادات */
(function () {
  'use strict';
  var Y = window.Y;
  var KEY = 'yawmi-desktop-v1';
  var LV = Y.LV;

  /* ---------- الحالة ---------- */
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return Y.normalize(JSON.parse(raw));
    } catch (e) { /* يبدأ بالأساسيات */ }
    return Y.defaultState();
  }
  var S = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* التخزين غير متاح */ } }

  var copyText = '';
  var UI = { page: 'today', sel: new Date().getDay(), course: null, form: null, msg: '', armReset: false, armDel: false };

  /* ---------- أدوات ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nowMin() { var n = new Date(); return n.getHours() * 60 + n.getMinutes() + n.getSeconds() / 60; }
  function todayDate() { var t = new Date(); t.setHours(0, 0, 0, 0); return t; }
  function weekDates() {
    var t = todayDate(), arr = [];
    for (var i = 0; i < 7; i++) { var d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + i); arr[d.getDay()] = d; }
    return arr;
  }
  function cdText(mins) {
    mins = Math.max(0, Math.round(mins));
    var h = Math.floor(mins / 60), m = mins % 60;
    return h ? h + ' س و' + m + ' د' : m + ' د';
  }

  /* ---------- الشريط الجانبي ---------- */
  function nextPrayer() {
    var d = todayDate(), p = Y.dayPrayers(S, d), n = nowMin();
    var keys = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
    for (var i = 0; i < keys.length; i++) if (p[keys[i]] > n) return { k: keys[i], t: p[keys[i]], diff: p[keys[i]] - n, tomorrow: false };
    var t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1), p2 = Y.dayPrayers(S, t);
    return { k: 'fajr', t: p2.fajr, diff: p2.fajr + 1440 - n, tomorrow: true };
  }
  function overflowCount() {
    var w = weekDates(), c = 0;
    for (var i = 0; i < 7; i++) if (Y.buildDay(S, w[i]).unsched.length) c++;
    return c;
  }
  function renderSide() {
    var np = nextPrayer(), over = overflowCount();
    var nav = [['today', 'اليوم'], ['courses', 'المواد'], ['tasks', 'مهامي'], ['settings', 'الإعدادات']];
    $('side').innerHTML =
      '<div class="brand">يومي على الصلاة<small>' + esc(Y.cityOf(S.city).n) + '</small></div>' +
      '<nav class="nav" aria-label="التنقل">' + nav.map(function (n) {
        return '<button type="button" data-nav="' + n[0] + '"' + (UI.page === n[0] ? ' aria-current="page"' : '') + '>' + n[1] +
          (n[0] === 'today' && over ? '<span class="cnt" title="أيام فيها مهام ما اتسع لها وقت">' + over + '</span>' : '') + '</button>';
      }).join('') + '</nav>' +
      '<div class="nextbox" id="nextbox" aria-live="polite"></div>';
    updateNext();
  }
  function updateNext() {
    var box = $('nextbox'); if (!box) return;
    var np = nextPrayer();
    box.innerHTML = '<div class="lbl">الصلاة الجاية</div><div class="pn">' + Y.PRAYER_NAMES[np.k] + '</div>' +
      '<div class="tm">' + Y.fmt(np.t) + (np.tomorrow ? ' (بكرة)' : '') + '</div><div class="cd">بعد ' + cdText(np.diff) + '</div>';
  }

  /* ---------- شاشة اليوم ---------- */
  function renderToday() {
    var wd = weekDates(), date = wd[UI.sel], today = todayDate();
    var isToday = Y.iso(date) === Y.iso(today), n = nowMin();
    var days = wd.map(function (d) { return Y.buildDay(S, d); });
    var b = days[UI.sel], P = b.p;
    var pr = [['fajr', P.fajr], ['sunrise', P.sunrise], ['dhuhr', P.dhuhr], ['asr', P.asr], ['maghrib', P.maghrib], ['isha', P.isha]];
    var nextK = null;
    if (isToday) for (var i = 0; i < pr.length; i++) if (pr[i][1] > n) { nextK = pr[i][0]; break; }

    var ev = b.ev.slice();
    if (isToday) ev.push({ k: 'now', start: n, ord: 1.5 });
    ev.sort(function (a, c) { return a.start - c.start || a.ord - c.ord; });
    var nextId = null;
    if (isToday) { var cand = ev.filter(function (e) { return e.k === 'anchor' && e.start > n; })[0]; if (cand) nextId = cand.id; }

    var doneN = 0, totalN = 0, lines = [], html = '';
    ev.forEach(function (e) {
      var s = Y.fmt(e.start);
      if (e.k === 'anchor') {
        html += '<li class="row anchor' + (e.id === nextId ? ' next' : '') + '"><div class="t">' + s + '</div><div class="sp"><i></i></div><div class="c"><h3>صلاة ' + e.name + '</h3><p>' + esc(e.note) + '</p></div></li>';
      } else if (e.k === 'slot') {
        html += '<li class="row slot e-' + e.m.e + '"><div class="t">' + s + '<small>' + Y.fmt(e.end) + '</small></div><div class="sp"><i></i></div><div class="c"><div class="slothead"><b>' + e.m.n + '</b><span class="chip">' + e.m.t + '</span><span class="len">' + Y.dur(e.end - e.start) + (e.left >= 10 ? ' · فاضي ' + Y.dur(e.left) : '') + '</span></div></div></li>';
      } else if (e.k === 'task') {
        totalN++; var dn = !!S.done[e.key]; if (dn) doneN++;
        html += '<li class="row task e-' + LV[e.t.level] + (dn ? ' done' : '') + '"><div class="t">' + s + '</div><div class="sp"><i></i></div><div class="c"><button type="button" class="item" data-toggle="' + esc(e.key) + '" aria-pressed="' + dn + '"><span class="chk"></span><span class="nm">' + esc(e.t.name) + (e.part ? ' <span class="part">(جزء)</span>' : '') + '</span><span class="du">' + Y.dur(e.end - e.start) + '</span></button></div></li>';
        lines.push(s + ' — ' + e.t.name + ' (' + Y.dur(e.end - e.start) + ')');
      } else if (e.k === 'fixed') {
        html += '<li class="row task fixed e-' + LV[e.t.level] + '"><div class="t">' + s + '<small>' + Y.fmt(e.end) + '</small></div><div class="sp"><i></i></div><div class="c"><div class="item" style="cursor:default"><span class="chk"></span><span class="nm">' + esc(e.t.name) + '</span><span class="du">وقت ثابت</span></div></div></li>';
        lines.push(s + ' إلى ' + Y.fmt(e.end) + ' — ' + e.t.name);
      } else if (e.k === 'rest') {
        html += '<li class="row minor"><div class="t">' + s + '<small>' + Y.fmt(e.end) + '</small></div><div class="sp"><i></i></div><div class="c"><b>غدا وقيلولة قصيرة</b><br>قيلولة 20 إلى 30 دقيقة ترجّع طاقة النصف الثاني من اليوم.</div></li>';
      } else if (e.k === 'wake') {
        html += '<li class="row minor"><div class="t">' + s + '</div><div class="sp"><i></i></div><div class="c"><b>الاستيقاظ</b><br>اطلعي من السرير مع أول رنة. حركة خفيفة أو دش بارد، ثم وضوء.</div></li>';
      } else if (e.k === 'winddown') {
        html += '<li class="row minor"><div class="t">' + s + '</div><div class="sp"><i></i></div><div class="c"><b>تهدئة قبل النوم</b><br>شاشات مطفية وتجهيز لبكرة وهدوء.</div></li>';
      } else if (e.k === 'sleep') {
        html += '<li class="row minor"><div class="t">' + s + '</div><div class="sp"><i></i></div><div class="c"><b>النوم</b><br>حوالي ' + (Math.round(e.hours * 10) / 10) + ' ساعات نوم حتى الاستيقاظ.</div></li>';
      } else if (e.k === 'now') {
        html += '<li class="row now"><div class="t">الآن</div><div class="sp"><i></i></div><div class="c"><hr></div></li>';
      }
    });
    copyText = Y.DAYS[UI.sel] + ' ' + Y.dateLabel(date) + '\n' + lines.join('\n');

    var tabs = '';
    for (var di = 0; di < 7; di++) {
      var isT = Y.iso(wd[di]) === Y.iso(today);
      tabs += '<button type="button" class="day" role="tab" data-day="' + di + '" aria-selected="' + (di === UI.sel) + '"><span class="dn">' + Y.DAYS[di] + '</span><span class="dd">' + (isT ? 'اليوم' : wd[di].getDate() + '/' + (wd[di].getMonth() + 1)) + '</span>' + (days[di].unsched.length ? '<span class="bad" title="مهام ما اتسع لها وقت">' + days[di].unsched.length + '</span>' : '') + '</button>';
    }

    var strip = '<div class="strip"><div><span>مجدول </span><b>' + Y.dur(b.planned) + '</b></div><div><span>فاضي </span><b>' + Y.dur(b.free) + '</b></div><div><span>خلصتِ </span><b>' + doneN + ' من ' + totalN + '</b></div>';
    if (isToday && nextK) strip += '<div><span>صلاة ' + Y.PRAYER_NAMES[nextK] + ' بعد </span><b>' + cdText(P[nextK] - n) + '</b></div>';
    strip += '</div>';

    var banners = '';
    if (b.examsToday.length) {
      banners += '<div class="banner exam"><p>اختبار اليوم</p><ul>' + b.examsToday.map(function (e) { var c = Y.courseById(e.course); return '<li>' + esc(c ? c.name : '') + ' — ' + esc(e.name) + '</li>'; }).join('') + '</ul></div>';
    }
    if (b.unsched.length) {
      banners += '<div class="banner warn"><p>ما اتسع في هذا اليوم:</p><ul>' + b.unsched.map(function (u) { return '<li>' + esc(u.t.name) + ' (' + Y.dur(u.left) + ')</li>'; }).join('') + '</ul><p class="muted" style="font-weight:400;margin-top:6px">قلّلي مدة مهمة أو انقليها ليوم ثاني من «مهامي» أو «المواد».</p></div>';
    }

    /* العمود الجانبي: اختبارات قريبة + تقدّم المواد */
    var up = (S.exams || []).filter(function (e) { return (e.score == null || e.score === '') && Y.daysTo(e.date, today) != null && Y.daysTo(e.date, today) >= 0; })
      .sort(function (a, c) { return Y.daysTo(a.date, today) - Y.daysTo(c.date, today); }).slice(0, 5);
    var exHtml = up.length ? '<ul class="exlist">' + up.map(function (e) {
      var du = Y.daysTo(e.date, today), c = Y.courseById(e.course);
      return '<li><span>' + esc(c ? c.short : '') + ' — ' + esc(e.name) + '</span><span class="when' + (du <= 7 ? ' soon' : '') + '">' + (du === 0 ? 'اليوم' : 'بعد ' + du + ' يوم') + '</span></li>';
    }).join('') + '</ul>' : '<p class="muted">ما في اختبارات مسجّلة. أضيفيها من تبويب «المواد» وبتصير المراجعة تتكثف قبلها تلقائياً.</p>';

    var prog = {};
    days.forEach(function (dd) {
      dd.ev.forEach(function (e) {
        if (e.k !== 'task' || !e.t.course || String(e.t.id).indexOf('c:') !== 0) return;
        var o = prog[e.t.course] = prog[e.t.course] || { plan: 0, done: 0 };
        var m = e.end - e.start; o.plan += m; if (S.done[e.key]) o.done += m;
      });
    });
    var progHtml = Y.COURSES.filter(function (c) { return prog[c.id]; }).map(function (c) {
      var o = prog[c.id], pct = o.plan ? Math.round(o.done / o.plan * 100) : 0, lvl = LV[(S.cs[c.id] || {}).level || c.level];
      return '<div class="e-' + lvl + '"><div class="pl"><span>' + esc(c.short) + '</span><span>' + Y.dur(o.done) + ' من ' + Y.dur(o.plan) + '</span></div><div class="bar"><i style="width:' + pct + '%"></i></div></div>';
    }).join('');

    $('main').innerHTML =
      '<div class="pagehead"><div><h1>' + Y.DAYS[UI.sel] + ' ' + Y.dateLabel(date, true) + '</h1><p class="sub">' + esc(Y.cityOf(S.city).n) + ' · الأوقات محسوبة ومعدّلة حسب إعداداتك</p></div></div>' +
      '<div class="prayers" aria-label="أوقات الصلاة">' + pr.map(function (x) {
        return '<div' + (x[0] === nextK ? ' class="on"' : '') + '><span class="pn">' + (x[0] === 'dhuhr' && UI.sel === 5 ? 'الجمعة' : Y.PRAYER_NAMES[x[0]]) + '</span><span class="pt">' + Y.fmt(x[1]) + '</span></div>';
      }).join('') + '</div>' +
      '<nav class="days" role="tablist" aria-label="أيام الأسبوع">' + tabs + '</nav>' +
      '<div class="cols"><section aria-label="جدول اليوم">' + banners + strip + '<ol class="tl">' + html + '</ol>' +
      '<div class="btns" style="margin-top:16px"><button type="button" class="btn" id="copyDay">نسخ جدول اليوم</button></div></section>' +
      '<div class="side-col"><section class="card"><h2>اختبارات قريبة</h2>' + exHtml + '</section>' +
      '<section class="card"><h2>دراسة هذا الأسبوع</h2><p class="muted" style="font-size:.88rem">من اليوم ولسبعة أيام. اضغطي على الجلسة في الجدول لما تخلصيها.</p><div class="prog">' + (progHtml || '<p class="muted">لا توجد جلسات دراسة.</p>') + '</div></section></div></div>';
  }

  /* ---------- شاشة المواد ---------- */
  function examRows(filterCourse) {
    var today = todayDate();
    var list = (S.exams || []).filter(function (e) { return !filterCourse || e.course === filterCourse; })
      .sort(function (a, c) { return (a.date || '9999').localeCompare(c.date || '9999'); });
    if (!list.length) return '<p class="muted" style="margin:8px 0">لا توجد اختبارات أو علامات مسجّلة بعد.</p>';
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + (filterCourse ? '' : '<th>المادة</th>') + '<th>الاسم</th><th>الموعد</th><th>العلامة</th><th>من</th><th>الحالة</th><th></th></tr></thead><tbody>' +
      list.map(function (e) {
        var c = Y.courseById(e.course), du = Y.daysTo(e.date, today), has = e.score != null && e.score !== '';
        var st;
        if (has) { var pct = Math.round(+e.score / (+e.max || 100) * 1000) / 10; st = '<span class="pill ' + (pct >= S.target ? 'ok' : 'warn') + '">' + pct + '%</span>'; }
        else if (du == null) st = '<span class="pill">بدون موعد</span>';
        else if (du > 0) st = '<span class="pill' + (du <= 7 ? ' warn' : '') + '">بعد ' + du + ' يوم</span>';
        else if (du === 0) st = '<span class="pill warn">اليوم</span>';
        else st = '<span class="pill warn">فات الموعد، سجّلي العلامة</span>';
        return '<tr>' + (filterCourse ? '' : '<td>' + esc(c ? c.short : '') + '</td>') +
          '<td>' + esc(e.name) + '</td>' +
          '<td><input type="date" data-ex="' + e.id + '" data-f="date" value="' + esc(e.date || '') + '" aria-label="الموعد"></td>' +
          '<td><input type="number" step="0.5" min="0" data-ex="' + e.id + '" data-f="score" value="' + (has ? esc(e.score) : '') + '" aria-label="العلامة"></td>' +
          '<td><input type="number" step="1" min="1" data-ex="' + e.id + '" data-f="max" value="' + esc(e.max) + '" aria-label="العلامة الكاملة"></td>' +
          '<td>' + st + '</td>' +
          '<td><button type="button" class="ic" data-exdel="' + e.id + '" aria-label="حذف">حذف</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function addExamForm(fixedCourse) {
    return '<div class="addrow">' +
      (fixedCourse ? '' : '<div class="fld"><label for="ex_c">المادة</label><select id="ex_c">' + Y.COURSES.map(function (c) { return '<option value="' + c.id + '">' + esc(c.short) + '</option>'; }).join('') + '</select></div>') +
      '<div class="fld"><label for="ex_n">الاسم (نصفي، نهائي، مشروع...)</label><input type="text" id="ex_n" maxlength="40"></div>' +
      '<div class="fld"><label for="ex_d">الموعد</label><input type="date" id="ex_d"></div>' +
      '<div class="fld"><label for="ex_m">من كم</label><input type="number" id="ex_m" value="100" min="1"></div>' +
      '<button type="button" class="btn pri" data-exadd="' + (fixedCourse || '') + '">إضافة</button></div><p class="err" id="ex_err" role="alert"></p>';
  }

  function renderCourses() {
    if (UI.course) return renderCourseDetail(UI.course);
    var g = Y.grades(S), weekly = 0;
    Y.COURSES.forEach(function (c) { var x = S.cs[c.id]; if (x && x.on) weekly += x.weekly; });
    var ov = g.overall, cls = ov == null ? '' : (ov >= S.target ? 'good' : 'bad');
    var cards = Y.COURSES.map(function (c) {
      var x = S.cs[c.id], lvl = LV[x.level], gr = g.per[c.id], info = Y.INFO[c.id];
      var hasSessions = c.weekly > 0 || x.weekly > 0;
      var ctl = '';
      if (c.credits > 0 || c.weekly > 0) {
        ctl = '<div class="stepper"><button type="button" class="ic" data-wk="' + c.id + '" data-d="-15" aria-label="أقل">−</button><b>' + Y.dur(x.weekly) + ' بالأسبوع</b><button type="button" class="ic" data-wk="' + c.id + '" data-d="15" aria-label="أكثر">+</button></div>' +
          '<div class="chips" role="group" aria-label="أيام الدراسة">' + [0, 1, 2, 3, 4, 5, 6].map(function (d) { return '<button type="button" data-cday="' + c.id + '" data-d="' + d + '" aria-pressed="' + (x.days.indexOf(d) > -1) + '">' + Y.DAYS_SHORT[d] + '</button>'; }).join('') + '</div>' +
          '<div class="btns"><select data-clvl="' + c.id + '" aria-label="نوع التركيز">' + Y.LEVELS.map(function (l) { return '<option value="' + l.id + '"' + (x.level === l.id ? ' selected' : '') + '>' + l.n + '</option>'; }).join('') + '</select>' +
          '<label class="chkline"><input type="checkbox" data-con="' + c.id + '"' + (x.on ? ' checked' : '') + '> ضمن الجدول</label></div>';
      } else {
        ctl = '<p class="muted" style="font-size:.9rem">بدون جلسات دراسة؛ حضور ولقاء عملي.</p>';
      }
      return '<article class="course e-' + lvl + (x.on || !hasSessions ? '' : ' off') + '"><div class="top"><div><h3>' + esc(c.name) + '</h3><div class="en">' + esc(c.en) + '</div></div><span class="cr">' + c.credits + ' ساعة</span></div>' +
        (gr ? '<p style="font-size:.9rem">علامتك الحالية: <b>' + (Math.round(gr.pct * 10) / 10) + '%</b></p>' : '') + ctl +
        '<div class="btns"><button type="button" class="btn sm pri" data-open="' + c.id + '">الخطة والمشروع التطبيقي</button></div></article>';
    }).join('');

    $('main').innerHTML =
      '<div class="pagehead"><div><h1>المواد</h1><p class="sub">الفصل الثالث · 18 ساعة معتمدة · الهدف: ' + S.target + '% فما فوق</p></div></div>' +
      '<div class="sumrow">' +
      '<div class="stat ' + cls + '"><div class="v">' + (ov == null ? '—' : (Math.round(ov * 10) / 10) + '%') + '</div><div class="l">معدّلك الحالي (موزون بالساعات)' + (ov != null ? ' · الهدف ' + S.target + '%' : '') + '</div></div>' +
      '<div class="stat"><div class="v">' + Y.dur(weekly) + '</div><div class="l">دراسة أسبوعية مخطّطة</div></div>' +
      '<div class="stat"><div class="v">' + (S.exams || []).filter(function (e) { return e.score == null || e.score === ''; }).length + '</div><div class="l">اختبارات وتسليمات قادمة</div></div></div>' +
      '<div class="rule"><h2 style="font-size:1.05rem">قاعدة الأسبوع لعلامة كاملة وفهم حقيقي</h2><ul>' +
      '<li><b>قبل المحاضرة:</b> تصفّح 10 دقائق لتعرفي الفكرة العامة.</li>' +
      '<li><b>خلال 24 ساعة بعدها:</b> ملخص صفحة وثلاثة أسئلة على نفسك بدون النظر.</li>' +
      '<li><b>الاسترجاع بدل إعادة القراءة:</b> اكتبي أو ارسمي ما تذكرينه ثم صحّحي.</li>' +
      '<li><b>مراجعة على فترات:</b> بعد يوم، 3 أيام، أسبوع، أسبوعين.</li>' +
      '<li><b>الاختبار الذاتي كل سبت</b> (موجود في جدولك) وقبل أي اختبار تتكثف المراجعة تلقائياً قبله بـ 10 أيام.</li></ul></div>' +
      '<div class="cgrid">' + cards + '</div>' +
      '<section class="card" style="margin-top:20px"><h2>الاختبارات والعلامات</h2><p class="muted" style="font-size:.9rem">سجّلي مواعيد الاختبارات والتسليمات لتتكثف المراجعة قبلها، وأدخلي العلامة بعد صدورها لحساب معدلك.</p>' + examRows(null) + addExamForm('') + '</section>';
  }

  function renderCourseDetail(id) {
    var c = Y.courseById(id), info = Y.INFO[id] || {}, x = S.cs[id], lvl = LV[x.level];
    var done = S.proj[id] || [], proj = info.project;
    var steps = proj ? '<ul class="checks">' + proj.steps.map(function (st, i) {
      return '<li><button type="button" data-proj="' + id + '" data-i="' + i + '" aria-pressed="' + (done.indexOf(i) > -1) + '"><span class="bx"></span><span class="tx">' + esc(st) + '</span></button></li>';
    }).join('') + '</ul>' : '';
    var pdone = proj ? Math.round(done.filter(function (i) { return i < proj.steps.length; }).length / proj.steps.length * 100) : 0;
    $('main').innerHTML =
      '<div class="detail e-' + lvl + '"><div class="btns" style="margin-bottom:12px"><button type="button" class="btn sm" data-back="1">رجوع للمواد</button></div>' +
      '<h2>' + esc(c.name) + '</h2><p class="muted" style="direction:ltr;text-align:start">' + esc(c.en) + ' · ' + c.credits + ' credit' + (c.credits === 1 ? '' : 's') + '</p>' +
      '<div class="cols"><div>' +
      '<section class="card"><h2>كيف تدرسين هذه المادة</h2><ul class="bullets">' + (info.how || []).map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ul></section>' +
      (proj ? '<section class="card"><h2>مشروع تطبيقي: ' + esc(proj.title) + '</h2><p class="muted" style="font-size:.9rem">تقدّمك: ' + pdone + '%</p><div class="bar" style="margin:6px 0 4px"><i style="width:' + pdone + '%"></i></div>' + steps + (info.note ? '<div class="note">' + esc(info.note) + '</div>' : '') + '</section>' : '') +
      '</div><div class="side-col">' +
      '<section class="card"><h2>اسألي المدرّس في أول فرصة</h2><ul class="bullets">' + Y.ASK.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></section>' +
      '<section class="card"><h2>اختبارات وعلامات هذه المادة</h2>' + examRows(id) + addExamForm(id) + '</section>' +
      '</div></div></div>';
  }

  /* ---------- شاشة المهام ---------- */
  function renderTasks() {
    var f = UI.form;
    var list = S.tasks.map(function (t, i) {
      var pin = t.pin === 'auto' ? 'تلقائي' : ((Y.slotMeta(t.pin) || {}).n || 'تلقائي') + (t.end ? ' (آخرها)' : '');
      var dtxt = t.days.length === 7 ? 'كل الأيام' : t.days.slice().sort().map(function (d) { return Y.DAYS[d]; }).join('، ');
      var m = t.fixed ? Y.fmt(Y.toMin(t.fixed.s)) + ' إلى ' + Y.fmt(Y.toMin(t.fixed.e)) : Y.dur(t.min);
      return '<div class="trow e-' + LV[t.level] + '"><span class="dot"></span><div style="min-width:0"><span class="tn">' + esc(t.name) + '</span><span class="tm">' + m + ' · ' + dtxt + ' · ' + pin + '</span></div><div class="tb">' +
        '<button type="button" class="ic" data-tmove="' + i + '" data-d="-1" aria-label="رفع الأولوية"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button type="button" class="ic" data-tmove="' + i + '" data-d="1" aria-label="خفض الأولوية"' + (i === S.tasks.length - 1 ? ' disabled' : '') + '>↓</button>' +
        '<button type="button" class="ic" data-tedit="' + i + '">تعديل</button></div></div>';
    }).join('');
    var form = '';
    if (f) {
      var t = f.task || { name: '', min: 30, level: 'medium', days: [0, 1, 2, 3, 4, 6], pin: 'auto', end: false, fixed: null };
      form = '<form class="tf" id="tf" autocomplete="off"><h2>' + (f.task ? 'تعديل المهمة' : 'مهمة جديدة') + '</h2>' +
        '<div class="fld"><label for="fName">اسم المهمة</label><input type="text" id="fName" maxlength="60" value="' + esc(t.name) + '"></div>' +
        '<div class="two"><div class="fld"><label for="fMin">المدة (دقيقة)</label><input type="number" id="fMin" min="5" max="600" step="5" value="' + (t.fixed ? 30 : t.min) + '"></div>' +
        '<div class="fld"><label for="fLevel">نوع المهمة</label><select id="fLevel">' + Y.LEVELS.map(function (l) { return '<option value="' + l.id + '"' + (t.level === l.id ? ' selected' : '') + '>' + l.n + '</option>'; }).join('') + '</select></div></div>' +
        '<div class="fld"><span class="lb">الأيام</span><div class="chips">' + Y.DAYS.map(function (n, i) { return '<label><input type="checkbox" id="fd' + i + '"' + (t.days.indexOf(i) > -1 ? ' checked' : '') + '> ' + n + '</label>'; }).join('') + '</div></div>' +
        '<div class="two"><div class="fld"><label for="fPin">الفترة المفضلة</label><select id="fPin"><option value="auto">تلقائي حسب نوع المهمة</option>' + Y.SLOTS.map(function (m) { return '<option value="' + m.id + '"' + (t.pin === m.id ? ' selected' : '') + '>' + m.n + '</option>'; }).join('') + '</select></div>' +
        '<div class="fld"><span class="lb">مكانها في الفترة</span><label class="chkline"><input type="checkbox" id="fEnd"' + (t.end ? ' checked' : '') + '> في آخر الفترة</label></div></div>' +
        '<label class="chkline"><input type="checkbox" id="fFixed"' + (t.fixed ? ' checked' : '') + '> وقت ثابت (مثل المحاضرات)</label>' +
        '<div class="two" id="fFixedBox"' + (t.fixed ? '' : ' hidden') + '><div class="fld"><label for="fS">من (24 ساعة)</label><input type="text" id="fS" value="' + esc(t.fixed ? t.fixed.s : '08:00') + '" maxlength="5"></div><div class="fld"><label for="fE">إلى (24 ساعة)</label><input type="text" id="fE" value="' + esc(t.fixed ? t.fixed.e : '13:00') + '" maxlength="5"></div></div>' +
        '<p class="err" id="ferr" role="alert"></p><div class="btns"><button type="submit" class="btn pri">حفظ</button><button type="button" class="btn" id="fCancel">إلغاء</button>' +
        (f.task ? '<button type="button" class="btn dng" id="fDel">' + (UI.armDel ? 'اضغطي مرة ثانية للتأكيد' : 'حذف') + '</button>' : '') + '</div></form>';
    }
    $('main').innerHTML =
      '<div class="pagehead"><div><h1>مهامي</h1><p class="sub">الترتيب هو الأولوية: المهمة الأعلى تاخد الوقت أولاً. مهام المواد تُدار من تبويب «المواد».</p></div><div class="btns"><button type="button" class="btn pri" id="tNew">مهمة جديدة</button></div></div>' +
      '<section class="card"><div class="trows">' + list + '</div>' + form + '</section>';
    if (f) {
      var fx = $('fFixed');
      fx.addEventListener('change', function () { $('fFixedBox').hidden = !fx.checked; $('fMin').disabled = fx.checked; });
      $('fMin').disabled = fx.checked;
    }
  }

  /* ---------- الإعدادات ---------- */
  function tstr(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  function renderSettings() {
    var c = Y.cityOf(S.city), d = todayDate(), p = Y.dayPrayers(S, d);
    $('main').innerHTML =
      '<div class="pagehead"><div><h1>الإعدادات</h1><p class="sub">المدينة وطريقة حساب الصلاة والنسخة الاحتياطية.</p></div></div>' +
      '<section class="card"><h2>المدينة والحساب</h2><div class="two" style="margin-top:8px"><div class="fld"><label for="sCity">المدينة</label><select id="sCity">' + Y.CITIES.map(function (x) { return '<option value="' + x.id + '"' + (S.city === x.id ? ' selected' : '') + '>' + x.n + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld"><label for="sMethod">طريقة حساب الفجر والعشاء</label><select id="sMethod">' + Object.keys(Y.METHODS).map(function (k) { return '<option value="' + k + '"' + (S.method === k ? ' selected' : '') + '>' + Y.METHODS[k].n + '</option>'; }).join('') + '</select></div></div>' +
      '<h2 style="margin-top:18px">النوم والاستيقاظ</h2><p class="muted" style="font-size:.9rem">الجدول يبدأ من وقت استيقاظك وينتهي عند وقت نومك.</p><div class="two" style="margin-top:8px"><div class="fld"><label for="sWake">وقت الاستيقاظ</label><input type="time" id="sWake" data-tm="wake" value="' + tstr(S.wake) + '"></div><div class="fld"><label for="sSleep">وقت النوم</label><input type="time" id="sSleep" data-tm="sleep" value="' + tstr(S.sleep) + '"></div></div>' +
      '<h2 style="margin-top:18px">تعديل الدقائق لكل صلاة</h2><p class="muted" style="font-size:.9rem">قارني أوقات اليوم أدناه بتقويم الأوقاف أو مسجدك، وإذا فيه فرق دقيقة أو اثنتين ضعي الفرق هنا (موجب للتأخير وسالب للتبكير). الظهر مضبوط افتراضياً +1 احتياطاً مثل الطريقة المصرية.</p>' +
      '<div class="setgrid" style="margin-top:8px">' + Y.PRAYER_KEYS.map(function (k) {
        return '<div class="fld"><label for="off_' + k + '">' + Y.PRAYER_NAMES[k] + ' · الآن ' + Y.fmt(p[k]) + '</label><input type="number" id="off_' + k + '" data-off="' + k + '" min="-15" max="15" step="1" value="' + ((+S.offsets[k]) || 0) + '"></div>';
      }).join('') + '</div>' +
      '<p class="muted" style="font-size:.86rem;margin-top:10px">الحساب فلكي تقريبي، وتم فحصه بمكتبة حساب مستقلة (فارق دقيقة كحد أقصى). ليس بديلاً عن التقويم الرسمي، والفرق بدقائق قليلة طبيعي بين المصادر.</p></section>' +
      '<section class="card"><h2>تنبيهات الصلاة</h2><label class="chkline" style="margin-top:6px"><input type="checkbox" id="sNotify"' + (S.notify ? ' checked' : '') + '> أرسلي لي إشعاراً عند دخول وقت كل صلاة (والتطبيق مفتوح)</label>' +
      '<p class="muted" style="font-size:.86rem;margin-top:6px">يعمل ما دام التطبيق مفتوحاً. لو ما ظهرت إشعارات تأكدي من إعدادات إشعارات ويندوز.</p></section>' +
      '<section class="card"><h2>الهدف</h2><div class="fld" style="margin-top:6px"><label for="sTarget">المعدل المستهدف (%)</label><input type="number" id="sTarget" min="50" max="100" step="1" value="' + S.target + '"></div></section>' +
      '<section class="card"><h2>نسخة احتياطية</h2><p class="muted" style="font-size:.9rem">بياناتك محفوظة على هذا الجهاز فقط. صدّري نسخة قبل أي تغيير على الكمبيوتر.</p><div class="btns" style="margin-top:8px"><button type="button" class="btn" id="sExport">تصدير النسخة</button><label class="btn" for="sImport" style="cursor:pointer">استيراد نسخة</label><input type="file" id="sImport" accept="application/json,.json" hidden></div>' +
      '<div class="btns" style="margin-top:14px"><button type="button" class="btn dng" id="sReset">' + (UI.armReset ? 'اضغطي مرة ثانية للتأكيد' : 'رجّعي كل شيء للأساسيات') + '</button></div><p class="muted" style="font-size:.88rem;margin-top:6px" id="sMsg">' + esc(UI.msg) + '</p></section>';
  }

  /* ---------- رسم الصفحة ---------- */
  function render() {
    renderSide();
    if (UI.page === 'today') renderToday();
    else if (UI.page === 'courses') renderCourses();
    else if (UI.page === 'tasks') renderTasks();
    else renderSettings();
  }
  function commit() { save(); render(); }
  function focusKey(el) {
    if (!el || el === document.body) return null;
    if (el.id) return '#' + el.id;
    var d = el.dataset || {};
    if (d.ex) return '[data-ex="' + d.ex + '"][data-f="' + d.f + '"]';
    if (d.off) return '[data-off="' + d.off + '"]';
    return null;
  }
  /* بعد تعديل حقل: احفظي وأعيدي الرسم بعد أن يستقر المؤشر، ثم أعيدي التركيز لنفس الحقل حتى يكمل التنقل بزر Tab */
  function commitD() {
    save();
    setTimeout(function () {
      var k = focusKey(document.activeElement);
      render();
      if (k) { var el = document.querySelector(k); if (el) el.focus(); }
    }, 0);
  }

  /* ---------- الأحداث ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, label');
    if (!t) return;
    var ds = t.dataset || {};
    if (ds.nav) { UI.page = ds.nav; UI.course = null; UI.form = null; UI.armDel = false; UI.armReset = false; UI.msg = ''; render(); return; }
    if (ds.day != null) { UI.sel = +ds.day; render(); return; }
    if (ds.toggle) { if (S.done[ds.toggle]) delete S.done[ds.toggle]; else S.done[ds.toggle] = 1; commit(); return; }
    if (t.id === 'copyDay') {
      var txt = copyText;
      var ok = function () { t.textContent = 'تم النسخ'; setTimeout(function () { t.textContent = 'نسخ جدول اليوم'; }, 1600); };
      try { navigator.clipboard.writeText(txt).then(ok, function () { t.textContent = 'ما قدرت أنسخ'; }); } catch (x) { t.textContent = 'ما قدرت أنسخ'; }
      return;
    }
    /* المواد */
    if (ds.open) { UI.course = ds.open; render(); window.scrollTo(0, 0); return; }
    if (ds.back) { UI.course = null; render(); return; }
    if (ds.wk) { var cx = S.cs[ds.wk]; cx.weekly = Math.max(0, Math.min(1200, cx.weekly + (+ds.d))); commit(); return; }
    if (ds.cday && ds.d != null) {
      var cd = S.cs[ds.cday], dd = +ds.d, ix = cd.days.indexOf(dd);
      if (ix > -1) cd.days.splice(ix, 1); else cd.days.push(dd);
      cd.days.sort(); commit(); return;
    }
    if (ds.proj) { var arr = S.proj[ds.proj] = S.proj[ds.proj] || [], pi = +ds.i, k = arr.indexOf(pi); if (k > -1) arr.splice(k, 1); else arr.push(pi); commit(); return; }
    if (ds.exdel) { S.exams = S.exams.filter(function (x) { return x.id !== ds.exdel; }); commit(); return; }
    if (ds.exadd != null && t.tagName === 'BUTTON' && t.hasAttribute('data-exadd')) {
      var nm = $('ex_n').value.trim(), er = $('ex_err');
      if (!nm) { er.textContent = 'اكتبي اسم الاختبار أو التسليم.'; return; }
      var mx = parseFloat($('ex_m').value);
      if (!(mx > 0)) { er.textContent = 'اكتبي العلامة الكاملة (رقم أكبر من صفر).'; return; }
      var course = ds.exadd || $('ex_c').value;
      S.exams.push({ id: Y.uid(), course: course, name: nm, date: $('ex_d').value || '', max: mx, score: null });
      commit(); return;
    }
    /* المهام */
    if (t.id === 'tNew') { UI.form = { task: null }; UI.armDel = false; render(); return; }
    if (ds.tedit != null) { UI.form = { task: S.tasks[+ds.tedit] }; UI.armDel = false; render(); return; }
    if (ds.tmove != null) {
      var i = +ds.tmove, j = i + (+ds.d);
      if (j >= 0 && j < S.tasks.length) { var tmp = S.tasks[i]; S.tasks[i] = S.tasks[j]; S.tasks[j] = tmp; commit(); }
      return;
    }
    if (t.id === 'fCancel') { UI.form = null; render(); return; }
    if (t.id === 'fDel') {
      if (!UI.armDel) { UI.armDel = true; render(); return; }
      var id = UI.form.task.id; S.tasks = S.tasks.filter(function (x) { return x.id !== id; }); UI.form = null; UI.armDel = false; commit(); return;
    }
    /* الإعدادات */
    if (t.id === 'sExport') {
      var blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'yawmi-backup-' + Y.iso(new Date()) + '.json';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
      UI.msg = 'تم تجهيز ملف النسخة الاحتياطية.'; renderSettings(); return;
    }
    if (t.id === 'sReset') {
      if (!UI.armReset) { UI.armReset = true; UI.msg = 'سيتم استبدال كل بياناتك بالإعدادات الأساسية.'; renderSettings(); return; }
      S = Y.defaultState(); UI.armReset = false; UI.msg = 'رجعت الإعدادات الأساسية.'; commit(); return;
    }
  });

  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'tf') return;
    e.preventDefault();
    var name = $('fName').value.trim(), fixed = $('fFixed').checked, min = parseInt($('fMin').value, 10), days = [];
    for (var i = 0; i < 7; i++) if ($('fd' + i).checked) days.push(i);
    var err = '', fs = $('fS').value.trim(), fe = $('fE').value.trim();
    if (!name) err = 'اكتبي اسم المهمة.';
    else if (!days.length) err = 'اختاري يوماً واحداً على الأقل.';
    else if (fixed && (!Y.validTime(fs) || !Y.validTime(fe))) err = 'اكتبي الوقت بصيغة 08:00 (24 ساعة).';
    else if (fixed && Y.toMin(fe) <= Y.toMin(fs)) err = 'وقت النهاية لازم يكون بعد وقت البداية.';
    else if (!fixed && !(min >= 5)) err = 'المدة لازم تكون 5 دقائق أو أكثر.';
    if (err) { $('ferr').textContent = err; return; }
    var obj = { name: name, min: fixed ? 0 : min, level: $('fLevel').value, days: days, pin: $('fPin').value, end: $('fEnd').checked, fixed: fixed ? { s: fs.padStart(5, '0'), e: fe.padStart(5, '0') } : null };
    if (UI.form.task) { var tid = UI.form.task.id; S.tasks = S.tasks.map(function (t) { return t.id === tid ? Object.assign({}, t, obj) : t; }); }
    else { obj.id = Y.uid(); S.tasks.push(obj); }
    UI.form = null; commit();
  });

  document.addEventListener('change', function (e) {
    var t = e.target, ds = t.dataset || {};
    if (ds.clvl) { S.cs[ds.clvl].level = t.value; commitD(); return; }
    if (ds.con) { S.cs[ds.con].on = t.checked; commitD(); return; }
    if (ds.ex) {
      var ex = S.exams.filter(function (x) { return x.id === ds.ex; })[0]; if (!ex) return;
      if (ds.f === 'date') ex.date = t.value;
      else if (ds.f === 'score') ex.score = t.value === '' ? null : parseFloat(t.value);
      else if (ds.f === 'max') { var mv = parseFloat(t.value); if (mv > 0) ex.max = mv; }
      commitD(); return;
    }
    if (ds.tm) {
      if (Y.validTime(t.value)) {
        var mv2 = Y.toMin(t.value);
        if (ds.tm === 'wake' && mv2 >= 180 && mv2 <= 480) S.wake = mv2;
        else if (ds.tm === 'sleep' && mv2 >= 1080 && mv2 <= 1439) S.sleep = mv2;
      }
      commitD(); return;
    }
    if (t.id === 'sCity') { S.city = t.value; commitD(); return; }
    if (t.id === 'sMethod') { S.method = t.value; commitD(); return; }
    if (ds.off) { var v = parseInt(t.value, 10); S.offsets[ds.off] = isNaN(v) ? 0 : Math.max(-15, Math.min(15, v)); commitD(); return; }
    if (t.id === 'sTarget') { var tv = parseFloat(t.value); S.target = tv > 0 && tv <= 100 ? tv : 96; commitD(); return; }
    if (t.id === 'sNotify') {
      S.notify = t.checked;
      if (S.notify && 'Notification' in window && Notification.permission === 'default') {
        try { Notification.requestPermission(); } catch (x) { /* غير مدعوم */ }
      }
      save(); return;
    }
    if (t.id === 'sImport' && t.files && t.files[0]) {
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var obj = JSON.parse(String(rd.result));
          if (!obj || !Array.isArray(obj.tasks)) throw new Error('bad');
          S = Y.normalize(obj); UI.msg = 'تم استيراد النسخة.'; commitD();
        } catch (x) { UI.msg = 'الملف غير صالح. اختاري ملف نسخة احتياطية من هذا التطبيق.'; renderSettings(); }
      };
      rd.readAsText(t.files[0]);
    }
  });

  /* ---------- التنبيهات والتحديث الدوري ---------- */
  var lastNotified = '';
  function notify(title, body, key) {
    if (lastNotified.indexOf(key) !== -1) return;
    lastNotified += key + ';';
    if (lastNotified.length > 4000) lastNotified = '';
    try { new Notification(title, { body: body }); } catch (x) { /* لا إشعارات */ }
  }
  function checkNotify() {
    if (!S.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
    var n = new Date(), m = n.getHours() * 60 + n.getMinutes(), iso = Y.iso(n);
    var p = Y.dayPrayers(S, todayDate());
    ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].forEach(function (k) {
      if (p[k] === m) notify('حان وقت صلاة ' + Y.PRAYER_NAMES[k], 'اللهم بارك لي في وقتي وجهدي.', iso + k);
    });
    var awake = m - S.wake;
    if (awake > 0 && awake % Y.DHIKR_EVERY === 0) {
      var i = (awake / Y.DHIKR_EVERY) % Y.DHIKR.length;
      notify('تذكير ذكر', Y.DHIKR[i], iso + 'dh' + m);
    }
  }

  var lastMin = -1;
  setInterval(function () {
    updateNext(); checkNotify();
    var cur = new Date().getMinutes();
    if (cur === lastMin) return;
    lastMin = cur;
    var ae = document.activeElement, typing = ae && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName);
    if (UI.page === 'today' && !typing) renderToday();
  }, 15000);

  render();
})();
