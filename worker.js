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
    foot:'语音用浏览器免费识别与合成（男声优先）。投资有风险，不构成投资建议。'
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
    foot:'Voice uses free browser speech recognition and synthesis (male voice preferred). Investing involves risk; this is not investment advice.'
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
    foot:'La voix utilise la reconnaissance et la synthèse gratuites du navigateur (voix masculine en priorité). Tout placement comporte des risques; ceci ne constitue pas un conseil en placement.'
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
    k: ['寿险', '保险', '人寿', 'life insurance', 'term insurance', 'assurance vie', 'assurance-vie'],
    a: {
      zh: '寿险主要是保障家人收入。定期寿险便宜、保额高，适合有房贷有孩子的家庭。想知道您家需要多少保额，可以约一次免费财务分析，我帮您算。',
      en: 'Life insurance mainly protects your family income. Term insurance is affordable with high coverage, good for families with a mortgage and kids. Book a free financial needs analysis and we can calculate how much coverage you need.',
      fr: "L'assurance vie protège surtout le revenu de votre famille. L'assurance temporaire est abordable avec une couverture élevée, idéale pour les familles avec hypothèque et enfants. Réservez une analyse financière gratuite pour calculer le montant qu'il vous faut.",
    },
  },
  {
    k: ['基金', '投资', '共同基金', '股票', 'mutual fund', 'invest', 'fonds commun', 'placement'],
    a: {
      zh: '共同基金适合长期投资，分散风险。先看您的目标和能承受的波动，再选合适的基金。投资有风险，不保证收益。想细聊可以预约免费分析。',
      en: 'Mutual funds suit long-term investing and spread risk. We first look at your goals and risk tolerance, then choose suitable funds. Investing involves risk and returns are not guaranteed. Book a free analysis to talk it through.',
      fr: "Les fonds communs conviennent à l'investissement à long terme et répartissent le risque. On regarde d'abord vos objectifs et votre tolérance au risque, puis on choisit les fonds appropriés. Tout placement comporte des risques et les rendements ne sont pas garantis. Réservez une analyse gratuite pour en discuter.",
    },
  },
  {
    k: ['fhsa', '首次购房', '买房', 'first home', 'celiapp', 'première propriété', 'premier achat'],
    a: {
      zh: 'FHSA是首次购房储蓄账户，每年额度八千，终身四万。十二月三十一日前开户，能锁定今年额度。供款能抵税，合格买房提款免税。',
      en: 'The FHSA is a first-home savings account: $8,000 of room per year, $40,000 lifetime. Open one before December 31 to lock in this year\'s room. Contributions are tax-deductible and qualifying withdrawals are tax-free.',
      fr: "Le CELIAPP (FHSA) est un compte d'épargne pour une première propriété : 8 000 $ de droits par année, 40 000 $ à vie. Ouvrez-le avant le 31 décembre pour conserver les droits de cette année. Les cotisations sont déductibles et les retraits admissibles sont libres d'impôt.",
    },
  },
  {
    k: ['tfsa', '免税', 'tax-free', 'celi', 'libre d\'impôt'],
    a: {
      zh: 'TFSA是免税储蓄账户，里面赚钱不用交税，取钱也不交税。额度每年新增，没用完能结转。适合放长期投资。',
      en: 'A TFSA is a tax-free savings account: growth inside is not taxed and withdrawals are tax-free. New room is added every year and unused room carries forward. Good for long-term investing.',
      fr: "Le CELI est un compte d'épargne libre d'impôt : la croissance n'est pas imposée et les retraits sont libres d'impôt. De nouveaux droits s'ajoutent chaque année et les droits inutilisés sont reportés. Idéal pour l'investissement à long terme.",
    },
  },
  {
    k: ['rrsp', '退休', 'retirement', 'reer', 'retraite'],
    a: {
      zh: 'RRSP是退休储蓄，供款抵税，退休取钱时交税。TFSA和RRSP哪个先放，要看您现在的收入和税率，免费分析里能帮您排顺序。',
      en: 'An RRSP is retirement savings: contributions reduce your tax now, withdrawals in retirement are taxed. Whether TFSA or RRSP comes first depends on your income and tax rate; a free analysis can sort out the order for you.',
      fr: "Le REER sert à l'épargne-retraite : les cotisations réduisent votre impôt maintenant, les retraits à la retraite sont imposés. CELI ou REER en premier? Cela dépend de votre revenu et de votre taux d'imposition; une analyse gratuite peut établir l'ordre pour vous.",
    },
  },
  {
    k: ['预约', 'fna', '分析', '见面', '咨询', 'book', 'appointment', 'réserver', 'rendez-vous', 'analyse'],
    a: {
      zh: '好的，我帮您预约免费财务分析。请在下面留下姓名和电话，老余会亲自联系您。',
      en: 'Sure, let me book a free financial needs analysis for you. Please leave your name and phone number below, and Laoyu will contact you personally.',
      fr: 'Bien sûr, je vous réserve une analyse financière gratuite. Laissez votre nom et votre numéro de téléphone ci-dessous, et Laoyu vous contactera personnellement.',
    },
  },
  {
    k: ['房贷', 'mortgage', '续约', 'hypothèque', 'renouvellement'],
    a: {
      zh: '房贷续约前建议提前比较利率和条款，别直接签银行寄来的续约信。想看选择可以预约聊聊。',
      en: 'Before renewing your mortgage, compare rates and terms early; do not just sign the renewal letter your bank sends. Book a chat if you would like to see your options.',
      fr: "Avant de renouveler votre hypothèque, comparez les taux et les conditions à l'avance; ne signez pas simplement la lettre de renouvellement de votre banque. Réservez un appel pour voir vos options.",
    },
  },
  {
    k: ['你好', '您好', 'hello', 'hi', 'bonjour', 'salut'],
    a: {
      zh: '您好，我是老余的AI前台。想了解寿险、基金、FHSA，还是预约免费财务分析？',
      en: 'Hello, I am Laoyu\'s AI front desk. Would you like to learn about life insurance, mutual funds, FHSA, or book a free financial needs analysis?',
      fr: "Bonjour, je suis la réception IA de Laoyu. Voulez-vous des renseignements sur l'assurance vie, les fonds communs, le CELIAPP (FHSA), ou réserver une analyse financière gratuite?",
    },
  },
  {
    k: ['谢谢', '再见', '拜拜', 'thank', 'bye', 'merci', 'au revoir'],
    a: {
      zh: '不客气，祝您圣诞快乐。有需要随时回来，或留下电话老余联系您。',
      en: 'You are welcome, and Merry Christmas. Come back anytime, or leave your number and Laoyu will contact you.',
      fr: 'Avec plaisir, et joyeux Noël. Revenez quand vous voulez, ou laissez votre numéro et Laoyu vous contactera.',
    },
  },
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
