import Link from "next/link";
import { episodeGuide, guestId } from "@/lib/episode-guide";
import styles from "./BankingPaths.module.css";

const paths = [
  { id: "payments", title: "Payments", guest: "Ahmed Fakhry", chapter: 3, subject: "Choosing who handles a case",
    article: "How card issuers detect fraud", slug: "how-credit-card-companies-use-big-data-to-detect-fraud",
    exercise: "A payment appears twice. Which records would you compare before promising the customer a refund?" },
  { id: "oversight", title: "AI oversight", guest: "Bishoy Sawiris", chapter: 8, subject: "Human review capacity",
    article: "How banks group customers", slug: "customer-segmentation-in-the-banking-industry",
    exercise: "Two records place one customer in different groups. Who can correct the discrepancy before the model runs?" },
  { id: "delivery", title: "Delivery in banks", guest: "Mohamed Yusuf", chapter: 9, subject: "Evidence for a release",
    article: "How banks built Zelle for peer payments", slug: "zelle-banks-answer-to-venmo-and-paypal-in-p2p-payments",
    exercise: "A transfer succeeds but the app times out. Before release, design a retry test that rules out a second debit." },
];

export default function BankingPaths() {
  return (
    <section className={styles.bank} aria-labelledby="case-title">
      <div className={styles.case}>
        <div>
          <p className={styles.label}>Banking case · Payment disputes</p>
          <h2 id="case-title">Same 60 cases. Why two extra hours?</h2>
          <p>An AI assistant drafted the replies. Decide how many cases a banker can safely review in four hours.</p>
        </div>
        <div className={styles.actions}>
          <Link href="/review-capacity" data-ae-action="started" data-ae-content="review-capacity">Try the case →</Link>
          <Link href="/ar/review-capacity" lang="ar" dir="rtl" hrefLang="ar" data-ae-action="started" data-ae-content="review-capacity">جرّب التمرين بالعربية</Link>
        </div>
      </div>
      <div className={styles.grid}>
        {paths.map(path => {
          const guest = episodeGuide.find(row => row.guest === path.guest)!;
          return <article key={path.id} id={path.id}>
            <h3>{path.title}</h3>
            <Link href={"/p/" + path.slug} prefetch={false}>{path.article}</Link>
            <a href={guest.url} data-ae-action="listened" data-ae-content={guestId(guest.guest)}>Listen to {guest.guest} ↗</a>
            <a href={"https://bilingualexecutive.amrelharony.com/human-ai/?chapter=" + path.chapter}
              data-ae-content={"chapter-" + path.chapter} data-ae-action="read">Ch. {path.chapter} · {path.subject}</a>
            <p><strong>Try it. </strong>{path.exercise}</p>
          </article>;
        })}
      </div>
      <p className={styles.more}>Discuss the case with your team. <a href="https://amrelharony.com/speaker-kit">Explore Amr’s speaker kit</a> or <a href="https://amrelharony.com/mentoring">prepare for a fintech interview</a>.</p>
    </section>
  );
}
