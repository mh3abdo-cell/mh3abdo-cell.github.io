/* كشوفات المواقع — Bilingual i18n (Arabic RTL & English LTR) */
(function(){
  var LANG_KEY = "kushufat-lang";
  var MONTHS = {
    ar: ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"],
    en: ["January","February","March","April","May","June","July","August","September","October","November","December"]
  };
  var MONTHS_SHORT = {
    ar: ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"],
    en: ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"]
  };
  var DOW = {
    ar: ["أحد","اثنين","ثلاثاء","أربعاء","خميس","جمعة","سبت"],
    en: ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
  };

  var DICT = {
    ar: {
      appTitle: "كشوفات المواقع",
      appSub: "كشوف شهرية للعمال وحراس الأمن",
      skipToContent: "تخطّي إلى المحتوى",
      offlinePill: "بدون إنترنت",
      installTitle: "تثبيت التطبيق",
      installAria: "تثبيت التطبيق على الجهاز",
      themeTitle: "المظهر",
      themeAria: "تغيير المظهر",
      menuTitle: "القائمة",
      menuAria: "القائمة والحساب",
      langToggleText: "EN",
      langToggleAria: "Switch to English",
      headerLogout: "خروج",
      headerLogoutAria: "تسجيل الخروج",
      headerSignIn: "دخول",
      headerSignInAria: "العودة إلى شاشة الدخول",
      footNote: "نظام كشوفات المواقع — مزامنة سحابية آمنة ومعزولة لكل شركة، أو حفظ محلي في جهازك.",
      loadingAccount: "جاري تحميل بيانات حسابك...",
      singleFileTitle: "كشوفات المواقع — نسخة ملف واحد",

      /* Sync & Roles */
      roleAdmin: "مدير",
      roleSupervisor: "مشرف",
      roleLocal: "حفظ محلي",
      syncOffline: "بدون إنترنت — يُحفظ محلياً",
      syncSaving: "جاري المزامنة...",
      syncOnline: "متصل ومزامَن",

      /* Auth */
      authHeroSub: "نظام متعدد الشركات لإدارة كشوف حضور العمال وحراس الأمن بمزامنة سحابية فورية",
      authTabLogin: "تسجيل الدخول",
      authTabRegister: "تسجيل شركة جديدة",
      authTabInvite: "انضمام بدعوة",
      emailLabel: "البريد الإلكتروني",
      emailPlaceholder: "name@company.com",
      passLabel: "كلمة المرور",
      passPlaceholder: "••••••••",
      passMinPlaceholder: "6 أحرف على الأقل",
      loginBtn: "دخول",
      forgotPassBtn: "نسيت كلمة المرور؟",
      companyNameLabel: "اسم الشركة",
      companyNamePlaceholder: "مثال: شركة النيل للأمن والمقاولات",
      adminNameLabel: "اسم المدير",
      adminNamePlaceholder: "مثال: مصطفى حسين",
      createCompanyBtn: "إنشاء حساب الشركة",
      inviteCodeLabel: "كود الدعوة",
      inviteCodePlaceholder: "مثال: KSH-8492A1",
      yourNameLabel: "اسمك",
      yourNamePlaceholder: "مثال: أحمد المشرف",
      joinCompanyBtn: "انضمام إلى الشركة",
      orText: "أو",
      localModeBtn: "الاستخدام محلياً على هذا الجهاز فقط (بدون حساب)",
      localBannerText: "أنت في الوضع المحلي — البيانات محفوظة على هذا الجهاز فقط.",
      localSwitchCloud: "تسجيل الدخول السحابي",

      /* Sites & Dashboard */
      sitesHeading: "مواقع الشركة",
      sitesHeadingLocal: "مواقعك",
      sitesSub: "{count} موقع · الشهر الحالي: {month}",
      newSiteBtn: "+ موقع جديد",
      tabSites: "المواقع",
      tabTeam: "الفريق والدعوات",
      exportCompanyCsv: "تصدير كشف الشركة",
      printCompanyReport: "طباعة تقرير الشركة",
      kpiSites: "عدد المواقع",
      kpiWorkers: "إجمالي العمال والحراس",
      kpiCompletion: "اكتمال إدخال الشهر",
      kpiDuty: "إجمالي الدوتي",
      kpiOt: "إجمالي الأوفرتايم",
      kpiGuards: "أيام حراس الأمن",
      searchPlaceholder: "ابحث باسم الموقع...",
      searchAria: "بحث في المواقع",
      filterAll: "الكل",
      filterWorkers: "عمال",
      filterGuards: "حراس أمن",
      typeWorkers: "عمال دوتي + أوفرتايم",
      typeGuards: "حراس أمن 12 ساعة",
      typeWorkersShort: "عمال",
      typeGuardsShort: "حراس 12س",
      typeWorkersOpt: "عمال — دوتي 8 + أوفرتايم 4 / 16",
      typeGuardsOpt: "حراس أمن — دوام 12 ساعة",
      noSitesTitle: "ما أضفت أي موقع بعد",
      noSitesDesc: "أضف أول موقع لشركتك، وبعدها أضف الأسماء أو ادعُ مشرفاً لمتابعة الموقع.",
      noSitesDescLocal: "أضف أول موقع، وبعدها امسح أسماء العمال من Excel أو PDF أو صورة الكشف بضغطة واحدة.",
      addDemoBtn: "تجربة بموقع مثال",
      noSearchResults: "لا توجد مواقع تطابق بحثك.",
      workerUnit: "عامل",
      guardUnit: "حارس",
      noNamesYet: "لا أسماء بعد",
      openSheetBtn: "افتح الكشف",
      editSiteTitle: "تعديل الموقع",
      deleteSiteTitle: "حذف الموقع",
      lastUpdate: "آخر تحديث",
      siteNameLabel: "اسم الموقع",
      siteNamePlaceholder: "مثال: بلدية الدوحة",
      siteZoneLabel: "المنطقة / القسم (اختياري)",
      siteZonePlaceholder: "مثال: ZONE B",
      siteTypeLabel: "نوع الكشف",
      addSiteTitle: "موقع جديد",
      addSiteSave: "إضافة الموقع",
      editSiteHeading: "تعديل بيانات الموقع",
      saveBtn: "حفظ",
      cancelBtn: "إلغاء",
      deleteBtn: "حذف",
      closeBtn: "إغلاق",
      backBtn: "رجوع",

      /* Supervisor Home */
      supTitle: "مواقعك المخصّصة",
      supSub: "{count} موقع مخصّص لك · {month}",
      supNoSitesTitle: "لا توجد مواقع مخصّصة لك حالياً",
      supNoSitesDesc: "تواصل مع مدير الشركة لتخصيص المواقع التي تشرف عليها.",

      /* Team & Invites */
      createInviteHeading: "إنشاء دعوة مشرف جديد",
      createInviteDesc: "اختر المواقع التي سيشرف عليها المشرف، ثم شارك رابط أو كود الدعوة معه.",
      selectSitesWarning: "أضف موقعاً واحداً على الأقل قبل إنشاء دعوة مشرف.",
      createInviteBtn: "إنشاء رابط وكود دعوة",
      activeInvitesHeading: "الدعوات النشطة ({count})",
      noActiveInvites: "لا توجد دعوات نشطة حالياً.",
      copyLinkBtn: "نسخ الرابط",
      copyCodeBtn: "نسخ الكود",
      whatsappBtn: "واتساب",
      cancelInviteBtn: "إلغاء",
      supervisorsHeading: "المشرفون ({count})",
      noSupervisors: "لا يوجد مشرفون مسجلون في الشركة بعد.",
      statusActive: "نشط",
      statusRevoked: "معطّل",
      noAssignedSites: "بدون مواقع مخصّصة",
      editSitesBtn: "تعديل المواقع",
      revokeBtn: "إيقاف الصلاحية",
      reactivateBtn: "إعادة التفعيل",
      editSupSitesTitle: "تعديل مواقع: {name}",
      saveSitesBtn: "حفظ المواقع",
      confirmRevokeTitle: "إيقاف صلاحية المشرف",
      confirmRevokeBody: "سيفقد «{name}» الوصول لجميع مواقع الشركة فوراً. يمكنك إعادة تفعيله لاحقاً.",
      confirmRevokeOk: "إيقاف الصلاحية",
      whatsappInviteText: "تمت دعوتك للانضمام كمشرف في شركة «{company}» على نظام كشوفات المواقع.\nكود الدعوة: {code}\nالرابط المباشر: {url}",

      /* Timesheet */
      backToSites: "كل المواقع",
      monthInputPct: "إدخال الشهر {pct}٪",
      scanBtn: "استيراد ملف",
      exportXlsxBtn: "تصدير Excel",
      exportCsvBtn: "تصدير CSV",
      printViewBtn: "طباعة",
      addWorkerBtn: "+ عامل",
      addGuardBtn: "+ حارس",
      prevMonth: "الشهر السابق",
      nextMonth: "الشهر التالي",
      pickMonth: "اختر الشهر",
      fillDutyAll: "تعبئة الشهر (دوتي للكل)",
      fillGuardsAll: "تعبئة الشهر (12 للكل)",
      fillOt4All: "أوفرتايم 4 للكل",
      clearMonthBtn: "مسح الشهر",
      legendGuard: "12 = يوم شغل — اضغط الخانة للتبديل",
      legendDuty: "8 دوام (دوتي)",
      legendOt4: "4 إضافي = نصف يوم",
      legendOt16: "16 = دوام 24 ساعة = يومان",
      legendTapHint: "اضغط خانة الإضافي للتبديل: فارغ ← 4 ← 16 ← فارغ",
      emptySheetTitle: "ما في أسماء في هذا الموقع بعد",
      emptySheetDesc: "أضف الأسماء واحداً واحداً أو بالجملة، أو استوردها من ملف Excel / CSV / PDF / صورة الكشف.",
      addNamesBtn: "+ إضافة أسماء",
      scanFileBtn: "استيراد ملف",

      /* Table Headers & Rows (Matching Excel Template) */
      colNum: "#",
      colName: "الاسم",
      colType: "النوع",
      colTotal: "الإجمالي",
      rowDuty: "دوام",
      rowOt: "إضافي",
      rowGuard: "12 س",
      dailyDutyCount: "عدد الدوتي اليومي",
      dailyGuardCount: "عدد الحراس اليومي",
      grandTotalDuty: "دوتي",
      grandTotalOt: "إضافي",
      grandTotalDays: "أيام",
      sheetNoteLabel: "ملاحظات",
      sheetNotePlaceholder: "اكتب ملاحظة لهذا الشهر (مثال: يوم 10 ذهب 2 حراس إلى الداخلية)...",
      fillWorkerShort: "تعبئة",
      fillWorkerTitle: "تعبئة الشهر لهذا الاسم",
      editWorkerTitle: "تعديل الاسم",
      deleteWorkerTitle: "حذف",
      sheetHintGuards: "الإجمالي لكل حارس = عدد أيام الشغل. الصف الأخير يبين عدد الحراس الموجودين في كل يوم.",
      sheetHintWorkers: "صف الدوام (8) فوق وصف الإضافي (4 / 16) تحته لكل عامل. إجمالي الإضافي = ((أيام 16 × 12) + (أيام الإضافي × 4)) ÷ 8.",
      sheetHintAutoSave: "كل تعديل يُحفظ تلقائياً. اسحب الجدول أفقياً لباقي الأيام.",

      /* Worker Modals */
      addWorkerModalTitle: "إضافة عامل / عمال",
      addGuardModalTitle: "إضافة حارس / حراس",
      oneNameLabel: "اسم واحد",
      oneNamePlaceholder: "مثال: محمد علي",
      bulkNamesLabel: "أو الصق عدة أسماء دفعة واحدة (كل اسم في سطر)",
      bulkNamesPlaceholder: "أحمد محمود\nسعيد حسن\nخالد إبراهيم",
      addBtn: "إضافة",
      editWorkerModalTitle: "تعديل الاسم",
      nameLabel: "الاسم",
      fillWorkerModalTitle: "تعبئة شهر {month} — {name}",
      fillDutyFull: "تعبئة الشهر كامل دوتي (8)",
      fillGuardsFull: "تعبئة الشهر كامل (12)",
      fillOt4Full: "تعبئة الشهر كامل إضافي (4)",
      clearWorkerMonth: "مسح شهر هذا الاسم",

      /* Summary & Calc */
      summaryHeading: "ملخص الشهر — {month}",
      exportSummaryCsv: "تصدير الملخص CSV",
      sumWorkDays12: "أيام الشغل (12)",
      sumDutyDays: "أيام الدوام",
      sumOt4: "إضافي 4",
      sumOt16: "إضافي 16",
      sumOtDays: "أيام الإضافي",
      sumGrandTotal: "الإجمالي",
      sumAvgDuty: "متوسط الحضور اليومي",
      sumMinDay: "أقل يوم ({day})",
      sumMaxDay: "أعلى يوم ({day})",
      sumPerDay: "{val} / يوم",
      calcDetailsTitle: "كيف تُحسب الأرقام في الكشف؟",
      calcWorkersTitle: "عمال (دوام + إضافي)",
      calcWorkersDuty: "أيام الدوام = عدد الأيام التي سُجِّل فيها دوام (8).",
      calcWorkersOt: "أيام الإضافي = ",
      calcWorkersEx: "مثال: 31 يوم دوام + 22 يوم (4) + 9 أيام (16) ← الإضافي = ((9×12)+(31×4))÷8 = 29 يوماً.",
      calcGuardsTitle: "حراس أمن (12 ساعة)",
      calcGuardsDesc: "إجمالي أيام الشغل = عدد الأيام التي سُجِّل فيها دوام (12).",
      calcGuardsFoot: "الصف الأخير في الكشف يحسب تلقائياً عدد الحراس الموجودين في كل يوم.",
      calcPrivacy: "بياناتك محمية ومعزولة لشركتك فقط؛ ويمكنك التبديل للوضع المحلي في أي وقت.",

      /* Print View */
      exitPrintBtn: "رجوع للكشف",
      printNowBtn: "طباعة / حفظ PDF",
      printCompanyHeading: "تقرير حضور الشركة — {month}",

      /* Menu & Account */
      menuHeading: "الحساب والإعدادات",
      menuLanguage: "تغيير اللغة: English",
      menuThemeAuto: "المظهر: تلقائي",
      menuThemeLight: "المظهر: فاتح",
      menuThemeDark: "المظهر: داكن",
      menuBackup: "حفظ نسخة احتياطية JSON",
      menuRestore: "استعادة نسخة احتياطية JSON",
      menuSingleFile: "تحميل نسخة ملف واحد (أوفلاين)",
      menuSwitchCloud: "الدخول بحساب سحابي",
      menuSwitchLocal: "العمل محلياً بدون حساب",
      menuLogout: "تسجيل الخروج",
      menuInstall: "تثبيت التطبيق على الجهاز",

      /* Scan / Import */
      scanModalTitle: "استيراد أسماء من ملف",
      scanModalDesc: "اختر ملف Excel (.xlsx) أو CSV أو PDF أو صورة للكشف — سنقرأ الأسماء ونعرضها لك للمراجعة قبل الإضافة.",
      chooseFileBtn: "اختيار ملف",
      pasteNamesHeading: "أو الصق الأسماء مباشرة",
      importSelectedBtn: "استيراد المحدد",
      importPreviewTitle: "مراجعة الأسماء المستخرجة ({count})",
      importNoNames: "لم نجد أسماء واضحة في الملف — يمكنك لصقها يدوياً.",
      ocrReading: "جاري قراءة الصورة...",

      /* Confirmations & Toasts */
      confirmClearMonthTitle: "مسح بيانات الشهر",
      confirmClearMonthBody: "سيتم مسح جميع خانات شهر {month} في موقع «{site}».",
      confirmClearMonthOk: "مسح الشهر",
      confirmDeleteSiteTitle: "حذف الموقع",
      confirmDeleteSiteBody: "سيتم حذف موقع «{site}» وجميع كشوفه نهائياً.",
      confirmDeleteWorkerTitle: "حذف الاسم",
      confirmDeleteWorkerBody: "سيتم حذف «{name}» من هذا الموقع.",
      confirmRestoreTitle: "استعادة نسخة احتياطية",
      confirmRestoreBody: "ستحل النسخة الاحتياطية ({count} موقع) محل البيانات الحالية في هذا الجهاز.",
      confirmRestoreOk: "استعادة",
      toastAddedSite: "تمت إضافة الموقع",
      toastUpdatedSite: "تم تحديث بيانات الموقع",
      toastDeletedSite: "تم حذف الموقع",
      toastAddedWorkers: "تمت إضافة {added} اسم",
      toastAddedWorkersSkipped: "تمت إضافة {added} اسم، وتم تخطي {skipped} مكرر",
      toastNoNewWorkers: "لم تُضف أسماء جديدة",
      toastUpdatedWorker: "تم تحديث الاسم",
      toastDeletedWorker: "تم حذف الاسم",
      toastFilledMonth: "تمت تعبئة الشهر",
      toastClearedMonth: "تم مسح بيانات الشهر",
      toastNoteSaved: "تم حفظ الملاحظة",
      toastXlsxExported: "تم تنزيل ملف Excel (.xlsx) بالمعادلات الكاملة",
      toastCsvExported: "تم تنزيل ملف CSV",
      toastSummaryCsvExported: "تم تنزيل ملخص الشهر CSV",
      toastCompanyCsvExported: "تم تنزيل كشف الشركة الموحد CSV",
      toastBackupSaved: "تم حفظ النسخة الاحتياطية JSON",
      toastBackupRestored: "تمت استعادة النسخة الاحتياطية",
      toastBackupInvalid: "الملف ليس نسخة احتياطية صالحة",
      toastSingleFileSaved: "تم تنزيل نسخة ملف واحد — تفتح من جهازك بدون إنترنت",
      toastDemoAdded: "تم إنشاء موقع مثال للتجربة — عدّله أو احذفه بحرية",
      toastAdminOnlyAdd: "إضافة المواقع متاحة للمدير فقط",
      toastAdminOnlyEdit: "تعديل الموقع متاح للمدير فقط",
      toastAdminOnlyDelete: "حذف الموقع متاح للمدير فقط",
      toastSiteNameRequired: "اكتب اسم الموقع أولاً",
      toastNameRequired: "اكتب الاسم أولاً",
      toastCopied: "تم النسخ",
      toastCopyFailed: "تعذّر النسخ التلقائي — انسخ النص يدوياً",
      toastInviteCreated: "تم إنشاء كود الدعوة: {code}",
      toastInviteCancelled: "تم إلغاء الدعوة",
      toastSelectOneSite: "اختر موقعاً واحداً على الأقل",
      toastSitesUpdated: "تم تحديث المواقع المخصّصة للمشرف",
      toastSupRevoked: "تم إيقاف صلاحية المشرف",
      toastSupReactivated: "تمت إعادة تفعيل المشرف",
      toastResetSent: "تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك",
      toastEnterEmailFirst: "اكتب بريدك الإلكتروني أولاً",
      toastFillAllFields: "أكمل جميع الحقول المطلوبة",
      toastPassShort: "كلمة المرور يجب أن تكون 6 أحرف على الأقل",
      toastLoggedOut: "تم تسجيل الخروج",
      toastAccountDisabled: "تم تعطيل هذا الحساب من قِبل مدير الشركة.",
      toastUpdateAvailable: "يتوفر تحديث جديد للتطبيق",
      toastUpdateNow: "تحديث الآن",
      demoSiteName: "موقع مثال — بلدية الدوحة",
      demoZone: "ZONE B",
      demoNote: "مثال: يوم 10 ذهب 2 حراس إلى الداخلية",

      /* Firebase Errors */
      errInvalidCred: "البريد الإلكتروني أو كلمة المرور غير صحيحة",
      errEmailInUse: "هذا البريد الإلكتروني مسجل مسبقاً — جرّب تسجيل الدخول",
      errWeakPass: "كلمة المرور ضعيفة — استخدم 6 أحرف على الأقل",
      errInvalidEmail: "صيغة البريد الإلكتروني غير صحيحة",
      errTooManyReq: "محاولات كثيرة متتالية — انتظر قليلاً ثم أعد المحاولة",
      errNetwork: "تعذّر الاتصال بالإنترنت — تحقق من الشبكة وحاول مجدداً",
      errPermDenied: "ليست لديك صلاحية لتنفيذ هذا الإجراء",
      errInviteInvalid: "كود الدعوة غير صحيح أو منتهي الصلاحية",
      errGeneric: "حدث خطأ غير متوقع، حاول مرة أخرى"
    },
    en: {
      appTitle: "Kushufat Sites",
      appSub: "Monthly Attendance Sheets for Workers & Security Guards",
      skipToContent: "Skip to content",
      offlinePill: "Offline",
      installTitle: "Install App",
      installAria: "Install app on device",
      themeTitle: "Theme",
      themeAria: "Change theme",
      menuTitle: "Menu",
      menuAria: "Menu & Account",
      langToggleText: "العربية",
      langToggleAria: "التبديل إلى العربية",
      headerLogout: "Logout",
      headerLogoutAria: "Sign out",
      headerSignIn: "Sign In",
      headerSignInAria: "Back to the sign-in screen",
      footNote: "Kushufat Sites — Secure multi-company cloud sync, or offline local storage on your device.",
      loadingAccount: "Loading your account...",
      singleFileTitle: "Kushufat Sites — Single File Edition",

      /* Sync & Roles */
      roleAdmin: "Admin",
      roleSupervisor: "Supervisor",
      roleLocal: "Local",
      syncOffline: "Offline — Saved locally",
      syncSaving: "Syncing...",
      syncOnline: "Online & Synced",

      /* Auth */
      authHeroSub: "Multi-company attendance & timesheet platform for workers and security guards with real-time cloud sync",
      authTabLogin: "Sign In",
      authTabRegister: "New Company",
      authTabInvite: "Join Invite",
      emailLabel: "Email Address",
      emailPlaceholder: "name@company.com",
      passLabel: "Password",
      passPlaceholder: "••••••••",
      passMinPlaceholder: "At least 6 characters",
      loginBtn: "Sign In",
      forgotPassBtn: "Forgot password?",
      companyNameLabel: "Company Name",
      companyNamePlaceholder: "e.g. Nile Security & Contracting",
      adminNameLabel: "Manager Name",
      adminNamePlaceholder: "e.g. Mostafa Hussein",
      createCompanyBtn: "Create Company Account",
      inviteCodeLabel: "Invite Code",
      inviteCodePlaceholder: "e.g. KSH-8492A1",
      yourNameLabel: "Your Name",
      yourNamePlaceholder: "e.g. Ahmed Supervisor",
      joinCompanyBtn: "Join Company",
      orText: "or",
      localModeBtn: "Use locally on this device only (no account)",
      localBannerText: "Local Mode — Data is saved only on this device.",
      localSwitchCloud: "Cloud Sign In",

      /* Sites & Dashboard */
      sitesHeading: "Company Sites",
      sitesHeadingLocal: "Your Sites",
      sitesSub: "{count} sites · Current month: {month}",
      newSiteBtn: "+ New Site",
      tabSites: "Sites",
      tabTeam: "Team & Invites",
      exportCompanyCsv: "Export Company CSV",
      printCompanyReport: "Print Company Report",
      kpiSites: "Total Sites",
      kpiWorkers: "Total Staff",
      kpiCompletion: "Month Completion",
      kpiDuty: "Total Duty",
      kpiOt: "Total O/T",
      kpiGuards: "Guard Shift Days",
      searchPlaceholder: "Search by site name...",
      searchAria: "Search sites",
      filterAll: "All",
      filterWorkers: "Workers",
      filterGuards: "Security Guards",
      typeWorkers: "Workers (Duty + O/T)",
      typeGuards: "Security Guards (12h)",
      typeWorkersShort: "Workers",
      typeGuardsShort: "Guards 12h",
      typeWorkersOpt: "Workers — 8h Duty + 4h / 16h O/T",
      typeGuardsOpt: "Security Guards — 12h Shift",
      noSitesTitle: "No sites added yet",
      noSitesDesc: "Add your company's first site, then add staff or invite a supervisor to manage it.",
      noSitesDescLocal: "Add your first site, then import names from Excel, PDF, or a photo of your timesheet.",
      addDemoBtn: "Try Sample Site",
      noSearchResults: "No sites match your search.",
      workerUnit: "worker",
      guardUnit: "guard",
      noNamesYet: "No names yet",
      openSheetBtn: "Open Sheet",
      editSiteTitle: "Edit Site",
      deleteSiteTitle: "Delete Site",
      lastUpdate: "Updated",
      siteNameLabel: "Site Name",
      siteNamePlaceholder: "e.g. Doha Municipality",
      siteZoneLabel: "Zone / Section (optional)",
      siteZonePlaceholder: "e.g. ZONE B",
      siteTypeLabel: "Timesheet Type",
      addSiteTitle: "New Site",
      addSiteSave: "Add Site",
      editSiteHeading: "Edit Site Details",
      saveBtn: "Save",
      cancelBtn: "Cancel",
      deleteBtn: "Delete",
      closeBtn: "Close",
      backBtn: "Back",

      /* Supervisor Home */
      supTitle: "Your Assigned Sites",
      supSub: "{count} assigned site(s) · {month}",
      supNoSitesTitle: "No sites assigned yet",
      supNoSitesDesc: "Contact your company manager to assign sites to your account.",

      /* Team & Invites */
      createInviteHeading: "Invite a New Supervisor",
      createInviteDesc: "Select the sites this supervisor will manage, then share the invite link or code.",
      selectSitesWarning: "Add at least one site before creating a supervisor invite.",
      createInviteBtn: "Create Invite Link & Code",
      activeInvitesHeading: "Active Invites ({count})",
      noActiveInvites: "No active invites right now.",
      copyLinkBtn: "Copy Link",
      copyCodeBtn: "Copy Code",
      whatsappBtn: "WhatsApp",
      cancelInviteBtn: "Cancel",
      supervisorsHeading: "Supervisors ({count})",
      noSupervisors: "No supervisors have joined this company yet.",
      statusActive: "Active",
      statusRevoked: "Revoked",
      noAssignedSites: "No assigned sites",
      editSitesBtn: "Edit Sites",
      revokeBtn: "Revoke Access",
      reactivateBtn: "Reactivate",
      editSupSitesTitle: "Edit Sites: {name}",
      saveSitesBtn: "Save Sites",
      confirmRevokeTitle: "Revoke Supervisor Access",
      confirmRevokedBody: "'{name}' will immediately lose access to all company sites. You can reactivate them later.",
      confirmRevokeBody: "'{name}' will immediately lose access to all company sites. You can reactivate them later.",
      confirmRevokeOk: "Revoke Access",
      whatsappInviteText: "You are invited to join '{company}' as a Supervisor on Kushufat Sites.\nInvite Code: {code}\nDirect Link: {url}",

      /* Timesheet */
      backToSites: "All Sites",
      monthInputPct: "Month entry {pct}%",
      scanBtn: "Import File",
      exportXlsxBtn: "Export Excel",
      exportCsvBtn: "Export CSV",
      printViewBtn: "Print",
      addWorkerBtn: "+ Worker",
      addGuardBtn: "+ Guard",
      prevMonth: "Previous month",
      nextMonth: "Next month",
      pickMonth: "Select month",
      fillDutyAll: "Fill Month (Duty All)",
      fillGuardsAll: "Fill Month (12h All)",
      fillOt4All: "Fill O/T 4 All",
      clearMonthBtn: "Clear Month",
      legendGuard: "12 = Work day — tap cell to toggle",
      legendDuty: "8 Duty",
      legendOt4: "4 O/T = Half day",
      legendOt16: "16 = 24h shift = 2 days",
      legendTapHint: "Tap O/T cell to cycle: Empty → 4 → 16 → Empty",
      emptySheetTitle: "No names in this site yet",
      emptySheetDesc: "Add names one by one or in bulk, or import them from Excel, CSV, PDF, or a timesheet photo.",
      addNamesBtn: "+ Add Names",
      scanFileBtn: "Import File",

      /* Table Headers & Rows (Matching Excel Template) */
      colNum: "#",
      colName: "Name",
      colType: "Type",
      colTotal: "Total",
      rowDuty: "duty",
      rowOt: "o/t",
      rowGuard: "12h",
      dailyDutyCount: "Daily Duty",
      dailyGuardCount: "Daily Guards",
      grandTotalDuty: "Duty",
      grandTotalOt: "O/T",
      grandTotalDays: "Days",
      sheetNoteLabel: "Note",
      sheetNotePlaceholder: "Add a note for this month (e.g. Date 10: 2 Security Go to MOI)...",
      fillWorkerShort: "Fill",
      fillWorkerTitle: "Fill month for this person",
      editWorkerTitle: "Edit Name",
      deleteWorkerTitle: "Delete",
      sheetHintGuards: "Total per guard = number of 12h work days. The bottom row shows daily headcount.",
      sheetHintWorkers: "Duty row (8) on top, O/T row (4 / 16) below. O/T Total = ((days of 16 × 12) + (O/T days × 4)) ÷ 8.",
      sheetHintAutoSave: "Every change saves automatically. Scroll horizontally to view all days.",

      /* Worker Modals */
      addWorkerModalTitle: "Add Worker(s)",
      addGuardModalTitle: "Add Security Guard(s)",
      oneNameLabel: "Single Name",
      oneNamePlaceholder: "e.g. Benson Mbugua Kimani (SUP)",
      bulkNamesLabel: "Or paste multiple names (one per line)",
      bulkNamesPlaceholder: "Benson Mbugua Kimani (SUP)\nHarri Shunkar Singh\nMark Odhiambo (CCTV)",
      addBtn: "Add",
      editWorkerModalTitle: "Edit Name",
      nameLabel: "Name",
      fillWorkerModalTitle: "Fill {month} — {name}",
      fillDutyFull: "Fill full month Duty (8)",
      fillGuardsFull: "Fill full month (12h)",
      fillOt4Full: "Fill full month O/T (4)",
      clearWorkerMonth: "Clear this person's month",

      /* Summary & Calc */
      summaryHeading: "Monthly Summary — {month}",
      exportSummaryCsv: "Export Summary CSV",
      sumWorkDays12: "Work Days (12h)",
      sumDutyDays: "Duty Days",
      sumOt4: "O/T 4h Days",
      sumOt16: "O/T 16h Days",
      sumOtDays: "O/T Total Days",
      sumGrandTotal: "Total",
      sumAvgDuty: "Daily Average",
      sumMinDay: "Lowest Day ({day})",
      sumMaxDay: "Peak Day ({day})",
      sumPerDay: "{val} / day",
      calcDetailsTitle: "How are timesheet totals calculated?",
      calcWorkersTitle: "Workers (Duty + O/T)",
      calcWorkersDuty: "Duty Total = count of days marked with duty (8).",
      calcWorkersOt: "O/T Total = ",
      calcWorkersEx: "Example: 31 duty days + 22 days (4) + 9 days (16) → O/T = ((9×12)+(31×4))÷8 = 29 days.",
      calcGuardsTitle: "Security Guards (12h)",
      calcGuardsDesc: "Total Work Days = count of days marked with 12h shift.",
      calcGuardsFoot: "The bottom row automatically counts present guards for each day.",
      calcPrivacy: "Your data is isolated to your company; you can also switch to local-only mode anytime.",

      /* Print View */
      exitPrintBtn: "Back to Sheet",
      printNowBtn: "Print / Save PDF",
      printCompanyHeading: "Company Attendance Report — {month}",

      /* Menu & Account */
      menuHeading: "Account & Settings",
      menuLanguage: "Switch Language: العربية",
      menuThemeAuto: "Theme: Auto",
      menuThemeLight: "Theme: Light",
      menuThemeDark: "Theme: Dark",
      menuBackup: "Download JSON Backup",
      menuRestore: "Restore JSON Backup",
      menuSingleFile: "Download Single-File Offline HTML",
      menuSwitchCloud: "Sign In to Cloud Account",
      menuSwitchLocal: "Use Local Mode (No Account)",
      menuLogout: "Sign Out",
      menuInstall: "Install App on Device",

      /* Scan / Import */
      scanModalTitle: "Import Names from File",
      scanModalDesc: "Select an Excel (.xlsx), CSV, PDF, or photo of your sheet — names will be extracted for your review.",
      chooseFileBtn: "Choose File",
      pasteNamesHeading: "Or paste names directly",
      importSelectedBtn: "Import Selected",
      importPreviewTitle: "Review Extracted Names ({count})",
      importNoNames: "No clear names found in the file — you can paste them manually.",
      ocrReading: "Reading image...",

      /* Confirmations & Toasts */
      confirmClearMonthTitle: "Clear Month Data",
      confirmClearMonthBody: "All entries for {month} in '{site}' will be cleared.",
      confirmClearMonthOk: "Clear Month",
      confirmDeleteSiteTitle: "Delete Site",
      confirmDeleteSiteBody: "Site '{site}' and all its timesheets will be permanently deleted.",
      confirmDeleteWorkerTitle: "Delete Name",
      confirmDeleteWorkerBody: "Remove '{name}' from this site?",
      confirmRestoreTitle: "Restore Backup",
      confirmRestoreBody: "This backup ({count} site(s)) will replace the current data on this device.",
      confirmRestoreOk: "Restore",
      toastAddedSite: "Site added",
      toastUpdatedSite: "Site updated",
      toastDeletedSite: "Site deleted",
      toastAddedWorkers: "Added {added} name(s)",
      toastAddedWorkersSkipped: "Added {added} name(s), skipped {skipped} duplicate(s)",
      toastNoNewWorkers: "No new names added",
      toastUpdatedWorker: "Name updated",
      toastDeletedWorker: "Name deleted",
      toastFilledMonth: "Month filled",
      toastClearedMonth: "Month cleared",
      toastNoteSaved: "Note saved",
      toastXlsxExported: "Excel (.xlsx) downloaded with live formulas",
      toastCsvExported: "CSV file downloaded",
      toastSummaryCsvExported: "Monthly summary CSV downloaded",
      toastCompanyCsvExported: "Company CSV downloaded",
      toastBackupSaved: "JSON backup downloaded",
      toastBackupRestored: "Backup restored",
      toastBackupInvalid: "Invalid backup file",
      toastSingleFileSaved: "Single-file HTML downloaded — works offline",
      toastDemoAdded: "Sample site created — edit or delete anytime",
      toastAdminOnlyAdd: "Only admins can add sites",
      toastAdminOnlyEdit: "Only admins can edit sites",
      toastAdminOnlyDelete: "Only admins can delete sites",
      toastSiteNameRequired: "Please enter a site name",
      toastNameRequired: "Please enter a name",
      toastCopied: "Copied to clipboard",
      toastCopyFailed: "Auto-copy unavailable — please copy manually",
      toastInviteCreated: "Invite code created: {code}",
      toastInviteCancelled: "Invite cancelled",
      toastSelectOneSite: "Select at least one site",
      toastSitesUpdated: "Supervisor sites updated",
      toastSupRevoked: "Supervisor access revoked",
      toastSupReactivated: "Supervisor reactivated",
      toastResetSent: "Password reset link sent to your email",
      toastEnterEmailFirst: "Please enter your email first",
      toastFillAllFields: "Please fill in all required fields",
      toastPassShort: "Password must be at least 6 characters",
      toastLoggedOut: "Signed out",
      toastAccountDisabled: "This account has been disabled by the company manager.",
      toastUpdateAvailable: "A new app update is available",
      toastUpdateNow: "Update Now",
      demoSiteName: "Doha Municipality",
      demoZone: "ZONE (B)",
      demoNote: "Date 10: 2 Security Go to MOI",

      /* Firebase Errors */
      errInvalidCred: "Invalid email or password",
      errEmailInUse: "This email is already registered — try signing in",
      errWeakPass: "Weak password — use at least 6 characters",
      errInvalidEmail: "Invalid email format",
      errTooManyReq: "Too many attempts — please wait a moment and try again",
      errNetwork: "Network error — check your connection and try again",
      errPermDenied: "You do not have permission for this action",
      errInviteInvalid: "Invalid or expired invite code",
      errGeneric: "Something went wrong, please try again"
    }
  };

  function getLang(){
    try {
      var v = localStorage.getItem(LANG_KEY);
      return (v === "en") ? "en" : "ar";
    } catch(e){ return "ar"; }
  }

  function t(key, vars){
    var l = getLang();
    var str = (DICT[l] && DICT[l][key] != null) ? DICT[l][key] : ((DICT.ar && DICT.ar[key] != null) ? DICT.ar[key] : key);
    if(vars){
      for(var k in vars){
        str = str.split("{" + k + "}").join(String(vars[k]));
      }
    }
    return str;
  }

  function applyLangToDom(){
    var l = getLang();
    var dir = (l === "en") ? "ltr" : "rtl";
    var root = document.documentElement;
    root.setAttribute("lang", l);
    root.setAttribute("dir", dir);
    document.title = t("appTitle");

    var pa = document.getElementById("printArea");
    if(pa) pa.setAttribute("dir", dir);

    var el;
    el = document.getElementById("skipLink"); if(el) el.textContent = t("skipToContent");
    el = document.getElementById("brandTitle"); if(el) el.textContent = t("appTitle");
    el = document.getElementById("brandSub"); if(el) el.textContent = t("appSub");
    el = document.getElementById("offlinePill"); if(el) el.textContent = t("offlinePill");
    el = document.getElementById("footNote"); if(el) el.textContent = t("footNote");

    el = document.getElementById("langBtn");
    if(el){
      el.textContent = t("langToggleText");
      el.setAttribute("aria-label", t("langToggleAria"));
      el.setAttribute("title", t("langToggleAria"));
    }
    el = document.getElementById("installBtn");
    if(el){ el.setAttribute("aria-label", t("installAria")); el.setAttribute("title", t("installTitle")); }
    el = document.getElementById("themeBtn");
    if(el){ el.setAttribute("aria-label", t("themeAria")); el.setAttribute("title", t("themeTitle")); }
    el = document.getElementById("menuBtn");
    if(el){ el.setAttribute("aria-label", t("menuAria")); el.setAttribute("title", t("menuTitle")); }
  }

  function setLang(code){
    var next = (code === "en") ? "en" : "ar";
    try { localStorage.setItem(LANG_KEY, next); } catch(e){}
    applyLangToDom();
    if(typeof window.onLangChanged === "function") window.onLangChanged(next);
  }

  function toggleLang(){
    setLang(getLang() === "ar" ? "en" : "ar");
  }

  function monthLabel(mk){
    var p = String(mk || "").split("-");
    var m = (+p[1] || 1) - 1;
    var l = getLang();
    return (MONTHS[l][m] || MONTHS.ar[m] || "") + " " + (p[0] || "");
  }

  function monthHeaderExcel(mk){
    var p = String(mk || "").split("-");
    var m = (+p[1] || 1) - 1;
    var l = getLang();
    if(l === "en") return (MONTHS_SHORT.en[m] || "") + " - " + (p[0] || "");
    return (MONTHS.ar[m] || "") + " - " + (p[0] || "");
  }

  function dowLabels(){
    return DOW[getLang()];
  }

  window.KushufatI18n = {
    lang: getLang,
    isEn: function(){ return getLang() === "en"; },
    t: t,
    setLang: setLang,
    toggleLang: toggleLang,
    applyLangToDom: applyLangToDom,
    monthLabel: monthLabel,
    monthHeaderExcel: monthHeaderExcel,
    dowLabels: dowLabels
  };

  if(document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", applyLangToDom);
  } else {
    applyLangToDom();
  }
})();
