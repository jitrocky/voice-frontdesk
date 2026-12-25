// 老余 AI 语音前台 — Cloudflare Worker 单文件版
// 中英法三语切换 / 男声优先 / 预约邮件通知 yhjnk2019@gmail.com
// 邮件：优先用 Cloudflare send_email 绑定（wrangler.toml 里 [[send_email]]，免费，
// 需先在 Cloudflare Email Routing 把 yhjnk2019@gmail.com 设为已验证的接收地址）；
// 绑定没配好或发送失败时，页面自动给出 mailto 兜底链接，不丢预约。

const LEAD_TO = 'yhjnk2019@gmail.com';
const LEAD_FROM = 'frontdesk@rockyu.ca';

const PAGE = `<!doctype html>
<html lang="zh">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>老余 AI 语音前台</title>
<meta name="description" content="加拿大 · 美国 金融服务 AI语音前台，咨询寿险、基金、FHSA，预约免费财务分析">
<meta property="og:title" content="老余 AI 语音前台">
<meta property="og:description" content="点通话直接说话，咨询寿险、基金、FHSA，预约免费财务分析">
<meta property="og:type" content="website">
<meta property="og:url" content="https://frontdesk.rockyu.ca/">
<meta property="og:image" content="https://frontdesk.rockyu.ca/og.svg">
<meta property="og:image:width" content="720">
<meta property="og:image:height" content="720">
<style>
body{font-family:system-ui,-apple-system,sans-serif;margin:0;background:#0f2a4a;color:#fff;display:flex;justify-content:center}
main{max-width:560px;width:100%;padding:28px 20px;text-align:center;box-sizing:border-box}
button{font-size:20px;padding:16px 32px;border-radius:999px;border:0;background:#22c55e;color:#fff;cursor:pointer}
button.on{background:#ef4444}
.langs{display:flex;gap:8px;justify-content:center;margin-bottom:8px}
.langs button{font-size:15px;padding:8px 18px;background:#ffffff2b}
.langs button.sel{background:#fff;color:#0f2a4a;font-weight:700}
#log{text-align:left;background:#ffffff22;border-radius:16px;padding:16px;min-height:180px;max-height:320px;overflow:auto;margin:20px 0;white-space:pre-wrap}
input{width:100%;padding:12px;margin:6px 0;border-radius:10px;border:0;box-sizing:border-box;font-size:16px}
.small{opacity:.8;font-size:14px}
.hot{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:14px 0}
.hot button{font-size:14px;padding:9px 14px;background:#ffffff2b;border:1px solid #ffffff55}
.hot button:active{background:#22c55e}
#hotTitle{margin:18px 0 4px;font-size:16px;opacity:.95}
#mailto{display:none;margin:14px 0;padding:14px;border-radius:12px;background:#f59e0b;color:#111;font-weight:700;text-decoration:none}
</style>
</head>
<body>
<main>
<div class="langs">
<button data-lang="zh">中文</button>
<button data-lang="en">English</button>
<button data-lang="fr">Français</button>
</div>
<h1 id="title"></h1>
<p id="sub"></p>
<button id="call"></button>
<h3 id="hotTitle"></h3>
<div class="hot" id="hot"></div>
<div id="log"></div>
<input id="text">
<button id="send" style="font-size:16px;padding:10px 20px"></button>
<h3 id="bookTitle"></h3>
<input id="name">
<input id="phone">
<input id="note">
<button id="book" style="font-size:16px;padding:10px 20px"></button>
<a id="mailto" href="#"></a>
<p class="small" id="foot"></p>
</main>
<script>
var I18N = {
  zh: {
    htmlLang:'zh', speechLang:'zh-CN',
    title:'老余 AI 语音前台', sub:'点通话，直接说话咨询',
    call:'📞 开始通话', listening:'🔴 正在听…点我挂断',
    greet:'您好，我是老余的AI前台。想了解寿险、基金、FHSA，还是预约免费财务分析？',
    textPh:'也可以打字问，比如：FHSA是什么', send:'发送',
    bookTitle:'预约免费财务分析', namePh:'姓名', phonePh:'电话', notePh:'想聊什么（可选）', book:'提交预约',
    you:'您', noSR:'这个浏览器不支持语音识别，请用 Chrome，或打字问',
    needInfo:'请先填姓名和电话，我才能帮您预约。',
    booked:function(n,p){return '收到了，'+n+'。预约已发到老余邮箱，他会打 '+p+' 联系您。谢谢。'},
    bookedMailto:function(n,p){return '收到了，'+n+'。请再点下面橙色按钮，用邮件把预约发给老余，他会打 '+p+' 联系您。'},
    mailtoBtn:'✉️ 点此用邮件发送预约给老余',
    foot:'语音用浏览器免费识别与合成（男声优先）。投资有风险，不构成投资建议。',
    hotTitle:'👇 不知道问什么？点一个热门问题',
    hot:['寿险要买多少保额？','定期和终身哪个好？','重疾险有必要吗？','FHSA是什么？今年还能开吗？','TFSA还是RRSP先放？','RESP教育储蓄补贴多少？','房贷续约要注意什么？','固定利率还是浮动利率？','兼职做Primerica怎么样？','基金费用高吗？','CPP和OAS退休能领多少？','怎么预约免费分析？']
  },
  en: {
    htmlLang:'en', speechLang:'en-CA',
    title:'Laoyu AI Voice Front Desk', sub:'Tap call and just talk',
    call:'📞 Start call', listening:'🔴 Listening… tap to hang up',
    greet:'Hello, I am Laoyu\\'s AI front desk. Would you like to learn about life insurance, mutual funds, FHSA, or book a free financial needs analysis?',
    textPh:'Or type a question, e.g. What is FHSA?', send:'Send',
    bookTitle:'Book a free financial needs analysis', namePh:'Name', phonePh:'Phone', notePh:'What would you like to discuss? (optional)', book:'Submit booking',
    you:'You', noSR:'This browser does not support speech recognition. Please use Chrome, or type your question.',
    needInfo:'Please enter your name and phone number so I can book for you.',
    booked:function(n,p){return 'Got it, '+n+'. Your booking was emailed to Laoyu; he will call you at '+p+'. Thank you.'},
    bookedMailto:function(n,p){return 'Got it, '+n+'. Please tap the orange button below to email your booking to Laoyu; he will call you at '+p+'.'},
    mailtoBtn:'✉️ Tap to email your booking to Laoyu',
    foot:'Voice uses free browser speech recognition and synthesis (male voice preferred). Investing involves risk; this is not investment advice.',
    hotTitle:'👇 Not sure what to ask? Tap a popular question',
    hot:['How much coverage do I need?','Term vs whole life, which is better?','Do I need critical illness insurance?','What is FHSA? Can I still open one this year?','TFSA or RRSP first?','RESP education savings grants?','Mortgage renewal tips?','Fixed or variable rate?','Part time with Primerica?','Fund fees explained?','CPP and OAS in retirement?','How to book a free analysis?']
  },
  fr: {
    htmlLang:'fr', speechLang:'fr-CA',
    title:'Réception vocale IA de Laoyu', sub:'Touchez l\\'appel et parlez directement',
    call:'📞 Commencer l\\'appel', listening:'🔴 Je vous écoute… touchez pour raccrocher',
    greet:'Bonjour, je suis la réception IA de Laoyu. Voulez-vous des renseignements sur l\\'assurance vie, les fonds communs, le CELIAPP (FHSA), ou réserver une analyse financière gratuite?',
    textPh:'Ou écrivez une question, p. ex. : Qu\\'est-ce que le FHSA?', send:'Envoyer',
    bookTitle:'Réserver une analyse financière gratuite', namePh:'Nom', phonePh:'Téléphone', notePh:'De quoi voulez-vous discuter? (facultatif)', book:'Envoyer la réservation',
    you:'Vous', noSR:'Ce navigateur ne prend pas en charge la reconnaissance vocale. Utilisez Chrome, ou écrivez votre question.',
    needInfo:'Veuillez entrer votre nom et votre numéro de téléphone pour que je puisse réserver.',
    booked:function(n,p){return 'Bien reçu, '+n+'. Votre réservation a été envoyée par courriel à Laoyu; il vous appellera au '+p+'. Merci.'},
    bookedMailto:function(n,p){return 'Bien reçu, '+n+'. Touchez le bouton orange ci-dessous pour envoyer votre réservation par courriel à Laoyu; il vous appellera au '+p+'.'},
    mailtoBtn:'✉️ Touchez pour envoyer la réservation par courriel',
    foot:'La voix utilise la reconnaissance et la synthèse gratuites du navigateur (voix masculine en priorité). Tout placement comporte des risques; ceci ne constitue pas un conseil en placement.',
    hotTitle:'👇 Vous ne savez pas quoi demander? Touchez une question populaire',
    hot:['Combien d\\'assurance me faut-il?','Temporaire ou permanente?','Maladie grave, est-ce nécessaire?','Qu\\'est-ce que le FHSA?','CELI ou REER en premier?','REEE pour les études des enfants?','Renouvellement hypothèque, quoi vérifier?','Taux fixe ou taux variable?','Temps partiel avec Primerica?','Frais de fonds expliqués?','QPP et sécurité de la vieillesse?','Comment réserver une analyse gratuite?']
  }
};

var lang = localStorage.getItem('frontdesk-lang') || 'zh';
if (!I18N[lang]) lang = 'zh';
var logEl = document.getElementById('log');
var callBtn = document.getElementById('call');
var on = false, rec = null;

function t(){ return I18N[lang]; }
function show(who, text){
  logEl.textContent += (logEl.textContent ? '\\n' : '') + who + '：' + text;
  logEl.scrollTop = 99999;
}

// 男声优先：在当前语言的语音里按名字打分挑男声，挑不到就用该语言第一个并压低音调
var MALE_HINTS = ['male','man','david','daniel','alex','fred','thomas','paul','henri','pierre','jacques','yunxi','yunjian','kangkang','yunyang','yunhao','guy','christopher','eric','brian','matthew','justin','joey','russell','arthur','george','ryan','liam','noah','lucas','hugo','louis'];
var FEMALE_HINTS = ['female','woman','zira','samantha','victoria','karen','moira','tessa','fiona','veena','xiaoxiao','xiaoyi','huihui','yaoyao','tingting','meijia','sin-ji','amelie','audrey','aurelie','virginie','celine','chantal','sylvie','aria','jenny','michelle','emma','ava','allison','susan','catherine','joanna','salli','kimberly','amy','nicole'];
function pickMaleVoice(speechLang){
  var voices = speechSynthesis.getVoices() || [];
  var prefix = speechLang.split('-')[0].toLowerCase();
  var pool = voices.filter(function(v){ return (v.lang || '').toLowerCase().indexOf(prefix) === 0; });
  if (!pool.length) pool = voices;
  var best = null, bestScore = -999;
  pool.forEach(function(v){
    var name = (v.name || '').toLowerCase();
    var score = 0;
    if ((v.lang || '').toLowerCase() === speechLang.toLowerCase()) score += 5;
    MALE_HINTS.forEach(function(h){ if (name.indexOf(h) >= 0) score += 10; });
    FEMALE_HINTS.forEach(function(h){ if (name.indexOf(h) >= 0) score -= 20; });
    if (score > bestScore){ bestScore = score; best = v; }
  });
  return best;
}
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = function(){};

function speak(text){
  show('AI', text);
  if (!('speechSynthesis' in window)) return;
  var u = new SpeechSynthesisUtterance(text);
  u.lang = t().speechLang;
  var v = pickMaleVoice(t().speechLang);
  if (v) u.voice = v;
  u.pitch = 0.85; // 略压低，偏男声
  u.rate = 1;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

function applyLang(next, greet){
  lang = next;
  localStorage.setItem('frontdesk-lang', lang);
  document.documentElement.lang = t().htmlLang;
  document.title = t().title;
  document.getElementById('title').textContent = t().title;
  document.getElementById('sub').textContent = t().sub;
  callBtn.textContent = on ? t().listening : t().call;
  document.getElementById('text').placeholder = t().textPh;
  document.getElementById('send').textContent = t().send;
  document.getElementById('bookTitle').textContent = t().bookTitle;
  document.getElementById('name').placeholder = t().namePh;
  document.getElementById('phone').placeholder = t().phonePh;
  document.getElementById('note').placeholder = t().notePh;
  document.getElementById('book').textContent = t().book;
  document.getElementById('foot').textContent = t().foot;
  document.querySelectorAll('.langs button').forEach(function(b){
    b.classList.toggle('sel', b.getAttribute('data-lang') === lang);
  });
  document.getElementById('hotTitle').textContent = t().hotTitle;
  var hotEl = document.getElementById('hot');
  hotEl.innerHTML = '';
  t().hot.forEach(function(q){
    var b = document.createElement('button');
    b.textContent = q;
    b.onclick = function(){ ask(q); };
    hotEl.appendChild(b);
  });
  if (greet) speak(t().greet);
}
document.querySelectorAll('.langs button').forEach(function(b){
  b.onclick = function(){ applyLang(b.getAttribute('data-lang'), true); };
});

async function ask(text){
  show(t().you, text);
  try {
    var r = await fetch('/api/ask', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({text:text, lang:lang})});
    var d = await r.json();
    speak(d.answer);
  } catch(e) { speak(t().greet); }
}

callBtn.onclick = function(){
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR){ alert(t().noSR); return; }
  if (on){ rec.stop(); return; }
  rec = new SR();
  rec.lang = t().speechLang;
  rec.interimResults = false;
  rec.onresult = function(e){ ask(e.results[0][0].transcript); };
  rec.onend = function(){ on = false; callBtn.textContent = t().call; callBtn.classList.remove('on'); };
  rec.start();
  on = true;
  callBtn.textContent = t().listening;
  callBtn.classList.add('on');
};
document.getElementById('send').onclick = function(){
  var v = document.getElementById('text').value.trim();
  if (v){ document.getElementById('text').value = ''; ask(v); }
};
document.getElementById('text').addEventListener('keydown', function(e){
  if (e.key === 'Enter') document.getElementById('send').click();
});

document.getElementById('book').onclick = async function(){
  var name = document.getElementById('name').value.trim();
  var phone = document.getElementById('phone').value.trim();
  var note = document.getElementById('note').value.trim();
  if (!name || !phone){ speak(t().needInfo); return; }
  var list = JSON.parse(localStorage.getItem('leads') || '[]');
  list.push({name:name, phone:phone, note:note, lang:lang, at:new Date().toISOString()});
  localStorage.setItem('leads', JSON.stringify(list));
  var mailtoEl = document.getElementById('mailto');
  mailtoEl.style.display = 'none';
  try {
    var r = await fetch('/api/lead', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({name:name, phone:phone, note:note, lang:lang})});
    var d = await r.json();
    if (d.emailed){
      speak(t().booked(name, phone));
    } else {
      // 邮件绑定没配好/发送失败：mailto 兜底，访客点一下用自己邮箱发，不丢预约
      mailtoEl.href = d.mailto;
      mailtoEl.textContent = t().mailtoBtn;
      mailtoEl.style.display = 'block';
      speak(t().bookedMailto(name, phone));
    }
  } catch(e) {
    var subject = encodeURIComponent('AI语音前台预约 / Front desk booking: ' + name);
    var body = encodeURIComponent('姓名/Name/Nom: ' + name + '\\n电话/Phone/Téléphone: ' + phone + '\\n备注/Note: ' + note + '\\n语言/Lang: ' + lang);
    mailtoEl.href = 'mailto:${LEAD_TO}?subject=' + subject + '&body=' + body;
    mailtoEl.textContent = t().mailtoBtn;
    mailtoEl.style.display = 'block';
    speak(t().bookedMailto(name, phone));
  }
};

applyLang(lang, false);
show('AI', t().greet);
</script>
</body>
</html>`;

const OG = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="720"><rect width="720" height="720" fill="#0f2a4a"/><text x="360" y="330" font-size="72" fill="#fff" text-anchor="middle" font-family="sans-serif">老余 AI 语音前台</text><text x="360" y="420" font-size="36" fill="#7dd3fc" text-anchor="middle" font-family="sans-serif">点通话 · 直接说话咨询</text></svg>`;

export const rules = [
  {
    "k": [
      "保额",
      "买多少保险",
      "how much coverage",
      "coverage amount",
      "montant de couverture",
      "combien d'assurance"
    ],
    "a": {
      "zh": "保额一般先看房贷、孩子教育和家人几年生活费，常见算法是年收入的十倍左右打底，再按负债细算。免费财务分析里老余会帮您算一个具体数字。",
      "en": "Coverage usually starts with your mortgage, kids' education and several years of family living costs; ten times annual income is a common starting point, then we fine-tune for debts. Laoyu will calculate a specific number in the free analysis.",
      "fr": "La couverture part en général de l'hypothèque, des études des enfants et de quelques années de dépenses familiales; dix fois le revenu annuel est un point de départ courant, ajusté ensuite selon les dettes. Laoyu calculera un montant précis lors de l'analyse gratuite."
    }
  },
  {
    "k": [
      "定期和终身",
      "定期还是终身",
      "term vs whole",
      "term or whole",
      "temporaire ou permanente"
    ],
    "a": {
      "zh": "定期寿险保一段时间，便宜保额高，适合养孩子还房贷的年份；终身寿险保一辈子，贵很多。多数家庭先用定期把保额做足，预算有余再考虑终身。",
      "en": "Term insurance covers a set period, is affordable and gives high coverage for the mortgage-and-kids years; whole life lasts for life but costs much more. Most families first get enough term coverage, then consider whole life if budget allows.",
      "fr": "L'assurance temporaire couvre une période donnée, est abordable et offre une couverture élevée pendant les années d'hypothèque et d'enfants; l'assurance permanente dure toute la vie mais coûte beaucoup plus cher. La plupart des familles commencent par une temporaire suffisante."
    }
  },
  {
    "k": [
      "重疾",
      "重大疾病",
      "critical illness",
      "maladie grave", "maladies graves"
    ],
    "a": {
      "zh": "重疾险是确诊合同里的大病就赔一笔钱，不用等身故，这笔钱可以治病、还房贷、补收入。保费随年龄涨，年轻健康时买便宜。想看病种和价格可以预约聊。",
      "en": "Critical illness insurance pays a lump sum if you are diagnosed with a covered serious illness; you do not have to die to claim. The money can cover treatment, mortgage and lost income. Premiums rise with age, so younger and healthier is cheaper. Book a chat for covered conditions and prices.",
      "fr": "L'assurance maladies graves verse un montant forfaitaire en cas de diagnostic d'une maladie grave couverte, sans attendre le décès. Cet argent peut payer les soins, l'hypothèque et la perte de revenu. Les primes augmentent avec l'âge. Réservez un appel pour les maladies couvertes et les prix."
    }
  },
  {
    "k": [
      "伤残",
      "残疾",
      "disability",
      "invalidité"
    ],
    "a": {
      "zh": "伤残险是生病受伤不能工作时，按月补一部分收入。靠工资生活的家庭，这块常被漏掉。团体保险里的伤残保障离职就没了，个人伤残险跟着自己走。可以预约看看您现在的保障缺口。",
      "en": "Disability insurance replaces part of your income monthly if illness or injury stops you working. Families living on a salary often miss this. Group disability coverage ends when you leave the job; personal coverage stays with you. Book a review of your current gap.",
      "fr": "L'assurance invalidité remplace chaque mois une partie de votre revenu si une maladie ou une blessure vous empêche de travailler. Les familles qui vivent d'un salaire l'oublient souvent. La couverture de groupe cesse au départ de l'emploi; la personnelle vous suit. Réservez une révision de vos lacunes."
    }
  },
  {
    "k": [
      "保费多少钱",
      "保险多少钱",
      "insurance cost",
      "how much is insurance",
      "prix de l'assurance",
      "combien coûte l'assurance"
    ],
    "a": {
      "zh": "保费看年龄、健康、吸烟、保额和保障年限。年轻不吸烟的人，定期寿险通常不贵。具体报价要填基本资料才能算准，预约后老余帮您出几个方案对比。",
      "en": "Premiums depend on age, health, smoking, coverage amount and term length. For a young non-smoker, term insurance is usually quite affordable. An exact quote needs basic details; after booking, Laoyu will prepare a few options to compare.",
      "fr": "Les primes dépendent de l'âge, de la santé, du tabagisme, du montant et de la durée. Pour un jeune non-fumeur, l'assurance temporaire est habituellement abordable. Un prix exact exige quelques renseignements; après la réservation, Laoyu préparera des options à comparer."
    }
  },
  {
    "k": [
      "体检",
      "核保",
      "medical exam",
      "underwriting",
      "examen médical"
    ],
    "a": {
      "zh": "买寿险不一定都要体检，保额和年龄到一定程度保险公司会安排护士上门抽血量血压，费用保险公司出。填健康问卷要如实，隐瞒可能导致理赔被拒。",
      "en": "Life insurance does not always require a medical exam; above certain ages and amounts the insurer sends a nurse for blood work and blood pressure at their cost. Answer health questions honestly; hiding information can cause a claim to be denied.",
      "fr": "L'assurance vie n'exige pas toujours un examen médical; selon l'âge et le montant, l'assureur envoie une infirmière pour des prises de sang et la tension, à ses frais. Répondez honnêtement aux questions de santé; cacher des renseignements peut faire refuser une réclamation."
    }
  },
  {
    "k": [
      "吸烟",
      "抽烟",
      "smoker",
      "smoking",
      "fumeur"
    ],
    "a": {
      "zh": "吸烟的人保费明显更贵，戒烟满一年通常可以按非吸烟价重新申请。电子烟和大麻也要如实申报，保险公司问法不同，老余会帮您对清楚。",
      "en": "Smokers pay noticeably higher premiums; after one year smoke-free you can usually reapply at non-smoker rates. Vaping and cannabis must also be declared honestly; insurers ask differently and Laoyu will help you get it right.",
      "fr": "Les fumeurs paient des primes nettement plus élevées; après un an sans fumer, on peut habituellement redemander au tarif non-fumeur. Le vapotage et le cannabis doivent aussi être déclarés honnêtement; Laoyu vous aidera à répondre correctement."
    }
  },
  {
    "k": [
      "孩子保险",
      "小孩保险",
      "insurance for kids",
      "assurance pour enfant"
    ],
    "a": {
      "zh": "孩子没有收入，一般先保大人这个挣钱的人。预算有余再给孩子考虑重疾或教育储蓄RESP。顺序别反了，大人保障不足，孩子保再多也解决不了家庭收入问题。",
      "en": "Kids have no income, so insure the earning adults first. If budget remains, then consider critical illness for kids or education savings in an RESP. Do not reverse the order; insuring kids does not replace family income.",
      "fr": "Les enfants n'ont pas de revenu, alors assurez d'abord les adultes qui gagnent le revenu. S'il reste du budget, pensez ensuite aux maladies graves pour enfants ou à l'épargne-études REEE. N'inversez pas l'ordre."
    }
  },
  {
    "k": [
      "房贷保险",
      "mortgage insurance",
      "assurance hypothécaire"
    ],
    "a": {
      "zh": "银行的房贷保险赔给银行，保额随房贷余额减少，保费却不变。个人定期寿险赔给家人，保额固定，家人自己决定钱怎么用，多数情况更划算。可以预约对比您现在这份。",
      "en": "Bank mortgage insurance pays the bank, and coverage shrinks with your mortgage balance while premiums stay the same. Personal term insurance pays your family a fixed amount and they decide how to use it; it is usually better value. Book a comparison of what you have now.",
      "fr": "L'assurance hypothécaire de la banque paie la banque, et la couverture diminue avec le solde pendant que les primes restent les mêmes. L'assurance temporaire personnelle paie un montant fixe à votre famille, qui décide de son usage; c'est habituellement plus avantageux."
    }
  },
  {
    "k": [
      "团体保险",
      "公司保险",
      "group insurance",
      "assurance collective"
    ],
    "a": {
      "zh": "公司团体保险是福利，但保额通常只有一到两倍年薪，离职就没了，有房贷有孩子一般不够。个人保险补缺口，而且换工作不受影响。可以把团体保障说明带来一起看。",
      "en": "Group insurance is a benefit, but coverage is usually only one to two times salary and ends when you leave; with a mortgage and kids it is rarely enough. Personal insurance fills the gap and stays when you change jobs. Bring your group booklet and we will review it together.",
      "fr": "L'assurance collective est un avantage, mais la couverture vaut habituellement une à deux fois le salaire et cesse au départ; avec hypothèque et enfants, c'est rarement suffisant. L'assurance personnelle comble l'écart et vous suit. Apportez votre livret de groupe pour le réviser ensemble."
    }
  },
  {
    "k": [
      "受益人",
      "beneficiary",
      "bénéficiaire"
    ],
    "a": {
      "zh": "受益人就是理赔时钱给谁，买保险时指定好，结婚生子离婚后记得更新。魁省指定配偶为受益人有特殊规则，改之前先问清楚，老余会帮您核对。",
      "en": "The beneficiary is who receives the payout; name them when you buy and update after marriage, kids or divorce. Quebec has special rules when a spouse is beneficiary, so check before changing; Laoyu will help verify.",
      "fr": "Le bénéficiaire est la personne qui reçoit l'indemnité; désignez-la à l'achat et mettez-la à jour après mariage, enfants ou divorce. Le Québec a des règles spéciales quand le conjoint est bénéficiaire, vérifiez avant de changer."
    }
  },
  {
    "k": [
      "基金费用",
      "管理费",
      " mer ",
      "fund fees",
      "frais de fonds"
    ],
    "a": {
      "zh": "基金费用主要看管理费MER，每年从基金资产里扣，不用另外交。费用高低要和服务、业绩、风险一起看，不能只看便宜。老余会把您持有基金的费用一项项讲清楚。",
      "en": "Fund costs are mainly the MER, deducted yearly from fund assets; you do not pay it separately. Judge fees together with service, performance and risk, not cheapness alone. Laoyu will walk through the fees of funds you hold, item by item.",
      "fr": "Les frais des fonds sont surtout le RFG (MER), prélevé chaque année sur l'actif; vous ne le payez pas séparément. Jugez les frais avec le service, le rendement et le risque, pas seulement le prix. Laoyu expliquera vos frais un par un."
    }
  },
  {
    "k": [
      "基金风险",
      "投资风险",
      "会不会亏",
      "fund risk",
      "risque des fonds"
    ],
    "a": {
      "zh": "基金会涨也会跌，短期波动正常，持有时间越长越能摊平。选基金先看您能承受多大波动、钱几年后要用。投资有风险，不保证收益，任何人承诺稳赚都要警惕。",
      "en": "Funds go up and down; short-term swings are normal and longer holding periods smooth them out. Choose based on how much fluctuation you can tolerate and when you need the money. Investing involves risk, returns are not guaranteed, and anyone promising sure profits is a red flag.",
      "fr": "Les fonds montent et descendent; les fluctuations à court terme sont normales et un horizon long les atténue. Choisissez selon votre tolérance et le moment où vous aurez besoin de l'argent. Tout placement comporte des risques, les rendements ne sont pas garantis."
    }
  },
  {
    "k": [
      "定投",
      "每月投",
      "dollar cost",
      "automatic investing",
      "investissement automatique"
    ],
    "a": {
      "zh": "定投是每月固定投一笔，涨时买得少、跌时买得多，长期摊平成本，也不用猜市场时机。金额从小开始也行，收入涨了再加。预约可以帮您定一个适合的月供数。",
      "en": "Automatic monthly investing buys less when prices rise and more when they fall, averaging your cost over time without timing the market. Start small and increase as income grows. Book a chat to set a monthly amount that fits you.",
      "fr": "L'investissement automatique mensuel achète moins quand les prix montent et plus quand ils baissent, ce qui moyenne le coût sans deviner le marché. Commencez petit et augmentez avec le revenu. Réservez un appel pour fixer un montant mensuel adapté."
    }
  },
  {
    "k": [
      "etf",
      "指数基金"
    ],
    "a": {
      "zh": "ETF和共同基金都是分散投资的工具，ETF费用通常低，但要自己选、自己管纪律；共同基金有顾问帮您选和调整。哪种适合看您愿不愿意自己打理。老余这边提供的是共同基金服务。",
      "en": "ETFs and mutual funds both diversify; ETFs usually cost less but you choose and manage them yourself, while mutual funds come with an advisor who helps select and adjust. Which fits depends on whether you want to manage it yourself. Laoyu offers mutual fund services.",
      "fr": "Les FNB et les fonds communs diversifient tous deux; les FNB coûtent habituellement moins cher mais vous les choisissez et gérez vous-même, tandis que les fonds communs incluent un conseiller. Laoyu offre des services de fonds communs."
    }
  },
  {
    "k": [
      "分散",
      "diversify",
      "diversification"
    ],
    "a": {
      "zh": "分散就是不把钱放一个篮子：不同公司、不同行业、不同国家，再配一部分债券。单只股票跌一半，整个组合可能只动一点。这也是基金比自己炒股稳的原因之一。",
      "en": "Diversification means not putting everything in one basket: different companies, sectors and countries, plus some bonds. One stock can fall by half while the whole portfolio moves only a little. That is one reason funds are steadier than picking stocks yourself.",
      "fr": "La diversification, c'est ne pas tout mettre dans le même panier : différentes entreprises, secteurs et pays, plus des obligations. Une action peut chuter de moitié pendant que le portefeuille bouge peu."
    }
  },
  {
    "k": [
      "赎回",
      "取钱出来",
      "基金取现",
      "redeem",
      "withdraw fund",
      "rachat"
    ],
    "a": {
      "zh": "基金一般随时能赎回，钱几个工作日到账。注意账户类型：TFSA取钱不交税，RRSP取钱算收入交税，普通账户卖出有资本利得税。取之前先问一声，顺序对了能省税。",
      "en": "Funds can usually be redeemed anytime, with money arriving in a few business days. Mind the account type: TFSA withdrawals are tax-free, RRSP withdrawals are taxed as income, and selling in a non-registered account triggers capital gains tax. Ask first; the right order saves tax.",
      "fr": "Les fonds peuvent habituellement être rachetés en tout temps, l'argent arrive en quelques jours ouvrables. Attention au type de compte : retraits CELI libres d'impôt, REER imposés comme revenu, compte non enregistré avec gain en capital. Demandez avant; le bon ordre économise de l'impôt."
    }
  },
  {
    "k": [
      "fhsa资格",
      "fhsa条件",
      "fhsa eligible",
      "celiapp admissible"
    ],
    "a": {
      "zh": "FHSA要十八岁以上、加拿大居民、过去四年没在自己或配偶名下的房子里住过，才算首次购房者。开户前先确认资格，不符合硬开会出问题。预约时老余帮您核对。",
      "en": "For an FHSA you must be 18 or older, a Canadian resident, and not have lived in a home you or your spouse owned in the past four years. Confirm eligibility before opening; opening when ineligible causes problems. Laoyu will check with you when you book.",
      "fr": "Pour le CELIAPP, il faut avoir 18 ans ou plus, résider au Canada et ne pas avoir vécu dans une propriété à vous ou à votre conjoint au cours des quatre dernières années. Vérifiez l'admissibilité avant d'ouvrir."
    }
  },
  {
    "k": [
      "fhsa不用",
      "不买房了",
      "fhsa transfer",
      "celiapp transfert"
    ],
    "a": {
      "zh": "FHSA开户后十五年内要用，过期或决定不买房，可以免税转进RRSP，不占RRSP额度，也不会浪费。转之前确认年限和手续，别直接取现交税。",
      "en": "An FHSA must be used within 15 years of opening; if it expires or you decide not to buy, you can transfer it tax-free into an RRSP without using RRSP room. Confirm timing and paperwork before transferring; do not just withdraw and pay tax.",
      "fr": "Le CELIAPP doit être utilisé dans les 15 ans suivant l'ouverture; s'il expire ou si vous renoncez à acheter, vous pouvez le transférer libre d'impôt dans un REER sans utiliser vos droits REER. Confirmez les délais avant de transférer."
    }
  },
  {
    "k": [
      "tfsa额度",
      "tfsa room",
      "droits celi",
      "celi droits"
    ],
    "a": {
      "zh": "TFSA额度从十八岁那年开始每年新增，没用完一直结转。每个人的总额不同，最准的是查CRA账户里的额度记录。超额供款每月罚百分之一，存之前先核对。",
      "en": "TFSA room starts the year you turn 18 and new room is added yearly; unused room carries forward. Everyone's total differs, so check your CRA account for the exact figure. Over-contributing is penalized one percent per month, so verify before depositing.",
      "fr": "Les droits CELI commencent l'année de vos 18 ans et de nouveaux droits s'ajoutent chaque année; les droits inutilisés sont reportés. Le total varie par personne, vérifiez votre compte ARC. Les cotisations excédentaires sont pénalisées de un pour cent par mois."
    }
  },
  {
    "k": [
      "tfsa超额",
      "超额供款",
      "overcontribut",
      "cotisation excédentaire"
    ],
    "a": {
      "zh": "TFSA超额部分每月罚百分之一税，发现了尽快把超额部分取出来，并填表向CRA说明。取钱后额度要到下一年一月一号才回来，别马上又存回去。",
      "en": "TFSA over-contributions are taxed one percent per month; withdraw the excess as soon as you notice and file the form explaining it to the CRA. Withdrawn room only returns on January 1 of the next year, so do not re-deposit right away.",
      "fr": "Les cotisations CELI excédentaires sont imposées à un pour cent par mois; retirez l'excédent dès que possible et remplissez le formulaire pour l'ARC. Les droits retirés ne reviennent que le 1er janvier suivant."
    }
  },
  {
    "k": [
      "rrsp额度",
      "rrsp room",
      "droits reer"
    ],
    "a": {
      "zh": "RRSP新额度是上一年收入的百分之十八，有上限，没用完结转。准确额度看CRA报税后寄的评估通知。供款抵税不一定要当年用，可以留到收入高的年份抵。",
      "en": "New RRSP room is 18 percent of last year's income, up to a cap, and unused room carries forward. Your exact room is on the CRA notice of assessment after tax filing. You can also save the deduction for a higher-income year instead of claiming it right away.",
      "fr": "Les nouveaux droits REER valent 18 pour cent du revenu de l'année précédente, jusqu'à un plafond, et les droits inutilisés sont reportés. Votre montant exact figure sur l'avis de cotisation de l'ARC. Vous pouvez aussi garder la déduction pour une année de revenu plus élevé."
    }
  },
  {
    "k": [
      "hbp",
      "rrsp买房",
      "首次购房计划",
      "régime d'accession"
    ],
    "a": {
      "zh": "首次购房可以用RRSP的HBP计划，夫妻每人最多取六万免税买房，十五年内分期还回RRSP。可以和FHSA一起用，两个都用上首付更厚。取钱前确认资格和时间顺序。",
      "en": "First-time buyers can use the RRSP Home Buyers' Plan: up to $60,000 each per spouse, tax-free, repaid into the RRSP over 15 years. It can be combined with an FHSA for a bigger down payment. Confirm eligibility and timing before withdrawing.",
      "fr": "Les premiers acheteurs peuvent utiliser le RAP du REER : jusqu'à 60 000 $ par conjoint, libre d'impôt, remboursable au REER sur 15 ans. On peut le combiner avec le CELIAPP. Confirmez l'admissibilité et le calendrier avant de retirer."
    }
  },
  {
    "k": [
      "tfsa还是rrsp",
      "rrsp还是tfsa",
      "tfsa or rrsp",
      "celi ou reer"
    ],
    "a": {
      "zh": "收入不高、税率低时通常先TFSA；收入高、税率边际高时RRSP抵税更值钱。还要看有没有公司养老金、以后退休收入多少。免费分析里按您的税率排顺序。",
      "en": "With lower income and tax rate, TFSA usually comes first; with high income and a high marginal rate, the RRSP deduction is worth more. A workplace pension and expected retirement income also matter. The free analysis orders them by your tax rate.",
      "fr": "Avec un revenu et un taux d'imposition plus bas, le CELI vient habituellement d'abord; avec un revenu élevé, la déduction REER vaut plus. La pension d'employeur et le revenu de retraite prévu comptent aussi."
    }
  },
  {
    "k": [
      "resp",
      "教育储蓄",
      "reee",
      "education savings"
    ],
    "a": {
      "zh": "RESP是给孩子存教育钱的账户，联邦政府补贴供款的百分之二十，每年最多五百，终身最多七千二；魁省还有QESI补贴百分之十。孩子上大学取钱，补贴和收益按孩子低税率交税。越早开，补贴拿得越满。",
      "en": "An RESP saves for a child's education: the federal government adds 20 percent of contributions, up to $500 a year and $7,200 lifetime; Quebec adds another 10 percent through QESI. When the child attends post-secondary, grants and growth are taxed at the child's low rate. Opening early captures the full grants.",
      "fr": "Le REEE épargne pour les études d'un enfant : le fédéral ajoute 20 pour cent des cotisations, jusqu'à 500 $ par année et 7 200 $ à vie; le Québec ajoute 10 pour cent via l'IQEE. Aux études postsecondaires, subventions et croissance sont imposées au faible taux de l'enfant."
    }
  },
  {
    "k": [
      "resp不用",
      "孩子不上大学",
      "resp not used"
    ],
    "a": {
      "zh": "孩子不上大学，RESP供款本金可以免税取回，政府补贴要退回去，收益部分可以转进自己的RRSP，有额度的话。兄弟姐妹之间也能转。所以开RESP风险不大，补贴不拿白不拿。",
      "en": "If the child does not attend post-secondary, RESP contributions come back tax-free, grants are repaid, and earnings can move into your own RRSP if you have room. It can also transfer between siblings. So opening an RESP is low-risk; the grants are free money.",
      "fr": "Si l'enfant ne fait pas d'études postsecondaires, les cotisations REEE reviennent libres d'impôt, les subventions sont remboursées, et les gains peuvent aller dans votre REER si vous avez des droits. Le transfert entre frères et sœurs est aussi possible."
    }
  },
  {
    "k": [
      "cpp",
      "qpp",
      "养老金计划",
      "pension plan"
    ],
    "a": {
      "zh": "魁省工作交的是QPP，其他省是CPP，道理一样：工作时交费，退休按月领。领多少看交了多少年、交了多少。六十岁可以提前领但打折，七十岁领加成。魁省别套CPP的数字。",
      "en": "In Quebec you contribute to the QPP, elsewhere the CPP; same idea: contribute while working, receive monthly in retirement. The amount depends on years and earnings contributed. Starting at 60 reduces it, waiting to 70 increases it. In Quebec, do not use CPP figures.",
      "fr": "Au Québec, on cotise au RRQ (QPP), ailleurs au RPC (CPP); même principe : cotiser en travaillant, recevoir chaque mois à la retraite. Le montant dépend des années et des gains. Commencer à 60 ans réduit, attendre à 70 ans augmente."
    }
  },
  {
    "k": [
      "oas",
      "老年金",
      "gis",
      "sécurité de la vieillesse"
    ],
    "a": {
      "zh": "OAS是六十五岁开始的老年金，看在加拿大住满多少年，住满四十年拿全额。收入低的还有GIS补贴。收入太高OAS会被回收一部分，退休取钱顺序会影响这个，要提前规划。",
      "en": "OAS starts at 65 and depends on years lived in Canada; 40 years gives the full amount. Low-income seniors may also get GIS. High income claws back part of OAS, so the order of retirement withdrawals matters and should be planned ahead.",
      "fr": "La SV (OAS) commence à 65 ans et dépend des années vécues au Canada; 40 ans donnent le plein montant. Les aînés à faible revenu peuvent aussi recevoir le SRG. Un revenu élevé récupère une partie de la SV, d'où l'importance de planifier l'ordre des retraits."
    }
  },
  {
    "k": [
      "几岁退休",
      "何时领",
      "when to retire",
      "retirement age",
      "âge de la retraite"
    ],
    "a": {
      "zh": "几岁领养老金没有标准答案，看健康、工作、其他收入和税务。提前领每月少但领得久，推迟领每月多。免费分析可以把六十、六十五、七十三种情况算给您看。",
      "en": "There is no single best age to start pension benefits; it depends on health, work, other income and taxes. Starting early means less per month but more years; delaying means more per month. The free analysis can model starting at 60, 65 and 70 for you.",
      "fr": "Il n'y a pas d'âge unique idéal pour commencer les prestations; cela dépend de la santé, du travail, des autres revenus et des impôts. Commencer tôt donne moins par mois mais plus d'années; retarder donne plus par mois."
    }
  },
  {
    "k": [
      "固定利率",
      "浮动利率",
      "fixed or variable",
      "taux fixe",
      "taux variable"
    ],
    "a": {
      "zh": "固定利率还款额稳定，适合怕涨的人；浮动利率通常起步低，但会随央行变。选哪个看您预算余量和对利率的判断，续约时也可以换。老余可以帮您看房贷选择，具体利率以银行和经纪报价为准。",
      "en": "Fixed rates keep payments stable for those who fear increases; variable rates usually start lower but move with the central bank. The choice depends on your budget cushion and rate outlook, and you can switch at renewal. Laoyu can review mortgage options; exact rates depend on bank and broker quotes.",
      "fr": "Le taux fixe garde des paiements stables; le taux variable commence habituellement plus bas mais suit la banque centrale. Le choix dépend de votre marge budgétaire et des taux, et on peut changer au renouvellement. Les taux exacts dépendent des offres des banques et courtiers."
    }
  },
  {
    "k": [
      "提前还款",
      "房贷罚金",
      "prepay mortgage",
      "pénalité hypothécaire"
    ],
    "a": {
      "zh": "提前还房贷或中途解约，固定利率罚金可能很大，浮动通常三个月利息。每年多数银行允许免罚提前还一部分。动之前先让银行算罚金数字，再决定划不划算。",
      "en": "Breaking a fixed-rate mortgage early can carry a large penalty; variable is usually three months' interest. Most banks allow a penalty-free prepayment portion each year. Get the penalty figure from your bank first, then decide if it is worth it.",
      "fr": "Rompre une hypothèque à taux fixe avant terme peut coûter une grosse pénalité; le variable vaut habituellement trois mois d'intérêts. La plupart des banques permettent un remboursement anticipé annuel sans pénalité. Demandez d'abord le montant à votre banque."
    }
  },
  {
    "k": [
      "首付",
      "down payment",
      "mise de fonds"
    ],
    "a": {
      "zh": "首付低于房价百分之二十要买房贷违约保险，保费加进房贷。首付来源要能说明，存够九十天或有赠与信。FHSA和RRSP的HBP可以一起凑首付，预约可以帮您算凑法。",
      "en": "A down payment under 20 percent requires mortgage default insurance, with the premium added to the mortgage. The source of funds must be documented, seasoned 90 days or with a gift letter. FHSA plus the RRSP Home Buyers' Plan can combine for the down payment; book a chat to map it out.",
      "fr": "Une mise de fonds de moins de 20 pour cent exige une assurance prêt hypothécaire, prime ajoutée à l'hypothèque. La provenance des fonds doit être documentée, détenue 90 jours ou avec lettre de don. CELIAPP et RAP peuvent se combiner."
    }
  },
  {
    "k": [
      "年底税务",
      "12月31",
      "year end tax",
      "fin d'année fiscale"
    ],
    "a": {
      "zh": "十二月三十一号前要办的：开FHSA锁定今年额度、TFSA和RESP供款算今年的、卖亏损投资抵资本利得。RRSP供款可以到明年三月一号左右。年底前预约一次，把今年的额度别浪费了。",
      "en": "Before December 31: open an FHSA to lock this year's room, make TFSA and RESP contributions count for this year, and consider selling losing investments to offset capital gains. RRSP contributions can go to about March 1. Book before year-end so this year's room is not wasted.",
      "fr": "Avant le 31 décembre : ouvrez un CELIAPP pour conserver les droits de cette année, cotisez au CELI et au REEE pour cette année, et envisagez de vendre des placements en perte pour compenser des gains. Les cotisations REER peuvent aller jusqu'au 1er mars environ."
    }
  },
  {
    "k": [
      "rrsp截止",
      "rrsp deadline",
      "date limite reer"
    ],
    "a": {
      "zh": "RRSP供款截止一般是次年三月一号，之前存的可以算上一年的抵税。别拖到最后一周，银行和基金公司处理要时间。存多少抵多少，预约可以帮您算最划算的数。",
      "en": "The RRSP contribution deadline is usually March 1 of the following year; contributions before then can count for the prior tax year. Do not wait until the last week, as banks and fund companies need processing time. Book a chat to calculate the most worthwhile amount.",
      "fr": "La date limite REER est habituellement le 1er mars de l'année suivante; les cotisations avant comptent pour l'année d'imposition précédente. N'attendez pas la dernière semaine. Réservez un appel pour calculer le montant le plus avantageux."
    }
  },
  {
    "k": [
      "资本利得",
      "capital gain",
      "gain en capital"
    ],
    "a": {
      "zh": "普通账户卖投资赚的钱叫资本利得，一半算收入交税。亏损可以抵利得，没用完的亏损能往前结转。TFSA和RRSP里面买卖不产生资本利得税，这也是注册账户的好处。",
      "en": "Profit from selling investments in a non-registered account is a capital gain; half is taxed as income. Losses can offset gains and unused losses carry forward. Trading inside TFSA and RRSP creates no capital gains tax, one advantage of registered accounts.",
      "fr": "Le profit de vente dans un compte non enregistré est un gain en capital; la moitié est imposée comme revenu. Les pertes peuvent compenser les gains et sont reportables. Les transactions dans le CELI et le REER ne créent pas d'impôt sur le gain en capital."
    }
  },
  {
    "k": [
      "自雇",
      "self employed",
      "travailleur autonome"
    ],
    "a": {
      "zh": "自雇没有公司养老金和团体保险，退休和保障全靠自己安排，TFSA、RRSP、个人寿险和伤残险更重要。收入不稳定，备用金要留更多。预约可以按自雇情况做一份计划。",
      "en": "Self-employed people have no workplace pension or group insurance, so retirement and protection are entirely self-arranged; TFSA, RRSP, personal life and disability insurance matter more. With variable income, keep a larger emergency fund. Book a plan built for self-employment.",
      "fr": "Les travailleurs autonomes n'ont ni pension d'employeur ni assurance collective; retraite et protection reposent entièrement sur eux. CELI, REER, assurance vie et invalidité personnelles comptent davantage. Avec un revenu variable, gardez un plus gros fonds d'urgence."
    }
  },
  {
    "k": [
      "兼职",
      "primerica招募",
      "加入primerica",
      "join primerica",
      "part time",
      "temps partiel",
      "recrutement"
    ],
    "a": {
      "zh": "Primerica可以兼职做，自己安排时间，帮家庭做财务分析、卖寿险和基金，收入是佣金制，做多少拿多少，不保证收入。要考牌照，公司有培训。想了解适不适合您，留电话老余跟您聊聊真实情况。",
      "en": "You can do Primerica part-time on your own schedule, helping families with financial analysis, life insurance and mutual funds. Income is commission-based; you earn what you produce and income is not guaranteed. Licensing exams are required and training is provided. Leave your number and Laoyu will explain the reality honestly.",
      "fr": "On peut faire Primerica à temps partiel selon son horaire, en aidant les familles avec l'analyse financière, l'assurance vie et les fonds communs. Le revenu est à commission, sans garantie. Des examens de permis sont requis et une formation est offerte."
    }
  },
  {
    "k": [
      "招募赚钱",
      "能赚多少",
      "how much can i earn",
      "combien gagner"
    ],
    "a": {
      "zh": "做Primerica能赚多少看您投入时间和客户量，佣金制，没有底薪，不保证收入。有人当副业多一份收入，有人做成主业。老余会把费用、考试、时间投入都讲清楚，您再决定。",
      "en": "Earnings with Primerica depend on time invested and clients served; it is commission-based with no base salary and no guaranteed income. Some treat it as side income, others build it into a career. Laoyu will explain costs, exams and time commitment clearly before you decide.",
      "fr": "Les gains avec Primerica dépendent du temps investi et des clients; c'est à commission, sans salaire de base ni revenu garanti. Certains en font un revenu d'appoint, d'autres une carrière. Laoyu expliquera coûts, examens et temps requis avant votre décision."
    }
  },
  {
    "k": [
      "考牌照",
      "考试",
      "licensing exam",
      "examen de permis"
    ],
    "a": {
      "zh": "卖寿险要考寿险牌照，卖基金要考基金课程并注册，公司有培训和备考支持。考试费用和时间投入预约时老余会一项项告诉您，不会先收钱再说。",
      "en": "Selling life insurance requires a life licence; selling mutual funds requires a fund course and registration. Training and exam support are provided. Laoyu will itemize exam costs and time commitment when you book; nothing is charged upfront without explanation.",
      "fr": "Vendre de l'assurance vie exige un permis vie; vendre des fonds communs exige un cours sur les fonds et une inscription. Formation et soutien aux examens sont offerts. Laoyu détaillera coûts et temps requis lors de la réservation."
    }
  },
  {
    "k": [
      "预约流程",
      "怎么预约",
      "how to book",
      "comment réserver"
    ],
    "a": {
      "zh": "预约很简单：在下面留姓名和电话，老余亲自打给您约时间。第一次是免费财务分析，大约三十分钟到一小时，可以线上也可以见面。聊完您再决定要不要办任何产品，没有压力。",
      "en": "Booking is simple: leave your name and phone below and Laoyu will call you personally to set a time. The first meeting is a free financial needs analysis, about thirty minutes to an hour, online or in person. Afterwards you decide whether to buy anything, with no pressure.",
      "fr": "Réserver est simple : laissez votre nom et téléphone ci-dessous et Laoyu vous appellera personnellement. La première rencontre est une analyse financière gratuite de trente minutes à une heure, en ligne ou en personne, sans pression d'achat."
    }
  },
  {
    "k": [
      "预约收费",
      "免费吗",
      "is it free",
      "est-ce gratuit",
      "frais"
    ],
    "a": {
      "zh": "第一次财务分析免费，不收咨询费。以后如果您买保险或基金，老余从公司拿佣金，不另外向您收费。所有费用在签任何文件前都会讲清楚。",
      "en": "The first financial needs analysis is free, with no consultation fee. If you later buy insurance or funds, Laoyu is paid commission by the company, not charged to you separately. All costs are explained before you sign anything.",
      "fr": "La première analyse financière est gratuite, sans frais de consultation. Si vous achetez ensuite une assurance ou des fonds, Laoyu est payé à commission par la compagnie, sans frais séparés pour vous. Tous les coûts sont expliqués avant toute signature."
    }
  },
  {
    "k": [
      "准备材料",
      "带什么",
      "what to bring",
      "quoi apporter"
    ],
    "a": {
      "zh": "见面准备最近的工资单、现有保险和投资对账单、房贷余额，大概数字就行，不用很精确。没有也行，先聊目标和情况，数字以后再补。个人信息只用于给您做分析。",
      "en": "Bring a recent pay stub, existing insurance and investment statements, and your mortgage balance; rough numbers are fine. If you do not have them, we start with goals and situation and fill numbers later. Your information is used only for your analysis.",
      "fr": "Apportez un talon de paie récent, vos relevés d'assurance et de placement actuels et votre solde hypothécaire; des chiffres approximatifs suffisent. Sinon, on commence par vos objectifs. Vos renseignements servent uniquement à votre analyse."
    }
  },
  {
    "k": [
      "地址",
      "在哪里",
      "where are you",
      "adresse",
      "où êtes-vous"
    ],
    "a": {
      "zh": "老余在蒙特利尔南岸Brossard一带，服务大蒙特利尔地区，也可以线上见面，加拿大其他省份看牌照范围。预约后老余会跟您确认见面方式和地点。",
      "en": "Laoyu is based around Brossard on Montreal's South Shore, serves Greater Montreal, and also meets online; other provinces depend on licensing. After booking, Laoyu will confirm meeting format and location with you.",
      "fr": "Laoyu est basé du côté de Brossard, sur la Rive-Sud de Montréal, dessert le Grand Montréal et rencontre aussi en ligne; les autres provinces dépendent des permis. Après la réservation, il confirmera le format et le lieu."
    }
  },
  {
    "k": [
      "电话号码",
      "联系电话",
      "phone number",
      "numéro de téléphone",
      "联系方式"
    ],
    "a": {
      "zh": "老余的电话是四三八，九二七，五五八六。也可以在下面留您的电话，老余打给您。网站是rockyu.ca，邮箱hongjie.yu@rockyu.ca。",
      "en": "Laoyu's phone number is 438-927-5586. You can also leave your number below and he will call you. The website is rockyu.ca and email is hongjie.yu@rockyu.ca.",
      "fr": "Le numéro de Laoyu est le 438-927-5586. Vous pouvez aussi laisser votre numéro ci-dessous et il vous appellera. Le site est rockyu.ca et le courriel hongjie.yu@rockyu.ca."
    }
  },
  {
    "k": [
      "营业时间",
      "几点开门",
      "hours",
      "heures d'ouverture",
      "什么时候有空"
    ],
    "a": {
      "zh": "前台是预约制，没有固定门店时间。您留姓名电话，老余回电约一个双方方便的时间，晚上和周末也可以商量。AI前台本身二十四小时都在。",
      "en": "Meetings are by appointment; there are no fixed storefront hours. Leave your name and phone and Laoyu will call back to find a time that works, evenings and weekends included by arrangement. The AI front desk itself is available twenty-four hours.",
      "fr": "Les rencontres sont sur rendez-vous, sans heures fixes de bureau. Laissez votre nom et téléphone et Laoyu rappellera pour trouver un moment convenable, soirs et fins de semaine possibles. La réception IA est disponible vingt-quatre heures."
    }
  },
  {
    "k": [
      "公司介绍",
      "primerica是什么",
      "what is primerica",
      "c'est quoi primerica",
      "你们公司"
    ],
    "a": {
      "zh": "Primerica是北美上市公司，专门帮普通家庭做财务分析、定期寿险和共同基金，在加拿大有持牌子公司。老余是Primerica的独立代表，服务华人家庭为主，中英法都可以聊。",
      "en": "Primerica is a North American public company focused on helping everyday families with financial analysis, term life insurance and mutual funds, with licensed subsidiaries in Canada. Laoyu is an independent Primerica representative serving mainly Chinese families, in Chinese, English or French.",
      "fr": "Primerica est une société publique nord-américaine qui aide les familles ordinaires avec l'analyse financière, l'assurance vie temporaire et les fonds communs, avec des filiales autorisées au Canada. Laoyu est un représentant indépendant Primerica, surtout auprès des familles chinoises, en chinois, anglais ou français."
    }
  },
  {
    "k": [
      "老余是谁",
      "你是谁",
      "who is laoyu",
      "qui est laoyu",
      "介绍一下"
    ],
    "a": {
      "zh": "老余本名Hongjie Yu，在蒙特利尔做金融服务，寿险和基金都有牌照。先给家庭做免费财务分析，再按需要推荐保障和投资，不硬推。网站rockyu.ca有详细介绍。",
      "en": "Laoyu's full name is Hongjie Yu, a Montreal financial services representative licensed for both life insurance and mutual funds. He starts with a free financial needs analysis, then recommends protection and investing only as needed, without hard selling. Details are at rockyu.ca.",
      "fr": "Le nom complet de Laoyu est Hongjie Yu, représentant en services financiers à Montréal, autorisé en assurance vie et en fonds communs. Il commence par une analyse financière gratuite, puis recommande seulement selon les besoins, sans vente forcée. Détails sur rockyu.ca."
    }
  },
  {
    "k": [
      "牌照",
      "持牌",
      "licensed",
      "permis",
      "资质"
    ],
    "a": {
      "zh": "老余寿险和基金两条线都有牌照，可以合法出单。基金业务通过PFSL经销商，寿险通过Primerica人寿保险公司。签约前您可以要求看牌照信息，合规问题尽管问。",
      "en": "Laoyu is licensed for both life insurance and mutual funds and can legally place business. Fund business goes through the PFSL dealer and life insurance through Primerica Life Insurance Company of Canada. You may ask to see licence information before signing; compliance questions are welcome.",
      "fr": "Laoyu est autorisé en assurance vie et en fonds communs et peut légalement faire des affaires. Les fonds passent par le courtier PFSL et l'assurance vie par Primerica Life Insurance Company of Canada. Vous pouvez demander ses renseignements de permis avant de signer."
    }
  },
  {
    "k": [
      "保证收益",
      "稳赚",
      "guaranteed return",
      "rendement garanti",
      "保本"
    ],
    "a": {
      "zh": "投资不保证收益，也没有稳赚的产品，谁承诺保本高收益都要警惕。基金长期有机会跑赢通胀，但短期会跌。老余只讲真实情况，风险和费用都摆在前面。",
      "en": "Investments do not guarantee returns and there is no sure-profit product; beware anyone promising high guaranteed returns. Funds have a chance to beat inflation over the long term but fall in the short term. Laoyu states risks and fees upfront.",
      "fr": "Les placements ne garantissent aucun rendement et il n'existe pas de produit à profit assuré; méfiez-vous des promesses de rendements élevés garantis. Les fonds peuvent battre l'inflation à long terme mais baissent à court terme."
    }
  },
  {
    "k": [
      "隐私",
      "个人信息",
      "privacy",
      "vie privée",
      "保密"
    ],
    "a": {
      "zh": "您留的姓名电话只用来联系您预约，不会卖给别人。财务分析里谈到的收入资产也保密。正式办业务时按公司和监管要求保管文件，您有权问数据怎么存。",
      "en": "Your name and phone are used only to contact you about booking and are never sold. Income and asset details from the analysis stay confidential. Formal business files are kept under company and regulatory rules, and you may ask how data is stored.",
      "fr": "Votre nom et téléphone servent uniquement à vous contacter pour la réservation et ne sont jamais vendus. Les détails de revenu et d'actif restent confidentiels. Les dossiers formels suivent les règles de la compagnie et des régulateurs."
    }
  },
  {
    "k": [
      "中文服务",
      "说中文吗",
      "chinese service",
      "service en chinois",
      "语言"
    ],
    "a": {
      "zh": "老余中英法三语都可以服务，中文是母语，英文法文办业务没问题。您用哪种语言舒服就用哪种，前台页面右上角也能切换。",
      "en": "Laoyu serves clients in Chinese, English and French; Chinese is his first language and business in English or French is no problem. Use whichever language you prefer; the front desk page can also switch at the top.",
      "fr": "Laoyu sert ses clients en chinois, anglais et français; le chinois est sa langue maternelle et les affaires en anglais ou français ne posent aucun problème. Utilisez la langue qui vous convient; la page peut aussi changer en haut."
    }
  },
  {
    "k": [
      "债务",
      "还债",
      "信用卡债",
      "debt",
      "dette"
    ],
    "a": {
      "zh": "高利息信用卡债通常先还，利息比投资收益高得多。还债顺序、房贷和投资怎么平衡，免费分析里一起排。先把高息债清掉，现金流就松了。",
      "en": "High-interest credit card debt usually comes first; its interest far exceeds investment returns. The free analysis orders debt repayment, mortgage and investing together. Clearing high-interest debt first loosens your cash flow.",
      "fr": "La dette de carte de crédit à intérêt élevé vient habituellement d'abord; son intérêt dépasse largement les rendements de placement. L'analyse gratuite ordonne remboursement, hypothèque et placement ensemble."
    }
  },
  {
    "k": [
      "备用金",
      "紧急基金",
      "emergency fund",
      "fonds d'urgence"
    ],
    "a": {
      "zh": "备用金一般留三到六个月生活费，放能随时取的账户，别拿去投资。工作不稳定或自雇的留更多。备用金够了，再谈长期投资，心里不慌。",
      "en": "Keep three to six months of living expenses as an emergency fund in an account you can access anytime; do not invest it. Keep more if work is unstable or you are self-employed. With that cushion in place, long-term investing feels calmer.",
      "fr": "Gardez trois à six mois de dépenses dans un fonds d'urgence accessible en tout temps; ne l'investissez pas. Gardez davantage si le travail est instable ou autonome. Avec ce coussin, l'investissement à long terme est plus serein."
    }
  },
  {
    "k": [
      "遗嘱",
      "遗产",
      "will",
      "testament",
      "succession"
    ],
    "a": {
      "zh": "遗嘱和遗产规划要找公证人或律师办，魁省规则和别的省不同。保险受益人指定对了，理赔不进遗产、直接给家人，这块老余可以帮您核对。两边配合，家人少麻烦。",
      "en": "Wills and estate planning belong with a notary or lawyer; Quebec rules differ from other provinces. Correct insurance beneficiary designations pay family directly outside the estate, and Laoyu can help check those. Coordinating both spares your family trouble.",
      "fr": "Les testaments et la planification successorale relèvent d'un notaire ou d'un avocat; les règles du Québec diffèrent des autres provinces. Une bonne désignation de bénéficiaire paie la famille directement hors succession, et Laoyu peut la vérifier."
    }
  },
  {
    "k": [
      "定期寿险",
      "term life",
      "assurance temporaire"
    ],
    "a": {
      "zh": "定期寿险保十年、二十年或到六十五岁，保费便宜保额高，适合有房贷有孩子的阶段。到期可以续或转换，细节看合同。多数家庭的保障主力就是它。",
      "en": "Term life insurance covers ten or twenty years, or to age 65, with low premiums and high coverage for the mortgage-and-kids stage. It can be renewed or converted at term end depending on the contract. It is the main protection for most families.",
      "fr": "L'assurance vie temporaire couvre dix ou vingt ans, ou jusqu'à 65 ans, avec des primes basses et une couverture élevée pour l'étape hypothèque et enfants. Elle peut être renouvelée ou convertie selon le contrat."
    }
  },
  {
    "k": [
      "终身寿险",
      "whole life",
      "assurance permanente",
      "万能寿险"
    ],
    "a": {
      "zh": "终身寿险保一辈子，有现金价值，保费贵很多，适合有遗产规划或终身保障需求的人。预算有限先把定期保额做足，别因为终身贵而保额买不够。",
      "en": "Whole life insurance lasts for life and builds cash value, but premiums are much higher; it suits estate planning or lifelong coverage needs. On a limited budget, get enough term coverage first rather than too little whole life because it is expensive.",
      "fr": "L'assurance vie permanente dure toute la vie et accumule une valeur de rachat, mais les primes sont beaucoup plus élevées; elle convient à la planification successorale. Avec un budget limité, assurez d'abord un montant temporaire suffisant."
    }
  },
  {
    "k": [
      "寿险",
      "保险",
      "人寿",
      "life insurance",
      "assurance vie"
    ],
    "a": {
      "zh": "寿险主要是保障家人收入。定期寿险便宜、保额高，适合有房贷有孩子的家庭。想知道您家需要多少保额，可以约一次免费财务分析，我帮您算。",
      "en": "Life insurance mainly protects your family income. Term insurance is affordable with high coverage, good for families with a mortgage and kids. Book a free financial needs analysis and we can calculate how much coverage you need.",
      "fr": "L'assurance vie protège surtout le revenu de votre famille. L'assurance temporaire est abordable avec une couverture élevée, idéale pour les familles avec hypothèque et enfants. Réservez une analyse financière gratuite pour calculer le montant qu'il vous faut."
    }
  },
  {
    "k": [
      "基金",
      "投资",
      "共同基金",
      "股票",
      "mutual fund",
      "invest",
      "fonds commun",
      "placement"
    ],
    "a": {
      "zh": "共同基金适合长期投资，分散风险。先看您的目标和能承受的波动，再选合适的基金。投资有风险，不保证收益。想细聊可以预约免费分析。",
      "en": "Mutual funds suit long-term investing and spread risk. We first look at your goals and risk tolerance, then choose suitable funds. Investing involves risk and returns are not guaranteed. Book a free analysis to talk it through.",
      "fr": "Les fonds communs conviennent à l'investissement à long terme et répartissent le risque. On regarde d'abord vos objectifs et votre tolérance au risque, puis on choisit les fonds appropriés. Tout placement comporte des risques et les rendements ne sont pas garantis."
    }
  },
  {
    "k": [
      "fhsa",
      "首次购房",
      "买房",
      "first home",
      "celiapp",
      "première propriété"
    ],
    "a": {
      "zh": "FHSA是首次购房储蓄账户，每年额度八千，终身四万。十二月三十一日前开户，能锁定今年额度。供款能抵税，合格买房提款免税。",
      "en": "The FHSA is a first-home savings account: $8,000 of room per year, $40,000 lifetime. Open one before December 31 to lock in this year's room. Contributions are tax-deductible and qualifying withdrawals are tax-free.",
      "fr": "Le CELIAPP (FHSA) est un compte d'épargne pour une première propriété : 8 000 $ de droits par année, 40 000 $ à vie. Ouvrez-le avant le 31 décembre pour conserver les droits de cette année. Les cotisations sont déductibles et les retraits admissibles sont libres d'impôt."
    }
  },
  {
    "k": [
      "tfsa",
      "免税",
      "tax-free",
      "celi"
    ],
    "a": {
      "zh": "TFSA是免税储蓄账户，里面赚钱不用交税，取钱也不交税。额度每年新增，没用完能结转。适合放长期投资。",
      "en": "A TFSA is a tax-free savings account: growth inside is not taxed and withdrawals are tax-free. New room is added every year and unused room carries forward. Good for long-term investing.",
      "fr": "Le CELI est un compte d'épargne libre d'impôt : la croissance n'est pas imposée et les retraits sont libres d'impôt. De nouveaux droits s'ajoutent chaque année et les droits inutilisés sont reportés."
    }
  },
  {
    "k": [
      "rrsp",
      "退休",
      "retirement",
      "reer",
      "retraite"
    ],
    "a": {
      "zh": "RRSP是退休储蓄，供款抵税，退休取钱时交税。TFSA和RRSP哪个先放，要看您现在的收入和税率，免费分析里能帮您排顺序。",
      "en": "An RRSP is retirement savings: contributions reduce your tax now, withdrawals in retirement are taxed. Whether TFSA or RRSP comes first depends on your income and tax rate; a free analysis can sort out the order for you.",
      "fr": "Le REER sert à l'épargne-retraite : les cotisations réduisent votre impôt maintenant, les retraits à la retraite sont imposés. CELI ou REER en premier? Cela dépend de votre revenu et de votre taux d'imposition."
    }
  },
  {
    "k": [
      "预约",
      "fna",
      "分析",
      "见面",
      "咨询",
      "book",
      "appointment",
      "réserver",
      "rendez-vous"
    ],
    "a": {
      "zh": "好的，我帮您预约免费财务分析。请在下面留下姓名和电话，老余会亲自联系您。",
      "en": "Sure, let me book a free financial needs analysis for you. Please leave your name and phone number below, and Laoyu will contact you personally.",
      "fr": "Bien sûr, je vous réserve une analyse financière gratuite. Laissez votre nom et votre numéro de téléphone ci-dessous, et Laoyu vous contactera personnellement."
    }
  },
  {
    "k": [
      "房贷",
      "mortgage",
      "续约",
      "hypothèque",
      "renouvellement"
    ],
    "a": {
      "zh": "房贷续约前建议提前比较利率和条款，别直接签银行寄来的续约信。想看选择可以预约聊聊。",
      "en": "Before renewing your mortgage, compare rates and terms early; do not just sign the renewal letter your bank sends. Book a chat if you would like to see your options.",
      "fr": "Avant de renouveler votre hypothèque, comparez les taux et les conditions à l'avance; ne signez pas simplement la lettre de renouvellement de votre banque. Réservez un appel pour voir vos options."
    }
  },
  {
    "k": [
      "你好",
      "您好",
      "hello",
      " hi ",
      "bonjour",
      "salut"
    ],
    "a": {
      "zh": "您好，我是老余的AI前台。想了解寿险、基金、FHSA，还是预约免费财务分析？",
      "en": "Hello, I am Laoyu's AI front desk. Would you like to learn about life insurance, mutual funds, FHSA, or book a free financial needs analysis?",
      "fr": "Bonjour, je suis la réception IA de Laoyu. Voulez-vous des renseignements sur l'assurance vie, les fonds communs, le CELIAPP (FHSA), ou réserver une analyse financière gratuite?"
    }
  },
  {
    "k": [
      "谢谢",
      "再见",
      "拜拜",
      "thank",
      "bye",
      "merci",
      "au revoir"
    ],
    "a": {
      "zh": "不客气，有需要随时回来，或留下电话老余联系您。",
      "en": "You are welcome. Come back anytime, or leave your number and Laoyu will contact you.",
      "fr": "Avec plaisir. Revenez quand vous voulez, ou laissez votre numéro et Laoyu vous contactera."
    }
  }
];

const FALLBACK = {
  zh: '这个问题我先记下。您可以问我寿险、基金、FHSA、TFSA，或者直接说预约，我帮您留电话给老余。',
  en: 'I have noted that question. You can ask me about life insurance, mutual funds, FHSA or TFSA, or just say book and I will leave your number for Laoyu.',
  fr: "J'ai noté votre question. Vous pouvez me demander l'assurance vie, les fonds communs, le CELIAPP ou le CELI, ou simplement dire réserver et je laisserai votre numéro à Laoyu.",
};

function normLang(lang) {
  return ['zh', 'en', 'fr'].includes(lang) ? lang : 'zh';
}

function answer(text, lang) {
  const l = normLang(lang);
  const t = (text || '').toLowerCase();
  for (const r of rules) if (r.k.some((k) => t.includes(k))) return r.a[l];
  return FALLBACK[l];
}

function leadSubject(lead) {
  return `AI语音前台预约 / Front desk booking: ${lead.name}`;
}
function leadText(lead) {
  return [
    '老余 AI 语音前台新预约 / New front-desk booking / Nouvelle réservation',
    '',
    `姓名 / Name / Nom: ${lead.name}`,
    `电话 / Phone / Téléphone: ${lead.phone}`,
    `备注 / Note: ${lead.note || '(无 / none / aucune)'}`,
    `语言 / Lang: ${lead.lang}`,
    `时间 / Time: ${lead.at}`,
    '来源 / Source: https://frontdesk.rockyu.ca/',
  ].join('\n');
}
function mailtoLink(lead) {
  return `mailto:${LEAD_TO}?subject=${encodeURIComponent(leadSubject(lead))}&body=${encodeURIComponent(leadText(lead))}`;
}

// 优先 Cloudflare send_email 绑定发邮件（免费）；失败返回 emailed:false，页面走 mailto 兜底
async function sendLeadEmail(env, lead) {
  if (!env || !env.SEND_EMAIL) return { emailed: false, reason: 'no-binding' };
  const subject = leadSubject(lead);
  const text = leadText(lead);
  // 新版对象式 API
  try {
    await env.SEND_EMAIL.send({
      from: { email: LEAD_FROM, name: 'Laoyu AI Front Desk' },
      to: LEAD_TO,
      subject,
      text,
    });
    return { emailed: true, method: 'send_email-object' };
  } catch (e1) {
    // 旧版 EmailMessage 原始 MIME
    try {
      const { EmailMessage } = await import('cloudflare:email');
      const raw = [
        `From: Laoyu AI Front Desk <${LEAD_FROM}>`,
        `To: ${LEAD_TO}`,
        `Subject: ${subject}`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=utf-8',
        '',
        text,
      ].join('\r\n');
      await env.SEND_EMAIL.send(new EmailMessage(LEAD_FROM, LEAD_TO, raw));
      return { emailed: true, method: 'send_email-mime' };
    } catch (e2) {
      return { emailed: false, reason: String((e2 && e2.message) || e1 || 'send-failed') };
    }
  }
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname === '/og.svg') {
      return new Response(OG, { headers: { 'content-type': 'image/svg+xml' } });
    }
    if (u.pathname === '/api/ask' && req.method === 'POST') {
      const b = await req.json().catch(() => ({}));
      return Response.json({ answer: answer(b.text, b.lang), lang: normLang(b.lang) });
    }
    if (u.pathname === '/api/lead' && req.method === 'POST') {
      const b = await req.json().catch(() => ({}));
      const lead = {
        name: String(b.name || '').trim().slice(0, 100),
        phone: String(b.phone || '').trim().slice(0, 50),
        note: String(b.note || '').trim().slice(0, 500),
        lang: normLang(b.lang),
        at: new Date().toISOString(),
      };
      if (!lead.name || !lead.phone) {
        return Response.json({ ok: false, error: 'name and phone required' }, { status: 400 });
      }
      const result = await sendLeadEmail(env, lead);
      return Response.json({
        ok: true,
        emailed: result.emailed,
        method: result.method || null,
        // 发不出去时给 mailto 兜底，访客点一下用自己邮箱发到 yhjnk2019@gmail.com
        mailto: result.emailed ? null : mailtoLink(lead),
      });
    }
    return new Response(PAGE, { headers: { 'content-type': 'text/html;charset=utf-8' } });
  },
};
