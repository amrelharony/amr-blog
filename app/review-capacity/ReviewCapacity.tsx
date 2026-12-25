import Decision from "./Decision";
import Link from "next/link";
import { reviewArticle, reviewCopy, reviewDate, reviewScenario, type ReviewLanguage } from "@/lib/review-capacity";
import CaseBlocks from "@/components/CaseBlocks";
import styles from "./review.module.css";

const guide = "https://amrelharony.com/agentic-banking";
const chapter = "https://bilingualexecutive.amrelharony.com/human-ai/?chapter=8";
const mentoring = "https://amrelharony.com/mentoring#fintech-careers";
const days = [reviewScenario(25), reviewScenario(50)];

function Workload({ ar }: { ar: boolean }) {
  const rows = [
    [ar ? "حالات تستدعي التحقيق" : "Exceptions", ...days.map(day => day.exceptions)],
    [ar ? "الفحص الأولي بالدقائق" : "First checks (min)", 180, 180],
    [ar ? "التحقيق بالدقائق" : "Investigation (min)", ...days.map(day => day.extra)],
    [ar ? "إجمالي الدقائق" : "Total minutes", ...days.map(day => day.minutes)],
    [ar ? "متوسط الدقائق لكل حالة" : "Minutes per case", ...days.map(day => day.average)],
    [ar ? "عدد الحالات في 4 ساعات" : "Cases in 4 hours", ...days.map(day => day.capacity)],
  ];
  return (
    <figure className={styles.workload}>
      <figcaption id="workload-title">{ar ? "وقت مراجعة 60 حالة" : "Review time for 60 cases"}</figcaption>
      <CaseBlocks cases={60} first={3} more={8} exceptions={days.map(day => day.exceptions)} rtl={ar}
        days={days.map(day => ar ? `${day.exceptions} حالة استثنائية` : `${day.exceptions} exceptions`)}
        minutes={ar ? ["3 دقائق", "11 دقيقة"] : ["3 minutes", "11 minutes"]} />
      {days.map(day => (
        <div key={day.percent} className={styles.bar}>
          <div>
            <span><bdi dir="ltr">{day.percent}%</bdi> {ar ? "حالات استثنائية" : "exceptions"}</span>
            <strong>{day.minutes / 60} {ar ? "ساعات" : "hours"}</strong>
          </div>
          <div aria-hidden="true" className={styles.track}>
            <span style={{ width: (180 / 420 * 100) + "%" }} />
            <span style={{ width: (day.extra / 420 * 100) + "%" }} />
          </div>
        </div>
      ))}
      <div className={styles.legend}>
        <span>{ar ? "الفحص الأولي" : "First checks"}</span>
        <span>{ar ? "التحقيق" : "Investigation"}</span>
      </div>
      <table aria-labelledby="workload-title">
        <thead>
          <tr>
            <th scope="col">{ar ? "نسبة الاستثناءات" : "Exception rate"}</th>
            {days.map(day => <th scope="col" key={day.percent}><bdi dir="ltr">{day.percent}%</bdi></th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, first, second]) => (
            <tr key={label}><th scope="row">{label}</th><td>{first}</td><td>{second}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function EnglishCase() {
  return (
    <>
      <p className={styles.lead}>On Monday, a bank’s AI assistant drafted 60 replies. On Tuesday, it drafted another 60. The person checking them needed five hours on Monday and seven on Tuesday. What changed?</p>
      <p>Imagine a customer asking why a card payment appears twice. In this fictional pilot, the assistant gathers the payment records and drafts a reply. A reviewer checks the evidence before anything goes to the customer.</p>
      <p>When one entry is a temporary hold and the other is a completed payment, the records may explain both. Suppose instead that both entries look complete. Now someone needs to trace the two references and ask the payments team what happened.</p>
      <h2>Count the second checks</h2>
      <p>Allow three minutes for every first check. That’s 180 minutes on either day. An exception needs eight <em>more</em> minutes, so it takes eleven minutes in all.</p>
      <p>On Monday, 15 cases needed investigation. On Tuesday, 30 did. That’s <strong>15 extra investigations × 8 minutes = 120 minutes</strong>. The count of draft replies hides two hours of work.</p>
      <Workload ar={false} />
      <h2>What can the team promise?</h2>
      <p>After calls and other duties, the reviewer has four hours, or 240 minutes. Monday’s mix averages five minutes a case. Divide 240 by 5 and you get <strong>48 cases</strong>. Tuesday’s mix averages seven minutes. At that rate <strong>34 whole cases</strong> take 238 minutes. Two minutes remain, too little for even the first check on case 35.</p>
      <p>Those are planning estimates at each day’s mix. If the hardest cases arrive together or a reviewer has to wait for a colleague, even 34 may be ambitious. Record hands-on time and time spent waiting separately. Adding a reviewer may do little for a queue waiting on the same person in payments.</p>
      <aside className={styles.exercise}>
        <h2>Try tomorrow’s decision</h2>
        <p>The team suggests a pilot of 40 cases. How many can need investigation before the four hours run out?</p>
        <Decision />
        <details>
          <summary>Check your answer</summary>
          <p><strong>15 exceptions.</strong> The first checks use 40 × 3 = 120 minutes. The remaining 120 minutes cover 15 investigations. A sixteenth puts the team eight minutes over.</p>
          <p>At Tuesday’s rate you’d expect 20 exceptions. That’s a 40-minute shortfall. Before taking on 40 cases, agree who will cover that gap or reduce intake. Keep the checks in place.</p>
        </details>
      </aside>
      <p>Recreate <a href={guide + "#review-time"}>Monday at 25%</a> and <a href={guide + "#review-50"}>Tuesday at 50%</a> in the review calculator. Try changing the investigation time. Which missing piece of evidence would save your team the most minutes?</p>
      <h2>Take the question further</h2>
      <p>For a discussion about the records behind an AI system, start with Bishoy Sawiris in the <Link href="/podcast#conversations">Fintech Bilinguals podcast</Link>. As you listen, ask which data problem would send a case back to a human.</p>
      <p>Read <a href={chapter}>Chapter 8 of <cite>Leading Human–AI Teams</cite></a> on protecting human judgment. Preparing for a fintech interview? Explain the 40-case decision in a minute, then try <a href={mentoring}>Amr’s interview exercise</a>.</p>
    </>
  );
}

function ArabicCase() {
  return (
    <>
      <p className={styles.lead}>أعدّ مساعد الذكاء الاصطناعي في أحد البنوك مسودات ردود على 60 استفسارًا يوم الاثنين، ومثلها يوم الثلاثاء. استغرقت مراجعتها خمس ساعات في اليوم الأول وسبعًا في اليوم الثاني. ما الذي تغيّر؟</p>
      <p>تخيّل أن عميلًا يسأل عن عملية شراء بالبطاقة ظهرت مرتين في كشف الحساب. في هذه التجربة الافتراضية، يجمع المساعد بيانات العملية ويقترح ردًا. ويراجع موظف البنك المستندات قبل إرسال أي رد إلى العميل.</p>
      <p>قد يتضح من السجل أن البنك حجز المبلغ مؤقتًا ثم سجّل عملية الخصم الفعلية. لكن ماذا لو بدا أن المبلغ خُصم مرتين بالفعل؟ هنا يحتاج الموظف إلى تتبّع الرقم المرجعي لكل عملية والرجوع إلى فريق المدفوعات لمعرفة ما حدث.</p>
      <h2>كم حالة احتاجت إلى تحقيق؟</h2>
      <p>لنفترض أن الفحص الأولي يستغرق ثلاث دقائق لكل حالة، أي 180 دقيقة في كل يوم. ونفترض أن التحقيق في الحالة الاستثنائية يستغرق ثماني دقائق <em>إضافية</em>، فيصبح إجمالي وقتها إحدى عشرة دقيقة.</p>
      <p>احتاجت 15 حالة إلى تحقيق يوم الاثنين، وارتفع العدد إلى 30 يوم الثلاثاء. أضف ثماني دقائق لكل حالة من الحالات الخمس عشرة الإضافية، وستعرف أين ذهبت الساعتان. <strong>زادت مدة المراجعة 120 دقيقة، رغم ثبات عدد الردود.</strong></p>
      <Workload ar />
      <h2>ما الذي يستطيع الفريق إنجازه فعلًا؟</h2>
      <p>بعد المكالمات والمهام الأخرى، تبقّت للموظف أربع ساعات للمراجعة، أي 240 دقيقة. يوم الاثنين كان متوسط المراجعة خمس دقائق للحالة، ما يكفي لإنجاز <strong>48 حالة</strong>. وبمتوسط سبع دقائق يوم الثلاثاء، تستغرق مراجعة <strong>34 حالة كاملة</strong> 238 دقيقة. والدقيقتان المتبقيتان لا تكفيان حتى للفحص الأولي للحالة التالية.</p>
      <p>هذه تقديرات تفترض بقاء نسبة الاستثناءات كما هي في كل يوم. قد يصعب إنجاز 34 حالة إذا وصلت الحالات المعقّدة دفعة واحدة أو تأخّر ردّ أحد الزملاء. سجّل وقت العمل الفعلي ووقت الانتظار كلًّا على حدة. فما فائدة إضافة مراجع ثانٍ إذا كان الاثنان ينتظران ردّ الشخص نفسه في فريق المدفوعات؟</p>
      <aside className={styles.exercise}>
        <h2>كم حالة تقبل غدًا؟</h2>
        <p>يقترح الفريق مراجعة 40 حالة غدًا. ما أكبر عدد من الحالات التي يمكن التحقيق فيها من دون تجاوز الساعات الأربع؟</p>
        <Decision ar />
        <details>
          <summary>قارن إجابتك بالحل</summary>
          <p><strong>15 حالة استثنائية.</strong> يستغرق الفحص الأولي للحالات الأربعين 120 دقيقة. وتكفي الساعتان المتبقيتان لإجراء 15 تحقيقًا. لو احتاجت حالة أخرى إلى تحقيق لتجاوز الفريق الوقت المتاح بثماني دقائق.</p>
          <p>إذا تكرّرت نسبة الثلاثاء، فالمتوقّع أن تحتاج 20 حالة إلى تحقيق. أي أن الفريق سيحتاج إلى 40 دقيقة إضافية. اتفقوا مسبقًا على مَن سيتولّى المراجعة خلال هذه الدقائق، أو خفّضوا عدد الحالات مع الإبقاء على خطوات الفحص.</p>
        </details>
      </aside>
      <p>جرّب حاسبة وقت المراجعة بالإنجليزية. ابدأ <a href={guide + "#review-time"} hrefLang="en">بنسبة الاثنين <bdi dir="ltr">25%</bdi></a> ثم انتقل إلى <a href={guide + "#review-50"} hrefLang="en">نسبة الثلاثاء <bdi dir="ltr">50%</bdi></a>. غيّر مدة التحقيق وفكّر في المعلومة التي لو توفرت من البداية لوفّرت على فريقك أكبر قدر من الوقت.</p>
      <h2>للاستماع والقراءة</h2>
      <p>تعرّف على <a href="https://amrelharony.com/ar">عمرو الحاروني</a>، وتصفّح <a href="https://amrelharony.com/ar#speaking">لقاءاته عن البنوك والذكاء الاصطناعي</a> أو <a href="https://amrelharony.com/ar#invite">تواصل معه لدعوته إلى فعالية</a>.</p>
      <p>استمع إلى حوار بيشوي ساويرس عن جودة البيانات في <Link href="/podcast#conversations" hrefLang="en">بودكاست <bdi lang="en">Fintech Bilinguals</bdi> (صفحة الحلقات بالإنجليزية)</Link>. وأنت تستمع، فكّر في خطأ واحد في البيانات قد يُلزم الموظف بالرجوع إلى السجلّات الأصلية.</p>
      <p>اقرأ <a href={chapter} hrefLang="en">الفصل الثامن من كتاب <bdi lang="en">Leading Human–AI Teams</bdi> (بالإنجليزية)</a> عن الحفاظ على قدرة الفريق على اتخاذ القرار. وإذا كنت تستعد لمقابلة عمل في مجال التكنولوجيا المالية، فاشرح قرار الحالات الأربعين في دقيقة، ثم جرّب <a href={mentoring} hrefLang="en">تمرين المقابلة مع عمرو (بالإنجليزية)</a>.</p>
    </>
  );
}

export default function ReviewCapacity({ lang }: { lang: ReviewLanguage }) {
  const ar = lang === "ar";
  const { headline, profile, byline } = reviewCopy[lang];
  return (
    <main className={"lb-wrap " + styles.story} lang={lang} dir={ar ? "rtl" : "ltr"} id="main-content" tabIndex={-1}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewArticle(lang)).replace(/</g, "\\u003c") }} />
      <nav aria-label={ar ? "روابط المقال" : "Article navigation"}>
        <Link href="/category/fintech" hrefLang="en">{ar ? "مقالات بالإنجليزية" : "← Fintech articles"}</Link>
        {ar
          ? <Link href="/review-capacity" hrefLang="en" lang="en" dir="ltr">Read in English</Link>
          : <Link href="/ar/review-capacity" hrefLang="ar" lang="ar" dir="rtl">اقرأ بالعربية</Link>}
      </nav>
      <article>
        <header>
          <h1>{headline}</h1>
          <div>{ar ? "بقلم " : "By "}<a href={profile} rel="author">{byline}</a> · <time dateTime={reviewDate}>{ar ? "21 ديسمبر 2026" : "21 December 2026"}</time></div>
        </header>
        {ar ? <ArabicCase /> : <EnglishCase />}
      </article>
    </main>
  );
}
