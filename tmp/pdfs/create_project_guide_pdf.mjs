import { writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const htmlPath = path.join(root, "tmp", "pdfs", "ora-project-guide.html");
const pdfPath = path.join(root, "output", "pdf", "ora-project-guide-ar.pdf");
const screenshotPath = path.join(root, "tmp", "pdfs", "ora-project-guide-preview.png");
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const sections = [
  {
    title: "الفكرة العامة",
    body: `
      <p>المشروع Backend بسيط لفكرة Analytics. عندك Users بيتسجلوا، وعندك Income Events بتتضاف للمستخدمين. بعد كل عملية، النظام بيبعت Job في Queue علشان Worker يحسب Snapshot للارقام بدل ما المستخدم يستنى الحسابات التقيلة في نفس request.</p>
      <p>يعني ببساطة: API يستقبل الطلب بسرعة، DB تحفظ الداتا، Queue تسجل مهمة، Worker يشتغل في الخلفية، وRedis يساعد في الكاش والـ queues.</p>
    `,
  },
  {
    title: "الخريطة السريعة للمشروع",
    body: `
      <table>
        <tr><th>المكان</th><th>بيعمل ايه</th></tr>
        <tr><td>src/app.ts</td><td>تعريف Express app والroutes.</td></tr>
        <tr><td>src/server.ts</td><td>يفتح اتصال DB وRedis ثم يشغل السيرفر.</td></tr>
        <tr><td>src/controllers</td><td>يستقبل request ويرجع response.</td></tr>
        <tr><td>src/services</td><td>business logic: create user, income, analytics, reports.</td></tr>
        <tr><td>src/queues</td><td>تعريف BullMQ queues واضافة jobs.</td></tr>
        <tr><td>src/workers</td><td>عمليات الخلفية: analytics worker وreports worker.</td></tr>
        <tr><td>prisma/schema.prisma</td><td>شكل جداول Postgres والindexes.</td></tr>
      </table>
    `,
  },
  {
    title: "المكتبات بتعمل ايه",
    body: `
      <table>
        <tr><th>Library</th><th>دورها</th></tr>
        <tr><td>express</td><td>HTTP server والroutes.</td></tr>
        <tr><td>zod</td><td>validation للbody والparams.</td></tr>
        <tr><td>prisma + @prisma/adapter-pg + pg</td><td>التعامل مع Postgres بشكل typed.</td></tr>
        <tr><td>redis</td><td>Redis client للكاش.</td></tr>
        <tr><td>bullmq</td><td>Queue system فوق Redis للjobs والworkers.</td></tr>
        <tr><td>pdfkit</td><td>توليد ملفات PDF للتقارير.</td></tr>
        <tr><td>dotenv</td><td>قراءة .env.</td></tr>
        <tr><td>tsx + nodemon</td><td>تشغيل TypeScript في التطوير مع auto restart.</td></tr>
      </table>
    `,
  },
  {
    title: "الداتابيز: الجداول المهمة",
    body: `
      <p><b>User</b>: فيه id, email, name, createdAt. معمول unique على email وindex على createdAt.</p>
      <p><b>IncomeEvent</b>: كل دخل مرتبط بمستخدم. فيه amount, currency, source, createdAt. معمول indexes على userId وcreatedAt.</p>
      <p><b>AnalyticsSnapshot</b>: بيخزن نتائج جاهزة زي summary وhourly registrations وincome tiers. فيه unique على type + periodStart + periodEnd عشان كل snapshot لنفس اليوم والنوع يبقى واحد فقط.</p>
      <p><b>Report</b>: طلب تقرير PDF. status يبدأ PENDING ثم PROCESSING ثم COMPLETED أو FAILED.</p>
    `,
  },
  {
    title: "Flow 1: لما User يتسجل",
    body: `
      <div class="flow">
        <span>POST /api/users</span>
        <span>Controller validates with Zod</span>
        <span>UserService creates User in DB</span>
        <span>addUserAnalyticJob</span>
        <span>Analytics Queue in Redis</span>
        <span>Analytics Worker</span>
        <span>Update hourly + summary snapshots</span>
      </div>
      <p>المستخدم بياخد response بعد ما user يتسجل والjob يتضاف. الحسابات نفسها بتحصل في worker في الخلفية.</p>
    `,
  },
  {
    title: "Flow 2: لما Income Event يتضاف",
    body: `
      <div class="flow">
        <span>POST /api/income-events</span>
        <span>Validate userId, amount, currency</span>
        <span>Check user exists</span>
        <span>Create IncomeEvent</span>
        <span>Add INCOME_RECORDED job</span>
        <span>Worker refreshes summary + income tiers</span>
      </div>
      <p>هنا مفيش N+1. فيه query للتأكد من المستخدم، وبعدها create للincome event، وبعدها job واحد.</p>
    `,
  },
  {
    title: "ايه هي Queue؟",
    body: `
      <p>Queue معناها طابور شغل. بدل ما تعمل كل حاجة جوه request، بتحط task صغيرة في Redis. Worker ياخدها وينفذها.</p>
      <p>الفايدة: الAPI يفضل سريع، والشغل التقيل يبقى في الخلفية، ولو job فشل BullMQ يعيده حسب attempts/backoff.</p>
      <p>في المشروع عندك queue اسمها analytics وqueue اسمها reports.</p>
    `,
  },
  {
    title: "ايه هو Worker؟",
    body: `
      <p>Worker هو process منفصل شغال جنب السيرفر. بيستنى jobs من queue وينفذها.</p>
      <p><b>analytics.worker.ts</b> بيحسب snapshots لما user أو income يتضاف.</p>
      <p><b>reports.worker.ts</b> بيقرأ snapshots المطلوبة، يولد PDF، ويحدث status بتاع report.</p>
      <p>عشان تشغل الكل في dev: npm run dev:all. ده بيشغل server + analytics worker + report worker.</p>
    `,
  },
  {
    title: "Flow 3: تقرير PDF",
    body: `
      <div class="flow">
        <span>POST /api/reports</span>
        <span>Create Report as PENDING</span>
        <span>Add REPORT_REQUESTED job</span>
        <span>Report Worker sets PROCESSING</span>
        <span>Reads 3 snapshots</span>
        <span>Generates PDF with PDFKit</span>
        <span>Sets COMPLETED + fileKey</span>
      </div>
      <p>لو snapshots ناقصة، report بيتحول FAILED برسالة فيها الانواع الناقصة.</p>
    `,
  },
  {
    title: "Redis في المشروع",
    body: `
      <p>Redis له دورين هنا:</p>
      <p><b>1. BullMQ storage</b>: BullMQ بيخزن jobs وحالتها في Redis بمفاتيح زي bull:analytics وbull:reports.</p>
      <p><b>2. API cache</b>: endpoints زي report والanalytics بتتخزن مؤقتا بمفاتيح زي report:id وanalytics:latest:summary.</p>
      <p>لما cache يبقى موجود: HIT. لما مش موجود: MISS ثم السيرفر يجيب من DB ويعمل SET.</p>
    `,
  },
  {
    title: "مشكلة stale cache اللي اتصلحت",
    body: `
      <p>المشكلة كانت: user يطلب report وهو PENDING، فيتخزن PENDING في cache. بعد كده worker يحوله COMPLETED في DB، لكن cache يفضل قديم لحد TTL.</p>
      <p>الحل: بعد كل status update في reports worker نمسح key بتاع report من Redis. كده الطلب اللي بعده يقرأ الجديد من DB ويعمل cache fresh.</p>
      <p>الحالات: PROCESSING وCOMPLETED وFAILED.</p>
    `,
  },
  {
    title: "Performance وN+1 وRace Conditions",
    body: `
      <p><b>N+1:</b> مفيش N+1 واضح حاليا. report read بيعمل query للreport وquery واحدة للsnapshots.</p>
      <p><b>Indexes:</b> الكويريز الاساسية بتستخدم indexes: report primary key، snapshot type/updatedAt، وcreatedAt في User وIncomeEvent.</p>
      <p><b>نقطة performance مستقبلية:</b> analytics refresh بيعيد حساب يوم كامل بعد كل event. ده مقبول للداتا الصغيرة، لكن مع load كبير الافضل batching أو incremental counters.</p>
      <p><b>Race condition:</b> مع Worker واحد الخطر قليل. لو شغلت كذا analytics worker، jobs لنفس اليوم ممكن تعمل upsert لنفس snapshot بالتوازي. النتيجة غالبا صحيحة لان كل job بيعيد الحساب من DB، لكنها مكلفة وممكن تزود ضغط DB.</p>
    `,
  },
  {
    title: "ازاي تشرح المشروع في سؤال شفوي",
    body: `
      <p>قول: المشروع Express API معمول بـ TypeScript. بيستخدم Prisma مع Postgres لحفظ المستخدمين والدخل والتقارير. لما يحصل event مهم بنحط job في BullMQ، وBullMQ بيستخدم Redis. Workers منفصلة بتقرأ jobs وتحدث analytics snapshots أو تولد PDF reports. Redis كمان مستخدم كcache للread endpoints عشان نقلل queries. وأي update يغير report status بيمسح cache عشان مفيش stale data.</p>
    `,
  },
  {
    title: "أسئلة متوقعة وإجابات قصيرة",
    body: `
      <table>
        <tr><th>السؤال</th><th>الإجابة</th></tr>
        <tr><td>ليه استخدمنا Queue؟</td><td>عشان نفصل الشغل التقيل عن request ونخلي API سريع.</td></tr>
        <tr><td>Redis بيعمل ايه؟</td><td>بيخزن BullMQ jobs وبيخزن cache مؤقت للAPI responses.</td></tr>
        <tr><td>Worker يعني ايه؟</td><td>process بياخد jobs من queue وينفذها في الخلفية.</td></tr>
        <tr><td>ازاي منمنع stale cache؟</td><td>نمسح cache key بعد أي DB update يغير الداتا المتكاشة.</td></tr>
        <tr><td>فيه N+1؟</td><td>لا، مفيش loops بتعمل query لكل item حاليا.</td></tr>
        <tr><td>ايه أكبر تحسين مستقبلي؟</td><td>نخلي analytics incremental أو batched بدل scan اليوم كله مع كل event.</td></tr>
      </table>
    `,
  },
];

const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>ORA Project Guide</title>
  <style>
    @page { size: A4; margin: 17mm 15mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Arial, Tahoma, "Segoe UI", sans-serif;
      color: #172033;
      background: #ffffff;
      direction: rtl;
      line-height: 1.75;
      font-size: 13.5px;
    }
    .cover {
      min-height: 235mm;
      display: flex;
      flex-direction: column;
      justify-content: center;
      border: 2px solid #172033;
      padding: 34px;
      page-break-after: always;
    }
    .cover h1 {
      margin: 0 0 14px;
      font-size: 35px;
      line-height: 1.25;
      color: #0f172a;
    }
    .cover p {
      max-width: 620px;
      margin: 8px 0;
      font-size: 17px;
    }
    .badge {
      display: inline-block;
      width: fit-content;
      border: 1px solid #49617f;
      padding: 5px 11px;
      border-radius: 6px;
      margin-bottom: 18px;
      color: #31435c;
      font-weight: 700;
    }
    section {
      page-break-inside: avoid;
      margin: 0 0 17px;
      padding: 14px 16px 16px;
      border: 1px solid #d8dee8;
      border-radius: 8px;
      background: #fbfcfe;
    }
    h2 {
      margin: 0 0 8px;
      font-size: 21px;
      color: #0f172a;
      border-bottom: 1px solid #d8dee8;
      padding-bottom: 5px;
    }
    p { margin: 6px 0; }
    b { color: #0f172a; }
    code {
      direction: ltr;
      unicode-bidi: embed;
      font-family: Consolas, "Courier New", monospace;
      background: #edf2f7;
      padding: 1px 5px;
      border-radius: 4px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 8px;
      font-size: 12.5px;
    }
    th, td {
      border: 1px solid #d4dbe7;
      padding: 7px 8px;
      vertical-align: top;
    }
    th {
      background: #e9eef6;
      color: #111827;
      font-weight: 700;
    }
    .flow {
      display: grid;
      grid-template-columns: 1fr;
      gap: 6px;
      margin: 8px 0;
    }
    .flow span {
      display: block;
      direction: ltr;
      text-align: left;
      padding: 7px 9px;
      border: 1px solid #b9c6d8;
      background: #eef4fb;
      border-radius: 6px;
      font-family: Arial, Tahoma, sans-serif;
    }
    .flow span::before {
      content: "-> ";
      color: #415b7a;
      font-weight: 700;
    }
    .note {
      border-right: 4px solid #49617f;
      padding: 8px 10px;
      background: #f1f5f9;
      margin-top: 10px;
    }
    footer {
      margin-top: 10px;
      text-align: center;
      color: #64748b;
      font-size: 11px;
    }
  </style>
</head>
<body>
  <div class="cover">
    <div class="badge">ORA Backend Project</div>
    <h1>شرح المشروع من البداية للنهاية</h1>
    <p>ملف مذاكرة مبسط يشرح الفلو كامل: API, Prisma, Postgres, Redis, BullMQ, Workers, Cache, Reports.</p>
    <p>الفكرة إنك تفهم اللي بيحصل كأنك user بتستخدم السيستم، وتعرف تجاوب بثقة لو اتسألت عن أي جزء.</p>
    <div class="note">اقرأه بالترتيب مرة، وبعدها ركز على صفحة Queue/Worker وRedis لأنها غالبا أهم أسئلة.</div>
  </div>
  ${sections.map((section) => `<section><h2>${section.title}</h2>${section.body}</section>`).join("\n")}
  <footer>Generated for ora-task - Backend study guide</footer>
</body>
</html>`;

writeFileSync(htmlPath, html, "utf8");

const htmlUrl = pathToFileURL(htmlPath).href;

const pdfResult = spawnSync(chromePath, [
  "--headless=new",
  "--disable-gpu",
  "--no-first-run",
  "--print-to-pdf-no-header",
  `--print-to-pdf=${pdfPath}`,
  htmlUrl,
], { encoding: "utf8" });

if (pdfResult.status !== 0) {
  console.error(pdfResult.stdout);
  console.error(pdfResult.stderr);
  process.exit(pdfResult.status ?? 1);
}

const screenshotResult = spawnSync(chromePath, [
  "--headless=new",
  "--disable-gpu",
  "--no-first-run",
  "--window-size=900,1200",
  `--screenshot=${screenshotPath}`,
  htmlUrl,
], { encoding: "utf8" });

if (screenshotResult.status !== 0) {
  console.error(screenshotResult.stdout);
  console.error(screenshotResult.stderr);
  process.exit(screenshotResult.status ?? 1);
}

console.log(JSON.stringify({ htmlPath, pdfPath, screenshotPath }, null, 2));
