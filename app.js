import { isCompleteSurvey, isSurveyDay, nextScreenAfterPrediction, surveyFollowupVisible } from "./study-days.mjs";
import { reconcileParticipantSchedule, scheduledResponseFields } from "./participant-schedule.mjs";
import { disablePush, enablePush, isIos, isSubscribed, pushSupport, registerServiceWorker, sendTestPush } from "./notifications.mjs";

registerServiceWorker();

const app = document.querySelector("#app");
const toast = document.querySelector("#toast");
const STORE_KEY = "puppy-study-prototype-v2";
const DEFAULT_STUDY_DAY_MINUTES = 1440;
const translations = {
  en: {
    title: "Puppy Day",
    tagline: "A little moment together, every day.",
    intro: "Meet your puppy and spend a few moments together each day. You’ll see what your puppy ate and how you played, then make a guess about their mood.",
    nameLabel: "What would you like to name your puppy?",
    namePlaceholder: "Your puppy’s name",
    begin: "Meet my puppy",
    language: "Language",
    nameRequired: "Please enter a name for your puppy.",
    greeting: "Good morning, your puppy",
    beginDay: "Start today’s visit",
    day: "Day",
    todayDone: "You’ve already spent time with {name} today! See you tomorrow!",
    close: "Got it",
    treatTitle: "A little treat",
    treatText: "Your puppy has a tasty snack.",
    playTitle: "Let’s play tug-of-war",
    playText: "Hold the rope and give it a gentle tug!",
    feed: "Feed {name}",
    play: "Play tug-of-war",
    fed: "Yum! {name} enjoyed the treat.",
    played: "What a fun game!",
    continue: "Continue",
    moodQuestion: "After today’s activities, how do you think {name} feels?",
    happier: "Happier",
    sadder: "Sadder",
    choose: "Choose the feeling that seems right to you.",
    feedback: "Here’s how {name} feels today",
    happy: "Happy and wagging!",
    sad: "A little blue today.",
    imagine: "Take a moment to picture the scene",
    imagineText: "Imagine {name} enjoying today’s activities…",
    seconds: "{n} seconds",
    complete: "That’s all for today!",
    completeText: "Thanks for spending time with {name}. Come back tomorrow for another little adventure.",
    done: "See you tomorrow",
    idleTitle: "A quiet moment",
    idleText: "{name} is resting nearby. You can visit again tomorrow.",
    prototype: "Interactive prototype · Your progress is saved on this device.",
    changeLanguage: "Language",
    touchHint: "Touch and hold",
    status: "Today’s visit is complete",
    nameEdit: "Use another puppy",
    restartNote: "This prototype stores one participant on this device. Use your private recovery code to restore this participant on another device."
  },
  zh: {
    title: "小狗的每一天",
    tagline: "每天，和它共度一小段时光。",
    intro: "认识你的小狗，每天花一点时间陪陪它。看看它今天吃了什么、玩了什么，然后猜猜它的心情。",
    nameLabel: "你想给小狗取什么名字？",
    namePlaceholder: "小狗的名字",
    begin: "认识我的小狗",
    language: "语言",
    nameRequired: "请先给小狗取个名字。",
    greeting: "早上好，你的小狗",
    beginDay: "开始今天的互动",
    day: "第",
    todayDone: "你今天已经和{name}互动过了！明天再见吧！",
    close: "知道了",
    treatTitle: "来吃点小零食",
    treatText: "小狗有一份美味的小零食。",
    playTitle: "来玩拔河吧",
    playText: "按住绳子，轻轻拉一拉！",
    feed: "喂{name}",
    play: "玩拔河",
    fed: "真香！{name}很喜欢这份零食。",
    played: "玩得真开心！",
    continue: "继续",
    moodQuestion: "今天吃过、玩过之后，你觉得{name}心情怎么样？",
    happier: "更开心",
    sadder: "更难过",
    choose: "选一个最符合你感觉的心情。",
    feedback: "看看{name}今天的心情",
    happy: "开心地摇着尾巴！",
    sad: "今天有一点点低落。",
    imagine: "花一点时间想象这个场景",
    imagineText: "想象{name}享受今天的活动……",
    seconds: "还需{n}秒",
    complete: "今天就到这里啦！",
    completeText: "谢谢你陪伴{name}。明天再来开启新的小冒险吧。",
    done: "明天见",
    idleTitle: "安静休息一会儿",
    idleText: "{name}正在旁边休息，明天可以再来看它。",
    prototype: "交互原型 · 进度保存在此设备上。",
    changeLanguage: "语言",
    touchHint: "按住互动",
    status: "今天的互动已完成",
    nameEdit: "换一只小狗",
    restartNote: "原型目前在此设备上保存一位参与者。请妥善保存恢复码，以便换设备后恢复参与者身份。"
  },
  es: {
    title: "Un día con tu cachorro",
    tagline: "Un ratito juntos cada día.",
    intro: "Conoce a tu cachorro y pasa unos minutos con él cada día. Verás qué comió y cómo jugaron, y después imaginarás cómo se siente.",
    nameLabel: "¿Qué nombre quieres ponerle a tu cachorro?",
    namePlaceholder: "Nombre de tu cachorro",
    begin: "Conocer a mi cachorro",
    language: "Idioma",
    nameRequired: "Escribe un nombre para tu cachorro.",
    greeting: "Buenos días, tu cachorro",
    beginDay: "Empezar la visita de hoy",
    day: "Día",
    todayDone: "¡Hoy ya pasaste tiempo con {name}! ¡Hasta mañana!",
    close: "Entendido",
    treatTitle: "Un pequeño premio",
    treatText: "Tu cachorro tiene un bocadito delicioso.",
    playTitle: "¡A jugar al tira y afloja!",
    playText: "Sujeta la cuerda y tira suavemente.",
    feed: "Darle de comer a {name}",
    play: "Jugar al tira y afloja",
    fed: "¡Qué rico! A {name} le encantó.",
    played: "¡Qué juego tan divertido!",
    continue: "Continuar",
    moodQuestion: "Después de las actividades de hoy, ¿cómo crees que se siente {name}?",
    happier: "Más feliz",
    sadder: "Más triste",
    choose: "Elige el sentimiento que te parezca adecuado.",
    feedback: "Así se siente {name} hoy",
    happy: "¡Feliz y moviendo la cola!",
    sad: "Hoy está un poquito triste.",
    imagine: "Imagina la escena un momento",
    imagineText: "Imagina a {name} disfrutando las actividades de hoy…",
    seconds: "{n} segundos",
    complete: "¡Eso es todo por hoy!",
    completeText: "Gracias por pasar tiempo con {name}. Vuelve mañana para otra pequeña aventura.",
    done: "Hasta mañana",
    idleTitle: "Un momento tranquilo",
    idleText: "{name} está descansando cerca. Puedes volver mañana.",
    prototype: "Prototipo interactivo · El progreso se guarda en este dispositivo.",
    changeLanguage: "Idioma",
    touchHint: "Mantén pulsado",
    status: "La visita de hoy ha terminado",
    nameEdit: "Elegir otro cachorro",
    restartNote: "Este prototipo guarda una persona por dispositivo. Guarda tu código privado para restaurar al participante en otro dispositivo."
  }
};
const authCopy = {
  en: {
    emulator: "Local test mode: submissions are stored only in the emulator on this computer.",
    recover: "I already have a recovery code",
    codeTitle: "Save your recovery code",
    codeText: "Keep this private code somewhere safe. It is the only way to restore this participant on another device.",
    codeAction: "Copy code",
    codeSaved: "I saved my code",
    codeMissing: "Your recovery code is not available in this browser. Create a new one.",
    makeCode: "Create a new code",
    recoverTitle: "Restore your participant",
    codeLabel: "Recovery code",
    restore: "Restore my puppy",
    localOnly: "Firebase is not configured. This run is saved only on this device and is not sent to the study database.",
    saveFailed: "We could not save today’s response. Please stay on this page and try again.",
    saved: "Response saved securely.",
    customCodeLabel: "Choose your own recovery code",
    customCodeHint: "Use 8 to 80 characters so it is easy for you to remember.",
    customCodeAction: "Save my recovery code",
    customCodeSaved: "Recovery code updated.",
    customCodeInvalid: "Enter a recovery code between 8 and 80 characters.",
    manageCode: "Recovery code",
    databaseNotice: "Study test: responses are saved to the study database."
  },
  zh: {
    emulator: "本地模拟模式：提交记录只保存在这台电脑的模拟器中。",
    recover: "我有参与者恢复码",
    codeTitle: "请保存恢复码",
    codeText: "请妥善保管此私人代码。换设备恢复同一参与者身份时需要使用它。",
    codeAction: "复制恢复码",
    codeSaved: "我已保存恢复码",
    codeMissing: "此浏览器中没有恢复码，请生成一个新码。",
    makeCode: "生成新恢复码",
    recoverTitle: "恢复已有参与者",
    codeLabel: "参与者恢复码",
    restore: "恢复我的小狗",
    localOnly: "Firebase 尚未配置。本次记录仅保存在此设备，不会发送到研究数据库。",
    saveFailed: "今天的回答暂未保存。请留在此页面并重试。",
    saved: "回答已安全保存。",
    customCodeLabel: "设置你自己的恢复码",
    customCodeHint: "请输入 8 到 80 个字符，选一个你自己记得住的。",
    customCodeAction: "保存我的恢复码",
    customCodeSaved: "恢复码已更新。",
    customCodeInvalid: "请输入 8 到 80 个字符的恢复码。",
    manageCode: "恢复码",
    databaseNotice: "研究测试：回答将保存到研究数据库。"
  },
  es: {
    emulator: "Modo de prueba local: las respuestas solo se guardan en el emulador de este equipo.",
    recover: "Ya tengo un código de recuperación",
    codeTitle: "Guarda tu código de recuperación",
    codeText: "Guarda este código privado en un lugar seguro. Lo necesitarás para restaurar este participante en otro dispositivo.",
    codeAction: "Copiar código",
    codeSaved: "He guardado mi código",
    codeMissing: "Este navegador no tiene el código. Crea uno nuevo.",
    makeCode: "Crear código nuevo",
    recoverTitle: "Restaurar participante",
    codeLabel: "Código de recuperación",
    restore: "Restaurar mi cachorro",
    localOnly: "Firebase no está configurado. Esta sesión solo se guarda en este dispositivo y no se envía a la base de datos.",
    saveFailed: "No pudimos guardar la respuesta de hoy. Quédate en esta página e inténtalo de nuevo.",
    saved: "Respuesta guardada.",
    customCodeLabel: "Elige tu propio código de recuperación",
    customCodeHint: "Usa entre 8 y 80 caracteres para que te resulte fácil recordarlo.",
    customCodeAction: "Guardar mi código",
    customCodeSaved: "Código de recuperación actualizado.",
    customCodeInvalid: "Introduce un código de recuperación de 8 a 80 caracteres.",
    manageCode: "Código de recuperación",
    databaseNotice: "Prueba del estudio: las respuestas se guardan en la base de datos del estudio."
  }
};
const neutralCopy = {
  en: {
    envTitle: "A day in the puppy’s environment",
    envText: "This puppy has two foods and two activities. Each day includes one food (T) and one activity (A). Other environmental factors may vary from day to day and can also have a small effect on the puppy’s mood.",
    envFoods: "Foods: carrots and sardines",
    envActivities: "Activities: tug-of-war and fetch",
    envContinue: "Continue to the daily visit",
    treatTitle: "Today’s food · T",
    treatText: "Move the food item into the bowl. It will stay on screen for about 8 seconds.",
    playTitle: "Today’s activity · A",
    playText: "Follow the arrow and interact with the object for about 8 seconds.",
    fed: "Food interaction complete",
    played: "Activity interaction complete",
    moodQuestion: "What E score do you predict for today?",
    choose: "Choose one whole-number E score from 0 to 12.",
    scoreLabel: "Predicted E score",
    feedback: "Today’s displayed E score",
    imagine: "Review today’s information",
    imagineText: "Take a moment to review the food, activity, and score shown for today.",
    completeText: "Today’s visit is complete. You can return for the next scheduled day.",
    foodArrow: "Drag food to bowl",
    activityArrow: "Drag or pull here",
    secondsRemaining: "{n} seconds remaining",
    fetchTarget: "Bring the disc here",
    tugInstruction: "Hold and pull the loose end of the rope",
    behaviorScore: "E score: {score}",
    surveyTitle: "A few questions about today",
    foodInfluenceQuestion: "Do you think food affects Puppy’s E emotion?",
    activityInfluenceQuestion: "Do you think activities affect Puppy’s E emotion?",
    yes: "Yes",
    noEffect: "No",
    surveyScoreQuestion: "What E emotion level do you think Puppy has? Choose a whole number from 0 to 12.",
    foodComparisonQuestion: "Which food has a greater effect on E?",
    activityComparisonQuestion: "Which activity has a greater effect on E?",
    surveyContinue: "Continue",
    prototype: "Interactive prototype."
  },
  zh: {
    envTitle: "认识小狗的生活环境",
    envText: "这只小狗有两种食物和两种活动。每天会出现一种食物（T）和一种活动（A）。除了食物和活动之外，环境中还有其他不固定因素，也可能会轻微影响小狗的心情。",
    envFoods: "食物：胡萝卜和沙丁鱼",
    envActivities: "活动：拔河和捡球",
    envContinue: "继续今天的访问",
    treatTitle: "今天的食物 · T",
    treatText: "把食物拖到狗盆里。互动会持续约 8 秒。",
    playTitle: "今天的活动 · A",
    playText: "按照箭头提示操作物品，互动约 8 秒。",
    fed: "食物互动完成",
    played: "活动互动完成",
    moodQuestion: "你预测今天的 E 分数是多少？",
    choose: "请选择 0 到 12 之间的整数 E 分数。",
    scoreLabel: "预测的 E 分数",
    feedback: "今天展示的 E 分数",
    imagine: "回顾今天的信息",
    imagineText: "请花一点时间回顾今天展示的食物、活动和分数。",
    completeText: "今天的访问已完成。请在下一个安排日期再回来。",
    foodArrow: "把食物拖到狗盆里",
    activityArrow: "拖动或拉动这里",
    secondsRemaining: "还剩 {n} 秒",
    fetchTarget: "把飞盘拖到这里",
    tugInstruction: "按住绳子另一端并拖动",
    behaviorScore: "E 分数：{score}",
    surveyTitle: "回答几个关于今天的问题",
    foodInfluenceQuestion: "你认为食物会影响 Puppy 的 E 情绪吗？",
    activityInfluenceQuestion: "你认为活动会影响 Puppy 的 E 情绪吗？",
    yes: "是",
    noEffect: "没有",
    surveyScoreQuestion: "你认为 Puppy 的 E 情绪水平是多少？请选择 0 到 12 的整数。",
    foodComparisonQuestion: "哪种食物对 E 的影响更大？",
    activityComparisonQuestion: "哪种活动对 E 的影响更大？",
    surveyContinue: "继续",
    prototype: "交互原型。"
  },
  es: {
    envTitle: "El entorno del cachorro",
    envText: "Este cachorro tiene dos alimentos y dos actividades. Cada día incluye un alimento (T) y una actividad (A). Además de la comida y las actividades, otros factores del entorno pueden variar y afectar ligeramente el estado de ánimo del cachorro.",
    envFoods: "Alimentos: zanahorias y sardinas",
    envActivities: "Actividades: tira y afloja y buscar",
    envContinue: "Continuar con la visita de hoy",
    treatTitle: "Alimento de hoy · T",
    treatText: "Arrastra el alimento hasta el cuenco. La interacción durará unos 8 segundos.",
    playTitle: "Actividad de hoy · A",
    playText: "Sigue la flecha e interactúa con el objeto durante unos 8 segundos.",
    fed: "Interacción con alimento completada",
    played: "Interacción con actividad completada",
    moodQuestion: "¿Qué puntuación E predices para hoy?",
    choose: "Elige una puntuación E entera de 0 a 12.",
    scoreLabel: "Puntuación E predicha",
    feedback: "Puntuación E mostrada hoy",
    imagine: "Revisa la información de hoy",
    imagineText: "Revisa el alimento, la actividad y la puntuación de hoy.",
    completeText: "La visita de hoy ha terminado. Vuelve el próximo día programado.",
    foodArrow: "Arrastra la comida al cuenco",
    activityArrow: "Arrastra o tira aquí",
    secondsRemaining: "Quedan {n} segundos",
    fetchTarget: "Trae el disco aquí",
    tugInstruction: "Mantén pulsado y tira del extremo libre de la cuerda",
    behaviorScore: "Puntuación E: {score}",
    surveyTitle: "Unas preguntas sobre hoy",
    foodInfluenceQuestion: "¿Crees que la comida afecta la emoción E del cachorro?",
    activityInfluenceQuestion: "¿Crees que las actividades afectan la emoción E del cachorro?",
    yes: "Sí",
    noEffect: "No",
    surveyScoreQuestion: "¿Qué nivel de emoción E crees que tiene el cachorro? Elige un número entero de 0 a 12.",
    foodComparisonQuestion: "¿Qué alimento tiene un mayor efecto en E?",
    activityComparisonQuestion: "¿Qué actividad tiene un mayor efecto en E?",
    surveyContinue: "Continuar",
    prototype: "Prototipo interactivo."
  }
};
function ac(key) { return authCopy[language][key]; }
// Waiting screen (Long participants before the researchers' study start date).
const waitCopy = {
  en: { title: "{name} is getting ready!", notSet: "The study hasn’t started yet. We’ll let you know when {name}’s first day begins.", dateSet: "{name}’s first study day is {date}. Come back that day!", check: "Check again", checking: "Checking…" },
  zh: { title: "{name} 正在做准备！", notSet: "研究还没有开始。{name} 的第一天开始时，我们会通知你。", dateSet: "{name} 的第一个研究日是 {date}。那天再回来吧！", check: "重新检查", checking: "正在检查…" },
  es: { title: "¡{name} se está preparando!", notSet: "El estudio aún no ha comenzado. Te avisaremos cuando empiece el primer día de {name}.", dateSet: "El primer día del estudio de {name} es el {date}. ¡Vuelve ese día!", check: "Comprobar de nuevo", checking: "Comprobando…" }
};
function wc(key, vars = {}) { return (waitCopy[language]?.[key] || waitCopy.en[key]).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ""); }
// From the server's progress: is this (Long) participant still before their first study day?
function studyWaitFrom(progress) {
  if (!progress || progress.mode !== "daily" || progress.status !== "ACTIVE" || progress.started) return null;
  return { startDate: progress.firstStudyDate || null };
}
let studyStartChecked = false;
// Reminders screen (turn notifications on, send a test). Neutral wording on purpose.
const reminderCopy = {
  en: { open: "Reminders", title: "Study reminders", intro: "Turn on notifications to get study reminders on this phone, even when the app is closed.", on: "Notifications are on for this phone.", off: "Notifications are off for this phone.", turnOn: "Turn on notifications", turnOff: "Turn off notifications", test: "Send a test notification", testSent: "Test sent. It should appear in a few seconds.", testNone: "No device is connected yet.", denied: "Notifications were not allowed. To change this, allow notifications for Puppy Day in your phone's settings.", blocked: "Notifications are blocked for Puppy Day. Allow them in your phone's settings, then come back.", unsupported: "This browser can't show notifications. On Android use Chrome; on iPhone use Safari and add the app to your Home Screen.", insecure: "Notifications need a secure (https) address.", installTitle: "One step first on iPhone", install: "Tap the Share button in Safari, choose “Add to Home Screen”, then open Puppy Day from the new icon on your Home Screen and come back here. (Requires iOS 16.4 or later.)", serverOff: "Notifications aren't set up on the server yet.", back: "Back", working: "Working…" },
  zh: { open: "提醒设置", title: "研究提醒", intro: "开启通知后，即使没有打开 app，这部手机也会收到研究提醒。", on: "这部手机已开启通知。", off: "这部手机尚未开启通知。", turnOn: "开启通知", turnOff: "关闭通知", test: "发送测试通知", testSent: "已发送，几秒内应该会出现。", testNone: "还没有连接任何设备。", denied: "没有允许通知。如需更改，请在手机设置中允许 Puppy Day 发送通知。", blocked: "Puppy Day 的通知已被阻止。请先在手机设置中允许，再回到这里。", unsupported: "此浏览器无法显示通知。Android 请用 Chrome；iPhone 请用 Safari 并把 app 添加到主屏幕。", insecure: "通知需要安全（https）网址。", installTitle: "iPhone 需要先做一步", install: "在 Safari 中点「分享」按钮，选择「添加到主屏幕」，然后从主屏幕上新出现的 Puppy Day 图标打开，再回到这里。（需要 iOS 16.4 或更高版本。）", serverOff: "服务器还没有设置通知。", back: "返回", working: "处理中…" },
  es: { open: "Recordatorios", title: "Recordatorios del estudio", intro: "Activa las notificaciones para recibir recordatorios del estudio en este teléfono, aunque la app esté cerrada.", on: "Las notificaciones están activadas en este teléfono.", off: "Las notificaciones están desactivadas en este teléfono.", turnOn: "Activar notificaciones", turnOff: "Desactivar notificaciones", test: "Enviar una notificación de prueba", testSent: "Prueba enviada. Debería aparecer en unos segundos.", testNone: "Todavía no hay ningún dispositivo conectado.", denied: "No se permitieron las notificaciones. Para cambiarlo, permítelas para Puppy Day en los ajustes del teléfono.", blocked: "Las notificaciones de Puppy Day están bloqueadas. Permítelas en los ajustes del teléfono y vuelve aquí.", unsupported: "Este navegador no puede mostrar notificaciones. En Android usa Chrome; en iPhone usa Safari y añade la app a la pantalla de inicio.", insecure: "Las notificaciones necesitan una dirección segura (https).", installTitle: "Un paso previo en iPhone", install: "Toca el botón Compartir en Safari, elige “Añadir a pantalla de inicio”, abre Puppy Day desde el nuevo icono y vuelve aquí. (Requiere iOS 16.4 o posterior.)", serverOff: "Las notificaciones aún no están configuradas en el servidor.", back: "Volver", working: "Procesando…" }
};
function rc(key) { return reminderCopy[language]?.[key] || reminderCopy.en[key]; }
function remindersButton() { return state?.postgresParticipant && state.participantToken ? `<button id="open-reminders" class="text-button">${rc("open")}</button>` : ""; }
function bindRemindersButton() { document.querySelector("#open-reminders")?.addEventListener("click", () => { state.screen = "reminders"; saveState(); render(); }); }
let pendingRecoveryCode = null;
let firebaseDataPromise = null;
function isPostgresTrial() {
  return ["http:", "https:"].includes(window.location.protocol)
    && new URLSearchParams(window.location.search).get("backend") === "postgres";
}
function requestedTimeframe() {
  return new URLSearchParams(window.location.search).get("timeframe")?.toLowerCase() === "short" ? "SHORT" : "LONG";
}
if (requestedTimeframe() === "SHORT") {
  const manifestLink = document.querySelector('link[rel="manifest"]');
  if (manifestLink) manifestLink.href = "manifest-short.webmanifest";
}
function hasFirebaseConfig() { if (isPostgresTrial()) return false; const c = window.PUPPY_FIREBASE_CONFIG; return Boolean(c?.emulatorMode || (c?.apiKey && c?.authDomain && c?.projectId && c?.appId && c?.dataCollectionEnabled === true)); }
function dataNotice() { const c = window.PUPPY_FIREBASE_CONFIG; if (isPostgresTrial()) return ac("databaseNotice"); if (c?.emulatorMode) return ac("emulator"); if (!hasFirebaseConfig()) return ac("localOnly"); return ""; }
async function postgresRequest(path, body) {
  const headers = { "Content-Type": "application/json" };
  if (state?.participantToken) headers.Authorization = `Bearer ${state.participantToken}`;
  if (path === "responses") {
    if (isSurveyDay(body.studyDay)) {
      if (!isCompleteSurvey(body.studyDay, state?.surveyAnswers)) throw new Error("Complete every required questionnaire question before submitting.");
      const answers = state.surveyAnswers;
      body.survey = surveyPayload();
    }
    saveState();
  }
  const response = await fetch(`/api/${path}`, { method: "POST", headers, body: JSON.stringify(body) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || ac("saveFailed"));
    error.status = response.status;
    throw error;
  }
  if (path === "responses" && result.autoAdvanced) {
    state.surveyAnswers = null;
    saveState();
  }
  return result;
}
function firebaseData() {
  firebaseDataPromise ||= import("./firebase-data.js").then((api) => ({
    ...api,
    submitDailyResponse: (payload) => api.submitDailyResponse({
      ...payload,
      ...(isSurveyDay(payload.studyDay) ? { survey: surveyPayload() } : {})
    })
  }));
  return firebaseDataPromise;
}
let state = loadState();
let timer = null;
let idleTimer = null;
let language = state?.language || "en";
let feedDone = false;
let playDone = false;

function loadState() { try { return JSON.parse(localStorage.getItem(STORE_KEY) || "null"); } catch { return null; } }
function todayKey() { return new Date().toLocaleDateString("en-CA"); }
function studyDayLengthMinutes() {
  const minutes = Number.parseInt(String(state?.studyDayMinutes ?? ""), 10);
  return Number.isInteger(minutes) && minutes > 0 ? minutes : DEFAULT_STUDY_DAY_MINUTES;
}
function isAcceleratedSchedule() { return state?.postgresParticipant && studyDayLengthMinutes() < DEFAULT_STUDY_DAY_MINUTES; }
function isSelfPacedSchedule() { return state?.postgresParticipant && state.timeframe === "SHORT"; }
function rawStudyDay() {
  if (state?.postgresParticipant && Number.isInteger(state.currentStudyDay)) return Math.max(1, state.currentStudyDay);
  if (isSelfPacedSchedule()) return Math.max(1, Number(state.currentStudyDay) || 1);
  if (isAcceleratedSchedule() && state?.enrolledAt) {
    const enrolledAt = new Date(state.enrolledAt);
    if (!Number.isNaN(enrolledAt.getTime())) return Math.max(1, Math.floor((Date.now() - enrolledAt.getTime()) / (studyDayLengthMinutes() * 60000)) + 1);
  }
  if (!state?.enrolledDate) return 1;
  return Math.max(1, Math.floor((new Date(todayKey()) - new Date(state.enrolledDate)) / 86400000) + 1);
}
function studyDay() { return Math.min(24, rawStudyDay()); }
function studyPeriodKey() {
  if (state?.postgresParticipant && state.currentStudyDate) {
    return isSelfPacedSchedule() ? `block-${rawStudyDay()}` : `date-${state.currentStudyDate}`;
  }
  if (isAcceleratedSchedule() && state?.enrolledAt) return `block-${rawStudyDay()}`;
  return `date-${todayKey()}`;
}
function studyWindowClosed() { return rawStudyDay() > 24; }
function nextVisitText(kind, vars = {}) {
  if (!isAcceleratedSchedule()) {
    if (kind === "complete") return t("completeText", vars);
    if (kind === "lockedTitle") return t("todayDone", vars);
    if (kind === "lockedBody") return t("idleText", vars);
    if (kind === "done") return t("done");
    return "";
  }
  if (isSelfPacedSchedule()) {
    if (kind === "complete") return language === "zh"
      ? `谢谢你陪伴${vars.name}。完成后可以立即开始下一个研究日。`
      : language === "es"
        ? `Gracias por pasar tiempo con ${vars.name}. Puedes empezar el siguiente día del estudio al terminar.`
        : `Thanks for spending time with ${vars.name}. You can start the next study day as soon as you finish.`;
    if (kind === "lockedTitle") return language === "zh" ? "今天的互动已完成！" : language === "es" ? "¡Terminaste la visita de hoy!" : "Today’s visit is complete!";
    if (kind === "lockedBody") return language === "zh" ? "完成后即可继续下一个研究日。" : language === "es" ? "Puedes continuar con el siguiente día del estudio al terminar." : "You can continue to the next study day when you finish.";
    if (kind === "done") return language === "zh" ? "继续下一个研究日" : language === "es" ? "Continuar al siguiente día" : "Continue to next day";
    return "";
  }
  const minutes = studyDayLengthMinutes();
  if (language === "zh") {
    if (kind === "complete") return `谢谢你陪伴${vars.name}。快速测试模式已开启：每 ${minutes} 分钟解锁一个新的研究日。`;
    if (kind === "lockedTitle") return `你已经完成了 ${vars.name} 当前这个测试时段的互动！`;
    if (kind === "lockedBody") return `${vars.name} 正在休息。快速测试模式下，每 ${minutes} 分钟会解锁下一天。`;
    if (kind === "done") return "等待下一时段";
    return "";
  }
  if (language === "es") {
    if (kind === "complete") return `Gracias por pasar tiempo con ${vars.name}. El modo de prueba rápida desbloquea un nuevo día del estudio cada ${minutes} minutos.`;
    if (kind === "lockedTitle") return `¡Ya completaste este bloque de estudio con ${vars.name}!`;
    if (kind === "lockedBody") return `${vars.name} está descansando. En el modo de prueba rápida, el siguiente día se desbloquea cada ${minutes} minutos.`;
    if (kind === "done") return "Esperar al siguiente bloque";
    return "";
  }
  if (kind === "complete") return `Thanks for spending time with ${vars.name}. Quick test mode unlocks a new study day every ${minutes} minutes.`;
  if (kind === "lockedTitle") return `You’ve already completed this study block with ${vars.name}!`;
  if (kind === "lockedBody") return `${vars.name} is resting. In quick test mode, the next study day unlocks every ${minutes} minutes.`;
  if (kind === "done") return "Wait for next block";
  return "";
}
function scheduleNotice() {
  if (!isAcceleratedSchedule()) return "";
  if (isSelfPacedSchedule()) return language === "zh"
    ? "短时程测试：完成当天互动后即可立即进入下一天。"
    : language === "es"
      ? "Prueba de duración corta: al terminar la visita puedes continuar de inmediato al siguiente día."
      : "Short timeframe: finish today’s visit to continue immediately to the next day.";
  const minutes = studyDayLengthMinutes();
  if (language === "zh") return `快速测试模式：每 ${minutes} 分钟算作一个研究日。`;
  if (language === "es") return `Modo de prueba rápida: cada ${minutes} minutos cuenta como un día del estudio.`;
  return `Quick test mode: each ${minutes}-minute block counts as one study day.`;
}
function studyWindowClosedMessage() {
  if (language === "zh") return "这个本地测试参与者已经超过第 24 个研究日。请点击“换一只小狗”开始新的短期测试。";
  if (language === "es") return "Este participante local ya superó el día 24 del estudio. Usa otro cachorro para iniciar una prueba nueva.";
  return "This local test participant is already past study day 24. Use another puppy to start a fresh short test.";
}
function saveState() { if (state) localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
function clearParticipantState() {
  state = null;
  pendingRecoveryCode = null;
  feedDone = false;
  playDone = false;
  localStorage.removeItem(STORE_KEY);
}
async function refreshPostgresSchedule() {
  if (!isPostgresTrial() || !state?.participantToken || !state?.participantId) return true;
  const response = await fetch(`/api/participants/${encodeURIComponent(state.participantId)}/schedule`, {
    headers: { Authorization: `Bearer ${state.participantToken}` }
  });
  const schedule = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(schedule.error || ac("saveFailed"));

  const reconciled = reconcileParticipantSchedule(state, {
    ...schedule,
    studyDayMinutes: schedule.studyDayMinutes || DEFAULT_STUDY_DAY_MINUTES
  });
  state = reconciled.state;
  state.studyWait = studyWaitFrom(schedule.progress);
  studyStartChecked = true;
  if (reconciled.stale) {
    feedDone = false;
    playDone = false;
  }
  saveState();
  return !reconciled.stale;
}
if (state && state.environmentIntroSeen === undefined) { state.environmentIntroSeen = true; saveState(); }
function t(key, vars = {}) { return (neutralCopy[language]?.[key] || translations[language][key] || translations.en[key] || key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ""); }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }
function surveyPayload() {
  const answers = state.surveyAnswers;
  return {
    foodAffectsE: answers.foodAffectsE,
    ...(answers.foodAffectsE ? { foodEScore: answers.foodEScore, foodComparisonLabel: answers.foodComparisonLabel } : {}),
    activityAffectsE: answers.activityAffectsE,
    ...(answers.activityAffectsE ? { activityEScore: answers.activityEScore, activityComparisonLabel: answers.activityComparisonLabel } : {})
  };
}
function surveyOptions(kind) {
  const assignedOptions = state.currentTrial?.[`${kind}Options`];
  if (Array.isArray(assignedOptions)) return assignedOptions;
  return [0, 1].map((value) => ({
    value,
    label: kind === "food" ? foodName({ t: value }) : activityName({ a: value })
  }));
}
function puppy(name, idle = false, score = 5) {
  const safeScore = Number.isFinite(Number(score)) ? Math.max(0, Math.min(12, Number(score))) : 5;
  const hearts = Math.max(0, Math.min(4, Math.round(safeScore / 3)));
  return `<div class="puppy-stage ${idle ? "idle-scene" : ""}" aria-label="${escapeHtml(name)} the puppy">
    <div class="sun-glow"></div><div class="ground-shadow"></div>
    <div class="dog ${idle ? "dog-idle" : "dog-arrive"} score-${safeScore >= 9 ? "jump" : safeScore >= 6 ? "high" : safeScore >= 3 ? "mid" : "low"}" style="--tail-wag-angle:${Math.max(0, (safeScore + 1) * 3)}deg" aria-hidden="true">
      <span class="tail"></span><span class="body"></span><span class="leg leg-a"></span><span class="leg leg-b"></span>
      <span class="ear ear-left"></span><span class="ear ear-right"></span><span class="head"></span><span class="muzzle"></span>
      <span class="eye eye-left"></span><span class="eye eye-right"></span><span class="nose"></span><span class="mouth"></span>
      <span class="cheek cheek-left"></span><span class="cheek cheek-right"></span>
    </div><span class="score-hearts" aria-hidden="true">${"♥".repeat(hearts)}</span><span class="sparkle sparkle-a">✦</span><span class="sparkle sparkle-b">✦</span>
  </div>`;
}
function languagePicker() { return `<label class="language-picker"><span>${t("language")}</span><select id="language-select" aria-label="${t("language")}"><option value="en" ${language === "en" ? "selected" : ""}>English</option><option value="zh" ${language === "zh" ? "selected" : ""}>中文</option><option value="es" ${language === "es" ? "selected" : ""}>Español</option></select></label>`; }
function bindLanguage() { document.querySelector("#language-select")?.addEventListener("change", e => { language = e.target.value; if (state) { state.language = language; saveState(); } render(); }); }
function render() {
  window.PuppyPhaserBridge?.unmount?.();
  if (state?.completedToday && state.completedDate !== studyPeriodKey()) { state.completedToday = false; state.screen = "home"; feedDone = false; playDone = false; state.actualMood = null; state.prediction = null; state.predictedEScore = null; state.surveyAnswers = null; state.currentTrial = null; state.interactions = { fed: false, played: false }; state.requestId = null; saveState(); }
  if (state && !state.environmentIntroSeen && state.screen === "home") state.screen = "environment-intro";
  document.documentElement.lang = language === "zh" ? "zh-CN" : language === "es" ? "es" : "en";
  if (!state) return renderOnboarding();
  if (state.completedToday) return renderLocked();
  if (state.screen === "recovery-setup") return renderRecoverySetup();
  if (state.screen === "recovery-login") return renderRecoveryLogin();
  if (state.screen === "reminders") return renderReminders();
  // New or returning participant: ask the server once whether the study has started for them.
  if (state.screen !== "environment-intro" && state.postgresParticipant && state.participantToken && !studyStartChecked) {
    studyStartChecked = true;
    refreshPostgresSchedule().then(render).catch((error) => console.error("Could not check the study start", error));
  }
  if (state.studyWait && state.screen !== "environment-intro") return renderWaiting();
  if (state.screen === "environment-intro") return renderEnvironmentIntro();
  if (state.screen === "activities") {
    if (state.currentTrial?.day !== studyDay()) return loadTrialForDay().then(render).catch((error) => { state.screen = "home"; saveState(); render(); showToast(error.message); });
    return renderActivities();
  }
  if (state.screen === "question") return renderQuestion();
  if (state.screen === "survey") return renderSurvey();
  if (state.screen === "feedback") return renderFeedback();
  if (state.screen === "imagine") return renderImagine();
  if (state.screen === "complete") {
    if (isSurveyDay(studyDay()) && !isCompleteSurvey(studyDay(), state.surveyAnswers)) {
      state.screen = "survey";
      saveState();
      return renderSurvey();
    }
    return renderComplete();
  }
  renderHome();
}
function renderOnboarding() {
  app.innerHTML = `<div class="topbar">${languagePicker()}</div><section class="welcome-screen">
    <div class="hero-copy"><p class="eyebrow">${t("title")}</p><h1>${t("tagline")}</h1><p>${t("intro")}</p></div>
    ${puppy("your puppy")}
    <form id="name-form" class="name-card"><label for="puppy-name">${t("nameLabel")}</label><input id="puppy-name" name="name" maxlength="24" autocomplete="nickname" placeholder="${t("namePlaceholder")}" required /><button class="button button-primary" type="submit">${t("begin")}</button><p class="small-note">${t("restartNote")}</p><button id="recovery-link" class="text-button" type="button">${ac("recover")}</button></form>
    <p class="prototype-note">${t("prototype")} ${dataNotice()}</p></section>`;
  bindLanguage();
  document.querySelector("#name-form").addEventListener("submit", async e => {
    e.preventDefault(); const name = document.querySelector("#puppy-name").value.trim(); if (!name) return;
    const button = e.currentTarget.querySelector("button[type=submit]"); button.disabled = true;
    try {
      if (isPostgresTrial()) {
        const profile = await postgresRequest("participants", { puppyName: name, timeframe: requestedTimeframe() });
        const profileStudyDayMinutes = profile.studyDayMinutes || DEFAULT_STUDY_DAY_MINUTES;
        state = { participantId: profile.participantId, participantToken: profile.token, postgresParticipant: true, timeframe: profile.timeframe || "LONG", currentStudyDay: profile.currentStudyDay || 1, currentStudyDate: profile.currentStudyDate || profile.enrolledDate || todayKey(), assignedVersion: profile.assignedVersion, puppyName: profile.puppyName, language, screen: profile.recoveryCode ? "recovery-setup" : "environment-intro", environmentIntroSeen: false, completedToday: profile.completedToday, completedDate: profile.completedToday ? (profile.timeframe === "SHORT" ? `block-${profile.completedStudyDay}` : `date-${profile.currentStudyDate}`) : null, completedStudyDay: profile.completedStudyDay, enrolledDate: profile.enrolledDate || todayKey(), enrolledAt: profile.enrolledAt || null, studyDayMinutes: profileStudyDayMinutes, interactions: { fed: false, played: false }, localOnly: true };
        pendingRecoveryCode = profile.recoveryCode;
      } else if (hasFirebaseConfig()) {
        const profile = await (await firebaseData()).enrollParticipant(name);
        state = { participantId: profile.uid, firebaseUid: profile.uid, puppyName: profile.puppyName, language, screen: "recovery-setup", environmentIntroSeen: false, completedToday: false, enrolledDate: profile.enrolledOn, interactions: { fed: false, played: false } };
        pendingRecoveryCode = profile.recoveryCode;
      } else {
        state = { participantId: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, puppyName: name, language, screen: "environment-intro", environmentIntroSeen: false, completedToday: false, enrolledDate: todayKey(), lastVisit: todayKey(), interactions: { fed: false, played: false }, localOnly: true };
      }
      saveState(); render();
    } catch (error) { console.error("Participant enrollment failed", error); showToast(error.message || ac("saveFailed")); button.disabled = false; }
  });
  document.querySelector("#recovery-link").addEventListener("click", renderRecoveryLogin);
}
function renderEnvironmentIntro() {
  app.innerHTML = `<header class="topbar"><span class="brand">🐾 ${t("title")}</span>${languagePicker()}</header><section class="environment-intro">
    <p class="eyebrow">${t("title")}</p><h1>${t("envTitle")}</h1><p class="body-copy">${t("envText")}</p>
    <div class="environment-scene intro-scene">
      <span class="scene-prop prop-food-bag" aria-label="food bag">🛍️</span><span class="scene-prop prop-bowl" aria-label="dog bowl">🥣</span>
      <span class="scene-prop prop-rope" aria-label="tug toy">🪢</span><span class="scene-prop prop-disc" aria-label="frisbee">🥏</span>
      ${puppy(state.puppyName, true, -1)}
    </div>
    <div class="environment-labels"><p>${t("envFoods")}</p><p>${t("envActivities")}</p></div>
    <button id="environment-continue" class="button button-primary button-wide">${t("envContinue")}</button>
  </section>`;
  bindLanguage();
  document.querySelector("#environment-continue").addEventListener("click", () => { state.environmentIntroSeen = true; state.screen = "home"; saveState(); render(); });
}
function renderHome() {
  const closed = studyWindowClosed();
  const actionMarkup = closed ? `<div class="locked-message"><h1>${studyWindowClosedMessage()}</h1></div><button id="new-participant" class="button button-primary button-wide">${t("nameEdit")}</button>` : `<button id="start-visit" class="button button-primary button-wide">${t("beginDay")}</button>`;
  app.innerHTML = `<header class="topbar"><span class="brand">🐾 ${t("title")}</span>${languagePicker()}</header><section class="home-screen">
    <div class="hero-copy"><p class="eyebrow">${t("day")} ${studyDay()}</p><h1>${t("greeting")}, <span>${escapeHtml(state.puppyName)}</span>!</h1><p>${t("tagline")}</p></div>
    ${puppy(state.puppyName)}${actionMarkup}${remindersButton()}${isPostgresTrial() ? `<button id="manage-recovery-code" class="text-button">${ac("manageCode")}</button>` : ``}<p class="prototype-note">${t("prototype")} ${dataNotice()} ${scheduleNotice()}</p></section>`;
  bindLanguage();
  document.querySelector("#start-visit")?.addEventListener("click", () => { state.screen = "activities"; saveState(); render(); });
  document.querySelector("#new-participant")?.addEventListener("click", () => { clearParticipantState(); render(); });
  bindRemindersButton();
  document.querySelector("#manage-recovery-code")?.addEventListener("click", () => { state.screen = "recovery-setup"; state.customRecoveryCodeDraft ||= pendingRecoveryCode || ""; saveState(); render(); });
}
async function loadTrialForDay() {
  if (isPostgresTrial() && state?.postgresParticipant) await refreshPostgresSchedule();
  if (studyWindowClosed()) throw new Error(studyWindowClosedMessage());
  const day = studyDay();
  if (isPostgresTrial() && state.postgresParticipant) {
    const response = await fetch(`/api/participants/${encodeURIComponent(state.participantId)}/trials/${day}`, { headers: { Authorization: `Bearer ${state.participantToken}` } });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || ac("saveFailed"));
    state.currentTrial = result;
    state.currentStudyDay = result.day;
    state.currentStudyDate = result.studyDate;
  } else {
    state.currentTrial = { day, t: day % 2, a: day <= 12 ? 1 : 0, e: (day - 1) % 13 };
  }
  state.actualEScore = state.currentTrial.e;
  saveState();
}
function foodName(trial = state.currentTrial) {
  return trial?.tLabel || (trial?.t === 1 ? (language === "zh" ? "胡萝卜" : language === "es" ? "zanahorias" : "carrots") : (language === "zh" ? "沙丁鱼" : language === "es" ? "sardinas" : "sardines"));
}
function activityName(trial = state.currentTrial) {
  return trial?.aLabel || (trial?.a === 1 ? (language === "zh" ? "拔河" : language === "es" ? "tira y afloja" : "tug-of-war") : (language === "zh" ? "捡飞盘" : language === "es" ? "buscar" : "fetch"));
}
function renderActivities() {
  feedDone = Boolean(state.interactions?.fed);
  playDone = Boolean(state.interactions?.played);
  const trial = state.currentTrial;
  const food = foodName(trial);
  const activity = activityName(trial);
  const foodIcon = trial.t === 1 ? "🥕" : "🐟";
  const activityIsTug = trial.a === 1;
  const activityIcon = activityIsTug ? "🪢" : "🥏";
  app.innerHTML = `<header class="topbar"><span class="brand">🐾 ${t("title")}</span><span class="step-pill">${t("day")} ${studyDay()} · 1 / 3</span></header><section class="activity-screen"><div class="activity-heading activity-heading-playroom"><p class="eyebrow">${t("day")} ${studyDay()} · T + A</p><p class="playroom-badge">Golden Retriever Playroom · Portrait Build</p><h1>${escapeHtml(state.puppyName)}’s day</h1><p>Pet your golden retriever, feed bite by bite, then finish the play activity.</p></div><div id="phaser-scene-mount" class="phaser-scene-mount" data-phaser-pending="true" data-phaser-scene="daily-yard" aria-label="Puppy interaction scene"><div class="environment-scene daily-scene"><span class="scene-prop prop-food-bag" aria-hidden="true">🛍️</span><span class="scene-prop prop-bowl" aria-hidden="true">🥣</span><span class="scene-prop prop-rope" aria-hidden="true">🪢</span><span class="scene-prop prop-disc" aria-hidden="true">🥏</span><span class="scene-prop prop-bed" aria-hidden="true">🛏️</span>${puppy(state.puppyName, false, isSurveyDay(studyDay()) ? 5 : trial.e)}</div></div><div class="interaction-fallback"><article class="activity-card interaction-card"><div><p class="eyebrow">T · ${escapeHtml(food)}</p><h2>${t("treatTitle")}</h2><p>${t("treatText")}</p></div><div class="food-playground"><span class="interaction-arrow" aria-hidden="true">👇</span><button id="food-token" class="drag-token food-token" type="button" aria-label="${t("foodArrow")}" ${feedDone ? "disabled" : ""}>${foodIcon}</button><div id="food-bowl-target" class="food-bowl-target" role="img" aria-label="Dog food bowl">🥣</div></div><div class="interaction-meter"><span id="food-fill"></span></div><small id="food-status" class="interaction-status" aria-live="polite">${feedDone ? t("fed") : t("foodArrow")}</small></article><article class="activity-card interaction-card"><div><p class="eyebrow">A · ${escapeHtml(activity)}</p><h2>${t("playTitle")}</h2><p>${t("playText")}</p></div><div class="activity-playground ${activityIsTug ? "is-tug" : "is-fetch"}"><span class="activity-dog-target" id="activity-dog-target" aria-hidden="true">🐶</span><span class="rope-line" aria-hidden="true">〰〰〰〰〰</span><button id="activity-token" class="drag-token activity-token" type="button" aria-label="${t("activityArrow")}" ${playDone ? "disabled" : ""}>${playDone ? "✓" : activityIcon}</button><span class="interaction-arrow activity-arrow" aria-hidden="true">👆</span></div><div class="interaction-meter"><span id="activity-fill"></span></div><small id="activity-status" class="interaction-status" aria-live="polite">${playDone ? t("played") : activityIsTug ? t("tugInstruction") : t("fetchTarget")}</small></article></div><button id="activities-next" class="button button-primary button-wide phaser-continue" ${feedDone && playDone ? "" : "disabled"}>${t("continue")}</button></section>`;
  const foodToken = document.querySelector("#food-token");
  const foodTarget = document.querySelector("#food-bowl-target");
  foodToken.addEventListener("pointerdown", startFoodDrag);
  foodToken.addEventListener("pointermove", moveFoodDrag);
  foodToken.addEventListener("pointerup", finishFoodDrag);
  foodToken.addEventListener("pointercancel", resetFoodDrag);
  foodToken.addEventListener("lostpointercapture", resetFoodDrag);
  foodToken.addEventListener("click", () => triggerFoodInteraction());
  foodTarget?.addEventListener("click", () => triggerFoodInteraction());
  const activityToken = document.querySelector("#activity-token");
  const activityTarget = document.querySelector("#activity-dog-target");
  activityToken.addEventListener("pointerdown", startActivityDrag);
  activityToken.addEventListener("pointermove", moveActivityDrag);
  activityToken.addEventListener("pointerup", finishActivityDrag);
  activityToken.addEventListener("pointercancel", cancelActivityDrag);
  activityToken.addEventListener("lostpointercapture", cancelActivityDrag);
  if (activityIsTug) activityToken.addEventListener("pointerleave", cancelActivityDrag);
  else {
    activityToken.addEventListener("click", () => triggerActivityInteraction());
    activityTarget?.addEventListener("click", () => triggerActivityInteraction());
  }
  document.querySelector("#activities-next").addEventListener("click", () => {
    if (feedDone && playDone) {
      state.screen = "question";
      saveState();
      render();
    }
  });
  requestPhaserMount({ mount: document.querySelector("#phaser-scene-mount"), trial, puppyName: state.puppyName, studyDay: studyDay(), foodLabel: food, activityLabel: activity, onFoodComplete: () => completeInteraction("fed", 8000), onActivityComplete: () => completeInteraction("played", 8000) });
}
const INTERACTION_MS = 8000;
let interactionStartedAt = 0;
let interactionKind = null;
let dragStart = null;
let dragDistance = 0;
let phaserMountTimer = null;
function requestPhaserMount(detail, attempt = 0) {
  if (!detail) return;
  window.__puppyPendingPhaserDetail = detail;
  detail.mount?.closest(".activity-screen")?.classList.toggle("has-phaser-scene", Boolean(window.Phaser));
  if (window.PuppyPhaserBridge?.start?.(detail)) return;
  window.dispatchEvent(new CustomEvent("puppy:phaser-mount", { detail }));
  if (attempt >= 20) return;
  clearTimeout(phaserMountTimer);
  phaserMountTimer = setTimeout(() => {
    const mount = document.querySelector("#phaser-scene-mount");
    if (!mount?.isConnected) return;
    requestPhaserMount({ ...detail, mount }, attempt + 1);
  }, 200);
}
function updateInteractionProgress(fillId, statusId, startedAt, frameId) { const elapsed = Math.min(INTERACTION_MS, performance.now() - startedAt); const fill = document.getElementById(fillId); if (fill) fill.style.width = `${elapsed / INTERACTION_MS * 100}%`; const statusNode = document.getElementById(statusId); if (statusNode) statusNode.textContent = t("secondsRemaining", { n: Math.ceil((INTERACTION_MS - elapsed) / 1000) }); if (elapsed >= INTERACTION_MS) { completeInteraction(frameId, INTERACTION_MS); return; } timer = setTimeout(() => updateInteractionProgress(fillId, statusId, startedAt, frameId), 100); }
function startTimedInteraction(kind, fillId, statusId) { clearTimeout(timer); interactionKind = kind; interactionStartedAt = performance.now(); updateInteractionProgress(fillId, statusId, interactionStartedAt, kind); }
function triggerFoodInteraction() { if (feedDone || interactionKind) return; const token = document.querySelector("#food-token"); if (!token || token.disabled) return; dragStart = null; token.classList.remove("is-dragging"); token.classList.add("food-in-bowl"); token.style.transform = ""; startTimedInteraction("fed", "food-fill", "food-status"); }
function triggerActivityInteraction() { if (playDone || interactionKind || state.currentTrial?.a === 1) return; const token = document.querySelector("#activity-token"); if (!token || token.disabled) return; dragStart = null; token.classList.remove("is-dragging"); token.classList.add("fetching-disc"); token.style.transform = ""; startTimedInteraction("played", "activity-fill", "activity-status"); }
function startFoodDrag(event) { if (feedDone || interactionKind) return; event.preventDefault(); dragStart = { x: event.clientX, y: event.clientY, left: event.currentTarget.offsetLeft, top: event.currentTarget.offsetTop }; event.currentTarget.setPointerCapture?.(event.pointerId); event.currentTarget.classList.add("is-dragging"); }
function moveFoodDrag(event) { if (!dragStart) return; event.currentTarget.style.transform = `translate(${event.clientX - dragStart.x}px, ${event.clientY - dragStart.y}px)`; }
function finishFoodDrag(event) { if (!dragStart) return; const target = document.elementFromPoint(event.clientX, event.clientY)?.closest("#food-bowl-target"); dragStart = null; event.currentTarget.classList.remove("is-dragging"); if (!target) { event.currentTarget.style.transform = ""; return; } triggerFoodInteraction(); }
function resetFoodDrag(event) { dragStart = null; event.currentTarget.style.transform = ""; event.currentTarget.classList.remove("is-dragging"); }
function startActivityDrag(event) { if (playDone || interactionKind) return; event.preventDefault(); dragStart = { x: event.clientX, y: event.clientY, lastX: event.clientX }; dragDistance = 0; interactionStartedAt = performance.now(); interactionKind = state.currentTrial.a === 1 ? "tug" : "fetch-drag"; event.currentTarget.setPointerCapture?.(event.pointerId); event.currentTarget.classList.add("is-dragging"); if (interactionKind === "tug") updateInteractionProgress("activity-fill", "activity-status", interactionStartedAt, "played"); }
function moveActivityDrag(event) { if (!dragStart) return; dragDistance += Math.abs(event.clientX - dragStart.lastX); dragStart.lastX = event.clientX; const delta = event.clientX - dragStart.x; event.currentTarget.style.transform = `translate(${Math.max(-90, Math.min(90, delta))}px, ${event.clientY - dragStart.y}px)`; if (interactionKind === "tug") document.querySelector(".activity-playground")?.classList.toggle("rope-pulling", Math.abs(delta) > 12); }
function finishActivityDrag(event) { if (!dragStart) return; if (playDone) { dragStart = null; event.currentTarget.style.transform = ""; event.currentTarget.classList.remove("is-dragging"); return; } const wasTug = interactionKind === "tug"; const target = document.elementFromPoint(event.clientX, event.clientY)?.closest("#activity-dog-target"); dragStart = null; event.currentTarget.classList.remove("is-dragging"); if (wasTug) { if (playDone) return; clearTimeout(timer); interactionKind = null; event.currentTarget.style.transform = ""; document.querySelector(".activity-playground")?.classList.remove("rope-pulling"); document.querySelector("#activity-fill")?.style.setProperty("width", "0%"); document.querySelector("#activity-status").textContent = t("tugInstruction"); return; } if (target) { triggerActivityInteraction(); } else { interactionKind = null; event.currentTarget.style.transform = ""; } }
function cancelActivityDrag(event) { if (interactionKind === "tug") clearTimeout(timer); interactionKind = null; dragStart = null; event.currentTarget.style.transform = ""; event.currentTarget.classList.remove("is-dragging"); document.querySelector("#activity-fill")?.style.setProperty("width", "0%"); const statusNode = document.querySelector("#activity-status"); if (statusNode) statusNode.textContent = state.currentTrial.a === 1 ? t("tugInstruction") : t("fetchTarget"); }
// Task check-in: tell the server the moment feeding / playing is finished, so the
// reminders know what is done and a half-finished day is on record. The server
// ignores repeats, so the same check-in is sent again right before the answers.
const TASK_KEYS = { fed: "feed", played: "play" };
async function reportTask(kind, durationMs) {
  if (!isPostgresTrial() || !state?.postgresParticipant || !state?.participantToken || !TASK_KEYS[kind]) return null;
  const response = await fetch(`/api/participants/${encodeURIComponent(state.participantId)}/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${state.participantToken}` },
    body: JSON.stringify({ taskKey: TASK_KEYS[kind], trialNumber: studyDay(), durationMs: Math.round(durationMs || 0) })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) { const error = new Error(result.error || ac("saveFailed")); error.status = response.status; throw error; }
  return result;
}
async function reportFinishedTasks() {
  if (state.interactions?.fed) await reportTask("fed", state.interactions.foodDurationMs);
  if (state.interactions?.played) await reportTask("played", state.interactions.activityDurationMs);
}
function completeInteraction(kind, durationMs) { clearTimeout(timer); interactionKind = null; if (kind === "fed") { feedDone = true; state.interactions = { ...(state.interactions || {}), fed: true, foodDurationMs: durationMs }; const token = document.querySelector("#food-token"); if (token) token.disabled = true; const statusNode = document.querySelector("#food-status"); if (statusNode) statusNode.textContent = t("fed"); } if (kind === "played") { playDone = true; state.interactions = { ...(state.interactions || {}), played: true, activityDurationMs: durationMs }; const token = document.querySelector("#activity-token"); if (token) { token.disabled = true; token.textContent = "✓"; token.style.transform = ""; } const statusNode = document.querySelector("#activity-status"); if (statusNode) statusNode.textContent = t("played"); document.querySelector(".activity-playground")?.classList.add("interaction-finished"); } saveState(); updateNext(); reportTask(kind, durationMs).catch(error => console.warn("Task check-in will be retried before submitting", error)); }
window.PuppyPhaserBridge = { ...(window.PuppyPhaserBridge || {}), mount(id, setup) { const mount = document.getElementById(id); if (!mount) return null; mount.dataset.phaserPending = String(!window.Phaser); mount.classList.toggle("is-phaser-ready", Boolean(window.Phaser)); if (window.Phaser && typeof setup === "function") return setup(mount); return null; }, complete: completeInteraction, unmount: window.PuppyPhaserBridge?.unmount || (() => {}) };
function updateNext() { const b = document.querySelector("#activities-next"); if (b) b.disabled = !(feedDone && playDone); }
function renderQuestion() { app.innerHTML = `<header class="topbar"><span class="brand">🐾 ${t("title")}</span><span class="step-pill">${t("day")} ${studyDay()} · 2 / ${isSurveyDay(studyDay()) ? 4 : 3}</span></header><section class="question-screen"><div class="mini-dog">${puppy(state.puppyName, true, 5)}</div><p class="eyebrow">${t("day")} ${studyDay()}</p><h1>${t("moodQuestion")}</h1><p class="question-subtitle">${t("choose")}</p><label class="score-input-card" for="e-prediction"><span>${t("scoreLabel")}</span><select id="e-prediction"><option value="">—</option>${Array.from({ length: 13 }, (_, score) => `<option value="${score}" ${state.predictedEScore === score ? "selected" : ""}>${score}</option>`).join("")}</select></label><button id="mood-next" class="button button-primary button-wide" ${Number.isInteger(state.predictedEScore) && state.predictedEScore >= 0 && state.predictedEScore <= 12 ? "" : "disabled"}>${t("continue")}</button></section>`; document.querySelector("#e-prediction").addEventListener("change", (event) => { state.predictedEScore = event.target.value === "" ? null : Number(event.target.value); saveState(); document.querySelector("#mood-next").disabled = !Number.isInteger(state.predictedEScore) || state.predictedEScore < 0 || state.predictedEScore > 12; }); document.querySelector("#mood-next").addEventListener("click", () => { state.screen = nextScreenAfterPrediction(studyDay()); saveState(); render(); }); }
function renderSurvey() {
 const day = studyDay();
 if (!isSurveyDay(day)) { state.screen = "feedback"; return render(); }
 const answers = state.surveyAnswers ||= {
   foodAffectsE: null, foodEScore: null, foodComparisonLabel: null,
   activityAffectsE: null, activityEScore: null, activityComparisonLabel: null
 };
 const renderChoices = (kind, question, options) => {
   const affectKey = `${kind}AffectsE`;
   const scoreKey = `${kind}EScore`;
   const comparisonKey = `${kind}ComparisonLabel`;
   const followup = surveyFollowupVisible(answers[affectKey]);
   const comparisonQuestion = kind === "food" ? t("foodComparisonQuestion") : t("activityComparisonQuestion");
   const scoreId = `${kind}-e-score`;
   const comparisonId = `${kind}-comparison`;
   return `<fieldset class="survey-question"><legend>${t(question)}</legend><div class="survey-answer-options"><label><input type="radio" name="${affectKey}" value="yes" ${answers[affectKey] === true ? "checked" : ""}> ${t("yes")}</label><label><input type="radio" name="${affectKey}" value="no" ${answers[affectKey] === false ? "checked" : ""}> ${t("noEffect")}</label></div>${followup ? `<label class="survey-field" for="${scoreId}"><span>${t("surveyScoreQuestion")}</span><select id="${scoreId}"><option value="">—</option>${Array.from({ length: 13 }, (_, score) => `<option value="${score}" ${answers[scoreKey] === score ? "selected" : ""}>${score}</option>`).join("")}</select></label><label class="survey-field" for="${comparisonId}"><span>${comparisonQuestion}</span><select id="${comparisonId}"><option value="">—</option>${options.map(({ label }) => `<option value="${escapeHtml(label)}" ${answers[comparisonKey] === label ? "selected" : ""}>${escapeHtml(label)}</option>`).join("")}</select></label>` : ""}</fieldset>`;
 };
 app.innerHTML = `<header class="topbar"><span class="brand">🐾 ${t("title")}</span><span class="step-pill">${t("day")} ${day} · 3 / 4</span></header><section class="survey-screen"><p class="eyebrow">${t("day")} ${day}</p><h1>${t("surveyTitle")}</h1><div class="survey-form">${renderChoices("food", "foodInfluenceQuestion", surveyOptions("food"))}${renderChoices("activity", "activityInfluenceQuestion", surveyOptions("activity"))}</div><button id="survey-next" class="button button-primary button-wide" ${isCompleteSurvey(day, answers) ? "" : "disabled"}>${t("surveyContinue")}</button></section>`;
 document.querySelectorAll('input[name="foodAffectsE"], input[name="activityAffectsE"]').forEach((input) => input.addEventListener("change", (event) => {
   const kind = event.target.name.startsWith("food") ? "food" : "activity";
   const affects = event.target.value === "yes";
   answers[`${kind}AffectsE`] = affects;
   if (!affects) {
     answers[`${kind}EScore`] = null;
     answers[`${kind}ComparisonLabel`] = null;
   }
   saveState();
   renderSurvey();
   if (affects) document.querySelector(`#${kind}-e-score`)?.focus();
   else document.querySelector(`input[name="${kind}AffectsE"][value="no"]`)?.focus();
 }));
 for (const kind of ["food", "activity"]) {
   const scoreInput = document.querySelector(`#${kind}-e-score`);
   const comparisonInput = document.querySelector(`#${kind}-comparison`);
   scoreInput?.addEventListener("change", (event) => { answers[`${kind}EScore`] = event.target.value === "" ? null : Number(event.target.value); saveState(); renderSurvey(); document.querySelector(`#${kind}-e-score`)?.focus(); });
   comparisonInput?.addEventListener("change", (event) => { answers[`${kind}ComparisonLabel`] = event.target.value || null; saveState(); renderSurvey(); document.querySelector(`#${kind}-comparison`)?.focus(); });
 }
 document.querySelector("#survey-next").addEventListener("click", () => {
   if (!isCompleteSurvey(day, answers)) return;
   state.screen = "feedback";
   saveState();
   render();
 });
}
function renderFeedback() { const actualScore = state.currentTrial?.e ?? state.actualEScore ?? 5; app.innerHTML = `<header class="topbar"><span class="brand">🐾 ${t("title")}</span><span class="step-pill">${t("day")} ${studyDay()} · ${isSurveyDay(studyDay()) ? "4 / 4" : "3 / 3"}</span></header><section class="feedback-screen"><p class="eyebrow">${t("feedback")}</p>${puppy(state.puppyName, false, actualScore)}<div class="mood-reveal score-reveal"><span>${t("behaviorScore", { score: actualScore })}</span></div><button id="feedback-next" class="button button-primary button-wide">${t("continue")}</button></section>`; state.actualEScore = actualScore; saveState(); document.querySelector("#feedback-next").addEventListener("click", () => { state.screen = "imagine"; saveState(); render(); }); }
function renderImagine() { app.innerHTML = `<section class="imagine-screen"><div class="imagine-puppy">${puppy(state.puppyName)}</div><p class="eyebrow">${t("imagine")}</p><h1>${t("imagineText", { name: escapeHtml(state.puppyName) })}</h1><div class="countdown" id="countdown">4</div><p>${t("seconds", { n: 4 })}</p></section>`; let n = 4; const iv = setInterval(() => { n--; const el = document.querySelector("#countdown"); if (el) el.textContent = n; if (n <= 0) { clearInterval(iv); state.screen = "complete"; saveState(); render(); } }, 1000); }
function renderComplete() {
  app.innerHTML = `<section class="complete-screen"><div class="confetti">✦　✧　✦</div>${puppy(state.puppyName, true)}<p class="eyebrow">${t("day")} ${studyDay()}</p><h1>${t("complete")}</h1><p>${nextVisitText("complete", { name: escapeHtml(state.puppyName) })}</p><button id="finish-visit" class="button button-primary button-wide">${nextVisitText("done")}</button></section>`;
  document.querySelector("#finish-visit").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      if (isPostgresTrial()) {
        if (!state.postgresParticipant) throw new Error("Start a new local trial with ?backend=postgres before submitting.");
        const scheduleIsCurrent = await refreshPostgresSchedule();
        if (!scheduleIsCurrent || state.completedToday || state.currentTrial?.day !== studyDay()) {
          render();
          showToast(language === "zh"
            ? "研究日已更新，请按当前研究日继续。"
            : language === "es"
              ? "El día del estudio cambió. Continúa con el día actual."
              : "The study day changed. Please continue with the current day.");
          return;
        }
        state.requestId ||= crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
        const responseBody = () => ({
          participantId: state.participantId,
          ...scheduledResponseFields(state),
          predictedEScore: state.predictedEScore,
          interactions: {
            fed: Boolean(state.interactions?.fed),
            played: Boolean(state.interactions?.played),
            foodDurationMs: state.interactions?.foodDurationMs,
            activityDurationMs: state.interactions?.activityDurationMs
          },
          requestId: state.requestId
        });
        await reportFinishedTasks();
        let result;
        try {
          result = await postgresRequest("responses", responseBody());
        } catch (error) {
          if (state.timeframe !== "SHORT" || error.status !== 409 || !error.message.includes("response date")) throw error;
          const scheduleIsCurrent = await refreshPostgresSchedule();
          if (!scheduleIsCurrent || state.completedToday || state.currentTrial?.day !== studyDay()) throw error;
          result = await postgresRequest("responses", responseBody());
        }
        showToast(ac("saved"));
        if (result.autoAdvanced && result.nextStudyDay <= 24) {
          state.currentStudyDay = result.nextStudyDay;
          state.currentStudyDate = result.currentStudyDate || state.currentStudyDate;
          state.completedToday = false;
          state.completedStudyDay = null;
          state.completedDate = null;
          state.screen = "activities";
          state.prediction = null;
          state.predictedEScore = null;
          state.actualMood = null;
          state.actualEScore = null;
          state.surveyAnswers = null;
          state.currentTrial = null;
          state.interactions = { fed: false, played: false };
          state.requestId = null;
          saveState();
          render();
          return;
        }
      } else if (hasFirebaseConfig() && state.firebaseUid) {
        state.requestId ||= crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
        await (await firebaseData()).submitDailyResponse({
          studyDay: studyDay(),
          predictedEScore: state.predictedEScore,
          interactions: { fed: Boolean(state.interactions?.fed), played: Boolean(state.interactions?.played) },
          requestId: state.requestId
        });
        showToast(ac("saved"));
      } else if (hasFirebaseConfig()) {
        throw new Error(ac("saveFailed"));
      }
      state.completedToday = true;
      state.completedStudyDay = studyDay();
      state.currentStudyDate = state.currentStudyDate || todayKey();
      state.completedDate = studyPeriodKey();
      state.screen = "home";
      saveState();
      render();
    } catch (error) {
      console.error("Daily response was not confirmed", error);
      if (isPostgresTrial() && error.status === 409) {
        try {
          await refreshPostgresSchedule();
          render();
        } catch (refreshError) {
          console.error("Could not refresh the server study schedule", refreshError);
        }
      }
      showToast(error.message || ac("saveFailed"));
      if (button.isConnected) button.disabled = false;
    }
  });
}
async function renderReminders() {
  const token = state.participantToken;
  const support = pushSupport();
  const subscribed = support === "ready" ? await isSubscribed().catch(() => false) : false;
  const notice = { "needs-install": "", unsupported: rc("unsupported"), blocked: rc("blocked"), insecure: rc("insecure") }[support];
  const installBox = support === "needs-install" || (isIos() && support === "insecure")
    ? `<div class="locked-message"><h2>${rc("installTitle")}</h2><p>${rc("install")}</p></div>` : "";
  const actions = support === "ready"
    ? (subscribed
      ? `<p class="reminder-state is-on">${rc("on")}</p><button id="push-test" class="button button-primary button-wide">${rc("test")}</button><button id="push-off" class="text-button">${rc("turnOff")}</button>`
      : `<p class="reminder-state">${rc("off")}</p><button id="push-on" class="button button-primary button-wide">${rc("turnOn")}</button>`)
    : (notice ? `<p class="reminder-state">${notice}</p>` : "");
  app.innerHTML = `<header class="topbar"><span class="brand">🐾 ${t("title")}</span>${languagePicker()}</header><section class="recovery-screen reminders-screen"><h1>${rc("title")}</h1><p>${rc("intro")}</p>${installBox}${actions}<button id="reminders-back" class="button button-secondary button-wide">${rc("back")}</button></section>`;
  bindLanguage();
  document.querySelector("#reminders-back").addEventListener("click", () => { state.screen = "home"; saveState(); render(); });
  const busy = (button) => { button.disabled = true; button.textContent = rc("working"); };
  const fail = (error) => { showToast(/set up on this server/.test(error.message) ? rc("serverOff") : error.message); render(); };
  document.querySelector("#push-on")?.addEventListener("click", (event) => {
    busy(event.currentTarget);
    enablePush(token).then((result) => { if (result === "denied") showToast(rc("denied")); render(); }).catch(fail);
  });
  document.querySelector("#push-off")?.addEventListener("click", (event) => {
    busy(event.currentTarget);
    disablePush(token).then(render).catch(fail);
  });
  document.querySelector("#push-test")?.addEventListener("click", (event) => {
    const button = event.currentTarget;
    busy(button);
    sendTestPush(token)
      .then((result) => { showToast(result.devices ? rc("testSent") : rc("testNone")); button.disabled = false; button.textContent = rc("test"); })
      .catch(fail);
  });
}
function renderWaiting() {
  const name = escapeHtml(state.puppyName);
  const startDate = state.studyWait?.startDate;
  const locale = language === "zh" ? "zh-CN" : language === "es" ? "es" : "en-US";
  const dateText = startDate ? new Date(`${startDate}T12:00:00`).toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric" }) : "";
  app.innerHTML = `<header class="topbar"><span class="brand">🐾 ${t("title")}</span>${languagePicker()}</header><section class="locked-screen">${puppy(state.puppyName, true)}<div class="locked-message"><h1>${wc("title", { name })}</h1><p>${startDate ? wc("dateSet", { name, date: escapeHtml(dateText) }) : wc("notSet", { name })}</p></div><button id="check-start" class="button button-primary button-wide">${wc("check")}</button>${remindersButton()}${isPostgresTrial() ? `<button id="manage-recovery-code" class="text-button">${ac("manageCode")}</button>` : ``}</section>`;
  bindLanguage(); startIdleCycle();
  document.querySelector("#check-start").addEventListener("click", (event) => {
    event.currentTarget.disabled = true;
    event.currentTarget.textContent = wc("checking");
    refreshPostgresSchedule().then(render).catch((error) => { render(); showToast(error.message || ac("saveFailed")); });
  });
  bindRemindersButton();
  document.querySelector("#manage-recovery-code")?.addEventListener("click", () => { state.screen = "recovery-setup"; state.customRecoveryCodeDraft ||= pendingRecoveryCode || ""; saveState(); render(); });
}
function renderLocked() {
  app.innerHTML = `<header class="topbar"><span class="brand">🐾 ${t("title")}</span>${languagePicker()}</header><section class="locked-screen">${puppy(state.puppyName, true)}<div class="locked-message"><h1>${nextVisitText("lockedTitle", { name: escapeHtml(state.puppyName) })}</h1><p>${nextVisitText("lockedBody", { name: escapeHtml(state.puppyName) })}</p></div><button id="acknowledge" class="button button-primary button-wide">${t("close")}</button>${remindersButton()}${isPostgresTrial() ? `<button id="manage-recovery-code" class="text-button">${ac("manageCode")}</button>` : ``}<button id="new-participant" class="text-button">${t("nameEdit")}</button></section>`;
  bindLanguage(); startIdleCycle(); document.querySelector("#acknowledge").addEventListener("click", () => { document.querySelector(".locked-message").classList.add("dismissed"); document.querySelector("#acknowledge").remove(); });
  bindRemindersButton();
  document.querySelector("#manage-recovery-code")?.addEventListener("click", () => { state.screen = "recovery-setup"; state.customRecoveryCodeDraft ||= pendingRecoveryCode || ""; saveState(); render(); });
  document.querySelector("#new-participant")?.addEventListener("click", () => { clearParticipantState(); render(); });
}
function startIdleCycle() { clearInterval(idleTimer); const poses = ["state-look", "state-sniff", "state-doze"]; let i = 0; idleTimer = setInterval(() => { document.querySelectorAll(".idle-scene").forEach(el => { el.classList.remove(...poses); el.classList.add(poses[i]); }); i = (i + 1) % poses.length; }, 4200); }
function renderRecoverySetup() {
  const customValue = state?.customRecoveryCodeDraft || pendingRecoveryCode || "";
  app.innerHTML = `<section class="recovery-screen"><p class="eyebrow">${t("title")}</p><h1>${ac("codeTitle")}</h1><p>${ac("codeText")}</p>${pendingRecoveryCode ? `<code class="recovery-code">${pendingRecoveryCode}</code><button id="copy-code" class="button button-secondary button-wide">${ac("codeAction")}</button>` : `<p>${ac("codeMissing")}</p><button id="new-code" class="button button-secondary button-wide">${ac("makeCode")}</button>`}${isPostgresTrial() ? `<label for="custom-recovery-code">${ac("customCodeLabel")}</label><input id="custom-recovery-code" autocomplete="one-time-code" minlength="8" maxlength="80" value="${escapeHtml(customValue)}" /><p class="small-note">${ac("customCodeHint")}</p><button id="save-custom-code" class="button button-secondary button-wide">${ac("customCodeAction")}</button>` : ``}<button id="code-continue" class="button button-primary button-wide" ${pendingRecoveryCode ? "" : "disabled"}>${ac("codeSaved")}</button></section>`;
  document.querySelector("#copy-code")?.addEventListener("click", async () => { try { await navigator.clipboard.writeText(pendingRecoveryCode); showToast(ac("codeAction")); } catch { showToast(pendingRecoveryCode); } });
  document.querySelector("#new-code")?.addEventListener("click", async e => { e.currentTarget.disabled = true; try { if (isPostgresTrial()) pendingRecoveryCode = (await postgresRequest("participants/recovery-code", { participantId: state.participantId })).recoveryCode; else pendingRecoveryCode = await (await firebaseData()).issueRecoveryCode(); state.customRecoveryCodeDraft = pendingRecoveryCode; saveState(); render(); } catch (error) { showToast(error.message || ac("saveFailed")); e.currentTarget.disabled = false; } });
  document.querySelector("#custom-recovery-code")?.addEventListener("input", e => { state.customRecoveryCodeDraft = e.target.value; saveState(); });
  document.querySelector("#save-custom-code")?.addEventListener("click", async e => { const button = e.currentTarget; button.disabled = true; try { const customRecoveryCode = document.querySelector("#custom-recovery-code")?.value.trim() || ""; if (customRecoveryCode.length < 8 || customRecoveryCode.length > 80) throw new Error(ac("customCodeInvalid")); pendingRecoveryCode = (await postgresRequest("participants/recovery-code", { participantId: state.participantId, recoveryCode: customRecoveryCode })).recoveryCode; state.customRecoveryCodeDraft = pendingRecoveryCode; saveState(); render(); showToast(ac("customCodeSaved")); } catch (error) { showToast(error.message || ac("saveFailed")); button.disabled = false; } });
  document.querySelector("#code-continue").addEventListener("click", () => { pendingRecoveryCode = null; state.customRecoveryCodeDraft = ""; state.screen = state.environmentIntroSeen ? "home" : "environment-intro"; saveState(); render(); });
}
function renderRecoveryLogin() {
  app.innerHTML = `<section class="recovery-screen"><p class="eyebrow">${t("title")}</p><h1>${ac("recoverTitle")}</h1><form id="recovery-form"><label for="recovery-code">${ac("codeLabel")}</label><input id="recovery-code" autocomplete="one-time-code" required /><button class="button button-primary button-wide" type="submit">${ac("restore")}</button></form><button id="back-to-welcome" class="text-button">${t("begin")}</button></section>`;
  document.querySelector("#back-to-welcome").addEventListener("click", renderOnboarding);
  document.querySelector("#recovery-form").addEventListener("submit", async e => { e.preventDefault(); const button = e.currentTarget.querySelector("button"); button.disabled = true; try {     if (isPostgresTrial()) { const response = await fetch("/api/participants/recover", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recoveryCode: document.querySelector("#recovery-code").value }) }); const profile = await response.json(); if (!response.ok) throw new Error(profile.error || ac("saveFailed"));     state = { participantId: profile.participantId, participantToken: profile.token, postgresParticipant: true, timeframe: profile.timeframe || "LONG", currentStudyDay: profile.currentStudyDay || 1, currentStudyDate: profile.currentStudyDate || profile.enrolledDate || todayKey(), puppyName: profile.puppyName, language, screen: "recovery-setup", environmentIntroSeen: true, completedToday: profile.completedToday, completedDate: profile.completedToday ? (profile.timeframe === "SHORT" ? `block-${profile.completedStudyDay}` : `date-${profile.currentStudyDate}`) : null, completedStudyDay: profile.completedStudyDay, enrolledDate: profile.enrolledDate, enrolledAt: profile.enrolledAt || null, studyDayMinutes: profile.studyDayMinutes || DEFAULT_STUDY_DAY_MINUTES, interactions: { fed: false, played: false } }; pendingRecoveryCode = profile.recoveryCode; } else { const profile = await (await firebaseData()).recoverParticipant(document.querySelector("#recovery-code").value); const completedToday = profile.lastSubmittedDate === todayKey(); state = { participantId: profile.uid, firebaseUid: profile.uid, puppyName: profile.puppyName, language, screen: "home", environmentIntroSeen: true, completedToday, completedDate: completedToday ? `date-${todayKey()}` : null, enrolledDate: profile.enrolledOn, interactions: { fed: false, played: false }, nextStudyDay: profile.nextStudyDay }; } saveState(); render(); } catch (error) { showToast(error.message || ac("saveFailed")); button.disabled = false; } });
}
async function resumeFirebaseParticipant() {
  if (isPostgresTrial()) return;
  if (!hasFirebaseConfig() || state?.firebaseUid) return;
  try {
    const api = await firebaseData();
    if (state?.puppyName) {
      // Convert an old local-only demo profile into a fresh emulator participant; no old demo answers are uploaded.
      const profile = await api.enrollParticipant(state.puppyName);
      state = { participantId: profile.uid, firebaseUid: profile.uid, puppyName: profile.puppyName, language, screen: "recovery-setup", completedToday: false, enrolledDate: profile.enrolledOn, interactions: { fed: false, played: false }, localOnly: false };
      pendingRecoveryCode = profile.recoveryCode; saveState(); render(); return;
    }
    const profile = await api.resumeParticipant(); if (!profile) return;
    const completedToday = profile.lastSubmittedDate === todayKey();
    state = { participantId: profile.uid, firebaseUid: profile.uid, puppyName: profile.puppyName, language, screen: "home", environmentIntroSeen: true, completedToday, completedDate: completedToday ? `date-${todayKey()}` : null, enrolledDate: profile.enrolledOn, interactions: { fed: false, played: false }, nextStudyDay: profile.nextStudyDay };
    saveState(); render();
  } catch (error) { console.error("Could not resume participant", error); }
}
async function resumePostgresParticipant() {
  if (!isPostgresTrial() || !state?.puppyName || (state.postgresParticipant && state.participantToken)) return;
  try {
    const profile = await postgresRequest("participants", {
      ...(state.localOnly && state.participantId ? { participantId: state.participantId } : {}),
      puppyName: state.puppyName,
      timeframe: state.localOnly ? requestedTimeframe() : state.timeframe || "LONG"
    });
    const profileStudyDayMinutes = profile.studyDayMinutes || DEFAULT_STUDY_DAY_MINUTES;
    state = { ...state, participantId: profile.participantId, participantToken: profile.token, postgresParticipant: true, timeframe: profile.timeframe || "LONG", currentStudyDay: profile.currentStudyDay || 1, currentStudyDate: profile.currentStudyDate || profile.enrolledDate || todayKey(), assignedVersion: profile.assignedVersion, puppyName: profile.puppyName, language, screen: profile.recoveryCode ? "recovery-setup" : "home", environmentIntroSeen: true, enrolledDate: profile.enrolledDate || todayKey(), enrolledAt: profile.enrolledAt || null, studyDayMinutes: profileStudyDayMinutes, completedToday: profile.completedToday, completedDate: profile.completedToday ? (profile.timeframe === "SHORT" ? `block-${profile.completedStudyDay}` : `date-${profile.currentStudyDate}`) : null, completedStudyDay: profile.completedStudyDay, prediction: null, predictedEScore: null, actualMood: null, actualEScore: null, surveyAnswers: null, currentTrial: null, requestId: null, interactions: { fed: false, played: false }, localOnly: true };
    pendingRecoveryCode = profile.recoveryCode;
    saveState(); render();
  } catch (error) {
    console.error("Could not connect this participant to the local database", error);
    render(); showToast(error.message || ac("saveFailed"));
  }
}
function showToast(message) { toast.textContent = message; toast.classList.add("visible"); setTimeout(() => toast.classList.remove("visible"), 1800); }
if (isPostgresTrial() && state?.puppyName && (!state.postgresParticipant || !state.participantToken)) {
  app.innerHTML = `<section class="recovery-screen"><h1>${language === "zh" ? "正在连接本地数据库…" : "Connecting to the local database…"}</h1></section>`;
  resumePostgresParticipant();
} else if (isPostgresTrial() && state?.participantToken) {
  refreshPostgresSchedule().then(() => render()).catch((error) => {
    console.error("Could not refresh participant schedule", error);
    render();
    showToast(error.message || ac("saveFailed"));
  });
} else {
  render();
}







resumeFirebaseParticipant();









