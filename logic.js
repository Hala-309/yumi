/* منطق التطبيق: أوقات الصلاة، توزيع المهام، المواد والاختبارات. بدون أي مكتبات خارجية. */
(function (root) {
  'use strict';
  var Y = {};

  Y.DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  Y.DAYS_SHORT = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
  var MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];

  Y.CITIES = [
    { id: 'khanyounis', n: 'خان يونس', lat: 31.3462, lng: 34.3063, fa: 19.5, ia: 17.5 },
    { id: 'gaza', n: 'غزة', lat: 31.5017, lng: 34.4668, fa: 19.5, ia: 17.5 },
    { id: 'rafah', n: 'رفح', lat: 31.2969, lng: 34.2436, fa: 19.5, ia: 17.5 },
    { id: 'deirbalah', n: 'دير البلح', lat: 31.418, lng: 34.351, fa: 19.5, ia: 17.5 },
    { id: 'nablus', n: 'نابلس', lat: 32.2211, lng: 35.2544 },
    { id: 'jenin', n: 'جنين', lat: 32.461, lng: 35.3 },
    { id: 'tulkarm', n: 'طولكرم', lat: 32.3104, lng: 35.0286 },
    { id: 'ramallah', n: 'رام الله', lat: 31.9038, lng: 35.2034 },
    { id: 'jerusalem', n: 'القدس', lat: 31.7683, lng: 35.2137 },
    { id: 'bethlehem', n: 'بيت لحم', lat: 31.7054, lng: 35.2024 },
    { id: 'hebron', n: 'الخليل', lat: 31.5326, lng: 35.0998 }
  ];
  Y.METHODS = {
    auto: { n: 'تلقائي حسب المدينة' },
    egypt: { n: 'الهيئة المصرية (الفجر 19.5° والعشاء 17.5°)', fa: 19.5, ia: 17.5 },
    mwl: { n: 'رابطة العالم الإسلامي (18° و17°)', fa: 18, ia: 17 },
    karachi: { n: 'جامعة العلوم الإسلامية كراتشي (18° و18°)', fa: 18, ia: 18 },
    isna: { n: 'أمريكا الشمالية (15° و15°)', fa: 15, ia: 15 }
  };
  Y.PRAYER_KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  Y.PRAYER_NAMES = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };

  Y.SLOTS = [
    { id: 's1', n: 'بعد الفجر', e: 'hard', t: 'أعلى طاقة' },
    { id: 's2', n: 'بعد الضحى', e: 'med', t: 'طاقة جيدة' },
    { id: 's3', n: 'بعد القيلولة', e: 'hard', t: 'طاقة متجددة' },
    { id: 's4', n: 'بعد العصر', e: 'light', t: 'أعمال خفيفة' },
    { id: 's5', n: 'المغرب إلى العشاء', e: 'calm', t: 'هدوء' },
    { id: 's6', n: 'بعد العشاء', e: 'calm', t: 'مهام هادئة' }
  ];
  Y.LEVELS = [
    { id: 'hard', n: 'تركيز عالي' },
    { id: 'medium', n: 'تركيز متوسط' },
    { id: 'light', n: 'خفيفة' },
    { id: 'calm', n: 'هادئة' }
  ];
  Y.LV = { hard: 'hard', medium: 'med', light: 'light', calm: 'calm' };
  var LEVEL_ORDER = { hard: ['s1', 's3', 's2'], medium: ['s2', 's3', 's1', 's4', 's6'], light: ['s4', 's6', 's5', 's3', 's2'], calm: ['s5', 's6', 's4'] };
  var RANK = { hard: 0, medium: 1, light: 2, calm: 3 };

  /* ---------- حساب أوقات الصلاة ---------- */
  function rad(d) { return d * Math.PI / 180; }
  function deg(r) { return r * 180 / Math.PI; }
  function fix(a, b) { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; }
  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function sunPos(jd) {
    var D = jd - 2451545, g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
    var L = fix(q + 1.915 * Math.sin(rad(g)) + 0.020 * Math.sin(rad(2 * g)), 360);
    var e = 23.439 - 0.00000036 * D;
    var RA = fix(deg(Math.atan2(Math.cos(rad(e)) * Math.sin(rad(L)), Math.cos(rad(L)))) / 15, 24);
    return { dec: deg(Math.asin(Math.sin(rad(e)) * Math.sin(rad(L)))), eq: q / 15 - RA };
  }
  /* فرق التوقيت يؤخذ من ساعة الجهاز نفسها، فتطابق الأوقات الساعة التي تشوفينها على اللابتوب */
  function deviceOffset(y, m, d) { return -new Date(y, m - 1, d, 12).getTimezoneOffset() / 60; }
  Y.prayerTimes = function (y, m, d, lat, lng, fa, ia, tzHours) {
    fa = fa || 18; ia = ia || 17;
    var jd0 = julian(y, m, d) - lng / 360;
    function mid(t) { return fix(12 - sunPos(jd0 + t).eq, 24); }
    function ang(a, t, ccw) {
      var dec = sunPos(jd0 + t).dec;
      var x = (-Math.sin(rad(a)) - Math.sin(rad(dec)) * Math.sin(rad(lat))) / (Math.cos(rad(dec)) * Math.cos(rad(lat)));
      var h = deg(Math.acos(Math.max(-1, Math.min(1, x)))) / 15;
      return mid(t) + (ccw ? -h : h);
    }
    function asr(t) {
      var dec = sunPos(jd0 + t).dec;
      return ang(-deg(Math.atan(1 / (1 + Math.tan(rad(Math.abs(lat - dec)))))), t, false);
    }
    var h = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, maghrib: 18, isha: 18 };
    for (var i = 0; i < 2; i++) {
      var T = {}; for (var k in h) T[k] = h[k] / 24;
      h = { fajr: ang(fa, T.fajr, true), sunrise: ang(0.833, T.sunrise, true), dhuhr: mid(T.dhuhr), asr: asr(T.asr), maghrib: ang(0.833, T.maghrib, false), isha: ang(ia, T.isha, false) };
    }
    var tz = tzHours == null ? deviceOffset(y, m, d) : tzHours;
    var off = tz - lng / 15, out = {};
    for (var k2 in h) out[k2] = Math.round((h[k2] + off) * 60);
    return out;
  };

  /* ---------- أدوات صغيرة ---------- */
  Y.fmt = function (m) { m = Math.round(m); var h = Math.floor(m / 60) % 24, mm = m % 60, ap = h >= 12 ? 'م' : 'ص'; h = h % 12 || 12; return h + ':' + (mm < 10 ? '0' : '') + mm + ' ' + ap; };
  Y.dur = function (n) { n = Math.round(n); if (n < 60) return n + ' د'; var h = Math.floor(n / 60), r = n % 60; return h + ' س' + (r ? ' و' + r + ' د' : ''); };
  Y.toMin = function (s) { var p = String(s).split(':'); return (+p[0]) * 60 + (+p[1] || 0); };
  Y.validTime = function (s) { return /^([01]?\d|2[0-3]):[0-5]\d$/.test(String(s).trim()); };
  Y.iso = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  Y.parseDate = function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  Y.daysTo = function (target, from) {
    var a = Y.parseDate(target); if (!a) return null;
    var b = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    return Math.round((a - b) / 86400000);
  };
  Y.dateLabel = function (d, withYear) { return d.getDate() + ' ' + MONTHS[d.getMonth()] + (withYear ? ' ' + d.getFullYear() : ''); };
  Y.cityOf = function (id) { for (var i = 0; i < Y.CITIES.length; i++) if (Y.CITIES[i].id === id) return Y.CITIES[i]; return Y.CITIES[0]; };
  Y.slotMeta = function (id) { for (var i = 0; i < Y.SLOTS.length; i++) if (Y.SLOTS[i].id === id) return Y.SLOTS[i]; };
  var uidN = 0;
  Y.uid = function () { uidN++; return 't' + Date.now().toString(36) + uidN; };
  function angles(S, c) {
    var m = Y.METHODS[S.method];
    if (S.method && S.method !== 'auto' && m) return { fa: m.fa, ia: m.ia };
    return { fa: c.fa || 18, ia: c.ia || 17 };
  }

  /* ---------- المواد ---------- */
  var ALL = [0, 1, 2, 3, 4, 5, 6];
  Y.COURSES = [
    { id: 'sad', name: 'تحليل وتصميم النظم', en: 'System Analysis and Design', short: 'تحليل النظم', credits: 3, level: 'hard', weekly: 150, days: [1, 3, 6] },
    { id: 'web', name: 'تصميم الويب المتقدم', en: 'Advanced Web Design', short: 'الويب المتقدم', credits: 3, level: 'hard', weekly: 180, days: [2, 4, 6] },
    { id: 'dm', name: 'التسويق الرقمي', en: 'Digital Marketing', short: 'التسويق الرقمي', credits: 3, level: 'medium', weekly: 120, days: [1, 3] },
    { id: 'cul', name: 'دراسات في الثقافة العربية الإسلامية', en: 'Studies in Arab-Islamic Culture', short: 'الثقافة الإسلامية', credits: 3, level: 'light', weekly: 120, days: [0, 2, 4] },
    { id: 'typ', name: 'الطباعة المحوسبة 3 (عربي وإنجليزي)', en: 'Computerized Typing III', short: 'الطباعة', credits: 1, level: 'light', weekly: 90, days: [0, 1, 2, 3, 4, 6] },
    { id: 'eng', name: 'اللغة الإنجليزية 3 (مهارات الاتصال)', en: 'English Language III', short: 'الإنجليزي', credits: 1, level: 'calm', weekly: 90, days: [0, 1, 2, 3, 4, 6] },
    { id: 'gfx', name: 'تطبيقات التصميم الجرافيكي وتحرير الفيديو', en: 'Graphic Design and Video Editing', short: 'الجرافيك والفيديو', credits: 1, level: 'medium', weekly: 60, days: [2, 4] },
    { id: 'acc', name: 'المحاسبة المحوسبة', en: 'Computerized Accounting', short: 'المحاسبة', credits: 1, level: 'medium', weekly: 60, days: [3, 6] },
    { id: 'ent', name: 'مهارات ريادة الأعمال والعمل الحر 1', en: 'Entrepreneurship and Freelancing I', short: 'ريادة الأعمال', credits: 1, level: 'medium', weekly: 60, days: [0, 4] },
    { id: 'pe', name: 'الرياضة والتربية البدنية 3', en: 'Sports and Physical Education III', short: 'الرياضة', credits: 0, level: 'light', weekly: 0, days: [] },
    { id: 'lab', name: 'التعلم الحر وممارسات المكتبة ومختبر الحاسوب', en: 'Free Learning, Library and Computer Lab', short: 'التعلم الحر', credits: 0, level: 'medium', weekly: 0, days: [] },
    { id: 'ojt', name: 'التدريب الميداني 1', en: 'On-the-job Training I', short: 'التدريب الميداني', credits: 1, level: 'light', weekly: 0, days: [] }
  ];
  Y.courseById = function (id) { for (var i = 0; i < Y.COURSES.length; i++) if (Y.COURSES[i].id === id) return Y.COURSES[i]; return null; };

  Y.ASK = [
    'توزيع العلامات: نصفي، نهائي، مشاريع، واجبات، حضور، ومتى موعد كل واحد.',
    'شكل الاختبار: مقالي أو موضوعي أو عملي على الجهاز، وهل يُسمح بمواد معك.',
    'هل في نماذج اختبارات سابقة أو أسئلة تدريبية.',
    'أين المحتوى (كتاب، ملفات، منصة) وما التسليمات القادمة.',
    'متى ساعات مكتب المدرّس لو عندك سؤال.'
  ];

  Y.INFO = {
    sad: {
      how: [
        'ارسمي كل مخطط (حالات الاستخدام، تدفق البيانات DFD، العلاقات ER) من الذاكرة بدون النظر، ثم قارني بالأصل وصحّحي.',
        'اكتبي لكل مخطط سؤالاً: متى أستخدمه؟ ماذا يمثل كل رمز فيه؟ وراجعيها بدل إعادة قراءة الشرائح.',
        'حلّي سيناريوهات جديدة (عيادة، مكتبة، مطعم) كاملة من وصف المشكلة حتى المخططات، فالاختبارات غالباً تطلب هذا.',
        'بعد كل محاضرة خلال 24 ساعة: صفحة ملخص وثلاثة أسئلة على نفسك.'
      ],
      project: {
        title: 'حلّلي نظاماً حقيقياً: منتج شركة الأتمتة',
        steps: [
          'اكتبي وصف المشكلة ومن هم المستخدمون وماذا يحتاجون.',
          'حدّدي المتطلبات الوظيفية وغير الوظيفية.',
          'ارسمي مخطط حالات الاستخدام.',
          'ارسمي مخطط تدفق البيانات (مستوى 0 ثم مستوى 1).',
          'صمّمي مخطط ER لقاعدة البيانات.',
          'اجمعي كل ذلك في وثيقة متطلبات (SRS) من صفحات قليلة تعرضينها على عميل.'
        ]
      }
    },
    web: {
      how: [
        'في كل جلسة اكتبي كوداً من الصفر لعشر دقائق على الأقل بدل نسخ الأمثلة، فالفهم يأتي من الكتابة.',
        'أعيدي بناء صفحة من موقع تعجبك (بنفس التخطيط) لتتدربي على Flexbox وGrid والتجاوب مع الموبايل.',
        'احفظي كل تمرين في مستودع GitHub؛ هذا يصير ملفّ أعمالك بنهاية الفصل.',
        'اختبري صفحاتك على الموبايل والكمبيوتر قبل التسليم، وافحصي سرعة التحميل وسهولة الوصول.'
      ],
      project: {
        title: 'ابني موقعاً حقيقياً: موقع شركة الأتمتة وملف أعمالك',
        steps: [
          'خطّطي الصفحات والمحتوى بمخطط تقريبي (wireframe) على ورقة.',
          'اكتبي HTML دلالي وCSS نظيف باستخدام Flexbox وGrid.',
          'اجعلي التصميم متجاوباً مع الموبايل.',
          'أضيفي JavaScript للتفاعل، مثل نموذج تواصل مع تحقق من المدخلات.',
          'افحصي الأداء وسهولة الوصول وصحّحي المشاكل.',
          'انشريه مجاناً (GitHub Pages أو Netlify) وأضيفي الرابط لملف أعمالك.'
        ]
      }
    },
    dm: {
      how: [
        'اربطي كل مفهوم جديد بمثال من حساب حقيقي: لماذا نجحت هذه الحملة؟ ما الجمهور؟ ما الهدف؟',
        'احفظي المصطلحات (CTR وCPC وCPA وقمع التسويق وغيرها) ببطاقات سؤال وجواب وراجعيها على فترات.',
        'حلّي الحالات الدراسية بصياغتك: المشكلة، الجمهور، القناة، المحتوى، قياس النتيجة.',
        'جرّبي الأدوات فعلياً (إحصاءات المنصات، أدوات الإعلانات) وسجّلي ما تعلمتِه.'
      ],
      project: {
        title: 'طبّقي المنهج على حسابات عميليك (للتدريب فقط)',
        steps: [
          'ابني شخصية الجمهور (persona) لكل عميل.',
          'حلّلي منافسَين لكل عميل: ماذا ينشرون وما الذي ينجح عندهم.',
          'ابني خطة محتوى شهرية على قمع التسويق (وعي، اهتمام، قرار).',
          'اختاري ثلاثة مؤشرات أداء وتابعيها أسبوعياً.',
          'اكتبي تقريراً شهرياً من صفحة واحدة بالنتائج والتوصيات.'
        ]
      },
      note: 'لا تسلّمي بيانات عميل حقيقية كواجب بدون إذنه، واستعملي أمثلة مجهّلة أو تجريبية.'
    },
    cul: {
      how: [
        'اقرئي الدرس قبل المحاضرة عشر دقائق فقط لتعرفي الأفكار الرئيسية.',
        'لخّصي كل وحدة في صفحة واحدة بخطك، ثم حوّلي النقاط إلى بطاقات أسئلة.',
        'راجعي البطاقات بعد يوم، ثم 3 أيام، ثم 7 أيام، ثم 14 يوماً.',
        'اسألي عن نمط الاختبار (مقالي أم موضوعي)، ودرّبي نفسك عليه بكتابة إجابات قصيرة.'
      ],
      project: {
        title: 'خرائط ذهنية وبنك أسئلة',
        steps: [
          'اعملي خريطة ذهنية لكل وحدة.',
          'اكتبي 20 سؤالاً متوقعاً لكل وحدة مع إجاباتها.',
          'اختبري نفسك بها أسبوعياً وضعي علامة على ما نسيتِه.',
          'اجمعي الأسئلة الصعبة في ورقة واحدة لمراجعة ليلة الاختبار.'
        ]
      }
    },
    typ: {
      how: [
        'ابدئي بالدقة قبل السرعة؛ السرعة تأتي لوحدها لما تقل الأخطاء.',
        'لا تنظري إلى لوحة المفاتيح، وجلسة 15 دقيقة يومياً أفضل من ساعتين مرة بالأسبوع.',
        'قسّمي الجلسة: 5 دقائق عربي، 5 دقائق إنجليزي، 5 دقائق على الحروف التي تخطئين فيها.',
        'سجّلي السرعة (كلمة بالدقيقة) والدقة كل أسبوع لتري تقدمك.'
      ],
      project: {
        title: 'تدريب مفيد: اكتبي كتابك',
        steps: [
          'قيسي سرعتك ودقتك اليوم كخط أساس.',
          'اسألي مدرّسة المادة عن السرعة والدقة المطلوبة للعلامة الكاملة.',
          'ضعي هدفاً أسبوعياً صغيراً (مثلاً زيادة خمس كلمات بالدقيقة).',
          'استعملي جلسات الطباعة لكتابة فقرات من كتابك بدل نصوص عشوائية.'
        ]
      }
    },
    eng: {
      how: [
        'خمس دقائق تكلّمي بصوت عالٍ (عن يومك أو عن ملخص درس) وسجّلي صوتك واسمعيه.',
        'خمس دقائق مفردات جديدة مع جملة لكل كلمة من حياتك، وراجعيها على فترات.',
        'خمس دقائق كتابة: بريد إلكتروني قصير أو ردّ على عميل.',
        'لا تترجمي كل كلمة؛ حاولي فهم الفكرة من السياق.'
      ],
      project: {
        title: 'إنجليزي للعمل الحر',
        steps: [
          'اكتبي تعريفاً بنفسك وبخدماتك بالإنجليزي في فقرة قصيرة.',
          'سجّلي فيديو دقيقة للتعريف بنفسك.',
          'اكتبي قالب بريد لعرض خدمة وقالب رد على استفسار عميل.',
          'جهّزي عرضاً قصيراً (3 دقائق) عن شركتك وقدّميه بصوت عالٍ.'
        ]
      }
    },
    gfx: {
      how: [
        'تعلّمي اختصارات البرنامج الأكثر استخداماً؛ توفر ساعات لاحقاً.',
        'أنجزي كل أسبوع تصميماً واحداً كاملاً من الفكرة حتى التصدير.',
        'أعيدي مونتاج مقطع قصير بطريقتين مختلفتين وقارني النتيجة.',
        'نظّمي ملفات المشروع في مجلدات (مصادر، مشروع، تسليم) من البداية.'
      ],
      project: {
        title: 'هوية وفيديو حقيقي',
        steps: [
          'اصنعي هوية بصرية بسيطة لشركة الأتمتة: شعار وألوان وخطوط.',
          'اعملي قالب منشورات قابلاً لإعادة الاستخدام لحسابات التواصل.',
          'أنجزي مونتاج فيديو قصير (حوالي دقيقة) مع ترجمة وموسيقى مناسبة.',
          'سلّمي ملف المشروع منظماً مع نسخة مصدّرة بجودة مناسبة.'
        ]
      }
    },
    acc: {
      how: [
        'افهمي المبدأ المحاسبي قبل البرنامج: ماذا يعني مدين ودائن ولماذا.',
        'كل أسبوع سجّلي قيوداً جديدة من أمثلة المنهج وراجعي الميزان.',
        'أخطاء القيود تُفهم بالتتبع: ابحثي عن سبب أي فرق في ميزان المراجعة.',
        'احفظي مسار الأوامر في البرنامج بالتكرار، لا بالقراءة.'
      ],
      project: {
        title: 'دفتر حسابات لشركتك التجريبية',
        steps: [
          'أنشئي شركة تجريبية في البرنامج.',
          'سجّلي 20 قيداً (مبيعات، مصاريف، اشتراكات، رواتب تجريبية).',
          'استخرجي ميزان المراجعة وقائمة الدخل.',
          'استعملي الأرقام في تسعير خدماتك وحساب هامش الربح.'
        ]
      }
    },
    ent: {
      how: [
        'كل مفهوم في المادة طبّقيه فوراً على شركتك: من العميل؟ ما المشكلة؟ ما سعرك؟',
        'اكتبي إجابات الأسئلة بأمثلة من مشروعك الحقيقي، فهذا يميّز إجابتك.',
        'تدرّبي على عرض فكرة مشروعك في دقيقتين بصوت عالٍ.',
        'تعلّمي أساسيات التسعير والعقود البسيطة والتواصل مع العميل.'
      ],
      project: {
        title: 'خطة عمل شركة الأتمتة',
        steps: [
          'املئي نموذج نموذج العمل (Lean Canvas) على صفحة واحدة.',
          'حدّدي باقات الخدمة والأسعار.',
          'جهّزي ملف الأعمال ومنصات استقبال العملاء.',
          'اكتبي عرضاً (pitch) من دقيقتين وتدرّبي عليه.',
          'ضعي هدفاً لأول عميل وتاريخاً للوصول إليه.'
        ]
      }
    },
    pe: {
      how: [
        'ركّزي على الحضور وإنجاز اللقاء العملي؛ هي علامة تُكسب بالالتزام.',
        'الحركة بحد ذاتها ترفع طاقتك وتركيزك لباقي اليوم.'
      ],
      project: null
    },
    lab: {
      how: [
        'استعملي ساعات المختبر والمكتبة كوقت تطبيق على مشاريع المواد (الويب، الجرافيك، المحاسبة).',
        'اسألي المسؤول عن المصادر والبرامج المتوفرة في المختبر.'
      ],
      project: null
    },
    ojt: {
      how: [
        'اسألي القسم مبكراً عن شروط التدريب: المدة، الموعد، الجهات المقبولة، والنماذج المطلوبة.',
        'اسألي إن كان يمكن احتساب التدريب في جهة عملتِ معها أو في شركتك، ولا تفترضي ذلك قبل أن تسألي.',
        'جهّزي السيرة الذاتية وملف الأعمال قبل نهاية الفصل.'
      ],
      project: {
        title: 'جهّزي نفسك للتدريب بين الفصلين',
        steps: [
          'اعرفي شروط التدريب ومواعيده من القسم.',
          'اكتبي سيرتك الذاتية وحدّثي ملف الأعمال بمشاريع الويب والجرافيك.',
          'اختاري ثلاث جهات محتملة وتواصلي معها مبكراً.',
          'جهّزي النماذج والأوراق المطلوبة من الكلية.'
        ]
      }
    }
  };

  /* ---------- الحالة والمهام الأساسية ---------- */
  function mk(name, min, level, days, pin, o) {
    o = o || {};
    return { id: Y.uid(), name: name, min: min, level: level, days: days, pin: pin || 'auto', end: !!o.end, fixed: o.fixed || null };
  }
  Y.DHIKR = [
    'سبحان الله وبحمده، سبحان الله العظيم',
    'الحمد لله رب العالمين',
    'لا إله إلا الله وحده لا شريك له',
    'الله أكبر',
    'أستغفر الله العظيم وأتوب إليه',
    'اللهم صلِّ وسلّم على نبينا محمد'
  ];
  Y.DHIKR_EVERY = 120; // كل ساعتين من وقت الاستيقاظ

  Y.defaultTasks = function () {
    var kidDays = [[0, 2, 4], [1, 3, 6], [0, 3, 6], [1, 2, 4], [0, 3, 6]];
    var kidNames = ['ميلاد', 'محمد', 'أمير', 'لمى', 'أمير ٢'];
    var tutor = kidDays.map(function (days, i) {
      return mk('تدريس ' + kidNames[i], 60, 'medium', days, 'auto');
    });
    var base = [
      mk('أذكار الصباح', 10, 'calm', ALL, 's1'),
      mk('حفظ القرآن', 25, 'calm', ALL, 's1'),
      mk('ورد التلاوة اليومي', 15, 'calm', ALL, 's1'),
      mk('فطور', 30, 'light', ALL, 's2'),
      mk('ترتيب الدار', 20, 'light', ALL, 's4'),
      mk('تحضير الغدا', 45, 'light', ALL, 's2', { end: true }),
      mk('جلي الغدا', 15, 'light', ALL, 's4'),
      mk('تحضير العشا', 30, 'light', ALL, 's5'),
      mk('جلي العشا', 15, 'light', ALL, 's5'),
      mk('أذكار المساء', 10, 'calm', ALL, 's5'),
      mk('تخطيط بكرة وكتابة 3 أشياء جيدة', 10, 'calm', ALL, 's6', { end: true }),
      mk('محاضرات الكلية (عدّلي الأيام والأوقات)', 0, 'hard', [0], 'auto', { fixed: { s: '08:00', e: '13:00' } }),
      mk('إنتاج فيديوهات بالذكاء الاصطناعي', 90, 'medium', [2, 4, 6], 's2'),
      mk('زيارة ماما', 210, 'medium', [5], 's2'),
      mk('شركة الأتمتة', 90, 'hard', [5, 6]),
      mk('كتابة الكتاب', 30, 'hard', [0, 1, 2, 3, 4, 6]),
      mk('محتوى اليوتيوب اليومي', 60, 'medium', ALL),
      mk('مونتاج فيديوهات العميل السعودي', 90, 'medium', [6]),
      mk('خطط محتوى العميلين', 60, 'medium', [5]),
      mk('قراءة كتب', 30, 'light', ALL),
      mk('غسيل الملابس', 45, 'light', [6], 's4'),
      mk('تنظيف عميق للدار', 90, 'light', [6], 's4'),
      mk('اختبار ذاتي أسبوعي على مواد الكلية', 45, 'hard', [6], 'auto')
    ];
    return base.concat(tutor);
  };
  function defaultCS() {
    var cs = {};
    Y.COURSES.forEach(function (c) { cs[c.id] = { weekly: c.weekly, days: c.days.slice(), level: c.level, on: true }; });
    return cs;
  }
  Y.defaultState = function () {
    return { v: 2, wake: 300, sleep: 1320, city: 'khanyounis', method: 'auto', offsets: { dhuhr: 1 }, notify: false, target: 96, tasks: Y.defaultTasks(), done: {}, cs: defaultCS(), exams: [], proj: {} };
  };
  Y.normalize = function (s) {
    var d = Y.defaultState();
    if (!s || typeof s !== 'object') return d;
    var o = {
      v: 2,
      wake: (+s.wake >= 180 && +s.wake <= 480) ? +s.wake : 300,
      sleep: (+s.sleep >= 1080 && +s.sleep <= 1439) ? +s.sleep : 1320,
      city: Y.CITIES.some(function (c) { return c.id === s.city; }) ? s.city : d.city,
      method: Y.METHODS[s.method] ? s.method : 'auto',
      offsets: (s.offsets && typeof s.offsets === 'object') ? s.offsets : d.offsets,
      notify: !!s.notify,
      target: +s.target > 0 && +s.target <= 100 ? +s.target : 96,
      tasks: (Array.isArray(s.tasks) ? s.tasks : d.tasks).map(function (t) {
        return (t && t.name && t.name.indexOf('تخطيط بكرة') === 0 && t.pin === 's5') ? Object.assign({}, t, { pin: 's6' }) : t;
      }),
      done: (s.done && typeof s.done === 'object') ? s.done : {},
      cs: defaultCS(),
      exams: Array.isArray(s.exams) ? s.exams : [],
      proj: (s.proj && typeof s.proj === 'object') ? s.proj : {}
    };
    if (s.cs && typeof s.cs === 'object') {
      Y.COURSES.forEach(function (c) {
        var x = s.cs[c.id];
        if (x && typeof x === 'object') {
          o.cs[c.id] = {
            weekly: Math.max(0, Math.min(1200, +x.weekly || 0)),
            days: Array.isArray(x.days) ? x.days.filter(function (v) { return v >= 0 && v <= 6; }) : c.days.slice(),
            level: RANK[x.level] != null ? x.level : c.level,
            on: x.on !== false
          };
        }
      });
    }
    return o;
  };

  /* ---------- مهام المواد وتكثيف المراجعة قبل الاختبار ---------- */
  Y.courseTasks = function (S) {
    var out = [];
    Y.COURSES.forEach(function (c) {
      var x = S.cs[c.id];
      if (!x || !x.on || !x.weekly || !x.days.length) return;
      var per = Math.max(10, Math.round(x.weekly / x.days.length / 5) * 5);
      out.push({ id: 'c:' + c.id, name: 'دراسة: ' + c.short, min: per, level: x.level, days: x.days.slice(), pin: 'auto', end: false, fixed: null, prio: true, course: c.id });
    });
    return out;
  };
  function examBoost(S, date, dow) {
    var list = [];
    (S.exams || []).forEach(function (e) {
      if (e.score != null && e.score !== '') return;
      var du = Y.daysTo(e.date, date);
      if (du == null || du < 1 || du > 10) return;
      var c = Y.courseById(e.course);
      list.push({ id: 'x:' + e.id, name: 'مراجعة للاختبار: ' + (c ? c.short : '') + (e.name ? ' (' + e.name + ')' : ''), min: du <= 3 ? 60 : 45, level: 'hard', days: [dow], pin: 'auto', end: false, fixed: null, prio: true, course: e.course, du: du });
    });
    list.sort(function (a, b) { return a.du - b.du; });
    return list.slice(0, 3);
  }

  /* ---------- توزيع اليوم ---------- */
  function subtract(free, s, e) {
    var r = [];
    free.forEach(function (iv) {
      var a = iv[0], b = iv[1];
      if (e <= a || s >= b) { r.push([a, b]); return; }
      if (s > a) r.push([a, s]);
      if (e < b) r.push([e, b]);
    });
    return r;
  }
  function take(sl, mins, fromEnd) {
    var list = sl.free.slice();
    if (fromEnd) list.reverse();
    for (var i = 0; i < list.length; i++) {
      var iv = list[i], len = iv[1] - iv[0];
      if (len <= 0 || (len < 10 && len < mins)) continue;
      var n = Math.min(len, mins), s, e;
      if (fromEnd) { e = iv[1]; s = e - n; iv[1] = s; } else { s = iv[0]; e = s + n; iv[0] = e; }
      sl.free = sl.free.filter(function (x) { return x[1] - x[0] > 0; });
      return [s, e, n];
    }
    return null;
  }

  Y.dayPrayers = function (S, date) {
    var c = Y.cityOf(S.city), a = angles(S, c);
    var p = Y.prayerTimes(date.getFullYear(), date.getMonth() + 1, date.getDate(), c.lat, c.lng, a.fa, a.ia);
    Y.PRAYER_KEYS.forEach(function (k) { p[k] += (S.offsets && +S.offsets[k]) || 0; });
    return p;
  };

  Y.buildDay = function (S, date) {
    var dow = date.getDay(), p = Y.dayPrayers(S, date);
    var wake = S.wake || 300, sleep = S.sleep || 1320;
    var fajrAt = Math.max(p.fajr, wake + 10);
    var duha = p.sunrise + 20, fri = dow === 5;
    var dhDur = fri ? 50 : 20, restS = p.dhuhr + dhDur, restE = restS + 60;
    var defs = { s1: [fajrAt + 20, duha], s2: [duha + 10, p.dhuhr - 15], s3: [restE, p.asr - 5], s4: [p.asr + 15, p.maghrib - 10], s5: [p.maghrib + 15, p.isha - 5], s6: [p.isha + 15, sleep - 30] };
    var slots = {};
    Y.SLOTS.forEach(function (m) { var a = defs[m.id][0], b = Math.max(a, defs[m.id][1]); slots[m.id] = { id: m.id, start: a, end: b, free: [[a, b]] }; });

    var all = examBoost(S, date, dow).concat(Y.courseTasks(S)).concat(S.tasks);
    all = all.map(function (t, i) { var c = {}; for (var k in t) c[k] = t[k]; c._i = i; return c; });
    var active = all.filter(function (t) { return t.days.indexOf(dow) > -1; });
    var ev = [], unsched = [], planned = 0;

    active.filter(function (t) { return t.fixed; }).forEach(function (t) {
      var s = Y.toMin(t.fixed.s), e = Y.toMin(t.fixed.e);
      if (e > s) { ev.push({ k: 'fixed', t: t, start: s, end: e, ord: 2 }); for (var id in slots) slots[id].free = subtract(slots[id].free, s, e); }
    });
    var flex = active.filter(function (t) { return !t.fixed; });
    var idxOf = {}, left = {};
    function place(t, sid) {
      var sl = slots[sid]; if (!sl) return;
      while (left[t.id] > 0) {
        var r = take(sl, left[t.id], t.end); if (!r) break;
        var n = idxOf[t.id] || 0; idxOf[t.id] = n + 1;
        ev.push({ k: 'task', t: t, sid: sid, start: r[0], end: r[1], ord: 2, key: Y.iso(date) + '|' + t.id + '|' + n });
        left[t.id] -= r[2]; planned += r[2];
      }
    }
    flex.forEach(function (t) { left[t.id] = t.min; });
    flex.filter(function (t) { return t.pin !== 'auto'; }).forEach(function (t) { place(t, t.pin); });
    flex.filter(function (t) { return left[t.id] > 0; }).sort(function (a, b) {
      return (RANK[a.level] - RANK[b.level]) || ((b.prio ? 1 : 0) - (a.prio ? 1 : 0)) || (a._i - b._i);
    }).forEach(function (t) {
      (LEVEL_ORDER[t.level] || LEVEL_ORDER.light).forEach(function (sid) { if (sid !== t.pin) place(t, sid); });
      if (left[t.id] > 0) unsched.push({ t: t, left: left[t.id] });
    });
    var pieces = {};
    ev.forEach(function (e) { if (e.k === 'task') pieces[e.t.id] = (pieces[e.t.id] || 0) + 1; });
    ev.forEach(function (e) { if (e.k === 'task' && pieces[e.t.id] > 1) e.part = true; });

    var free = 0;
    Y.SLOTS.forEach(function (m) {
      var sl = slots[m.id], l = sl.free.reduce(function (a, iv) { return a + iv[1] - iv[0]; }, 0);
      free += l;
      ev.push({ k: 'slot', m: m, start: sl.start, end: sl.end, left: l, ord: 0 });
    });
    ev.push({ k: 'wake', start: wake, end: wake + 10, ord: 1 });
    ev.push({ k: 'anchor', id: 'fajr', name: 'الفجر', start: fajrAt, end: fajrAt + 20, note: 'أول وحدة في اليوم. اطلبي من الله العون على كل ما نويتِ، ثم ابدئي بأصعب مهمة.', ord: 1 });
    ev.push({ k: 'anchor', id: 'duha', name: 'الضحى', start: duha, end: duha + 10, note: 'استراحة 10 دقائق بدون جوال: ركعتان وشي دافي تشربيه.', ord: 1 });
    ev.push({ k: 'anchor', id: 'dhuhr', name: fri ? 'الجمعة' : 'الظهر', start: p.dhuhr, end: p.dhuhr + dhDur, note: fri ? 'الغسل والتبكير للجمعة، وبعدها الغدا.' : 'استراحة الظهر: شكر الله على ما مضى وتجديد النية.', ord: 1 });
    ev.push({ k: 'rest', start: restS, end: restE, ord: 1 });
    ev.push({ k: 'anchor', id: 'asr', name: 'العصر', start: p.asr, end: p.asr + 15, note: 'جلسة مع الله قبل الأعمال الخفيفة.', ord: 1 });
    ev.push({ k: 'anchor', id: 'maghrib', name: 'المغرب', start: p.maghrib, end: p.maghrib + 15, note: 'بداية وقت الهدوء.', ord: 1 });
    ev.push({ k: 'anchor', id: 'isha', name: 'العشاء', start: p.isha, end: p.isha + 15, note: 'بعدها وقت لمهام هادئة وخفيفة قبل النوم.', ord: 1 });
    ev.push({ k: 'winddown', start: sleep - 30, end: sleep, ord: 1 });
    ev.push({ k: 'sleep', start: sleep, end: sleep, hours: (wake + 1440 - sleep) / 60, ord: 1 });

    var iso = Y.iso(date);
    var examsToday = (S.exams || []).filter(function (e) { return e.date === iso && (e.score == null || e.score === ''); });
    return { ev: ev, unsched: unsched, planned: planned, free: free, p: p, examsToday: examsToday };
  };

  /* ---------- العلامات ---------- */
  Y.grades = function (S) {
    var per = {}, sumW = 0, sumC = 0;
    Y.COURSES.forEach(function (c) {
      var got = 0, max = 0, n = 0;
      (S.exams || []).forEach(function (e) {
        if (e.course !== c.id || e.score == null || e.score === '' || !(+e.max > 0)) return;
        got += +e.score; max += +e.max; n++;
      });
      if (n) {
        var pct = got / max * 100; per[c.id] = { pct: pct, n: n };
        if (c.credits > 0) { sumW += pct * c.credits; sumC += c.credits; }
      }
    });
    return { per: per, overall: sumC ? sumW / sumC : null };
  };

  root.Y = Y;
  if (typeof module !== 'undefined' && module.exports) module.exports = Y;
})(typeof window !== 'undefined' ? window : globalThis);
