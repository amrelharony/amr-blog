import { episodeGuide, pilotSlugs } from "./episode-guide";

// Listening cues were checked in the podcast audio. The fictional scenarios
// below are editorial exercises, separate from the speakers’ remarks.
export const decisions = [
  {
    id: "payments", title: "Payments", number: 6, chapter: 3, subject: "Choosing who handles a case",
    article: "How card issuers detect fraud", slug: "how-credit-card-companies-use-big-data-to-detect-fraud",
    exercise: "A payment appears twice. Which records would you compare before promising the customer a refund?",
    decision: "Do you release the refund now or ask a reviewer to check the two entries?",
    prompt: "Sketch two versions of the same screen. In one, a hold and a settled payment point to the same purchase. In the other, two payments have settled. Label the evidence the reviewer needs in each version.",
    cues: [
      ["09:50", "How regulatory guidance can change a product early in development."],
      ["16:22", "Balancing pressure to launch with the work needed for compliance."],
      ["41:10", "How to evaluate a digital payment product."],
    ],
  },
  {
    id: "oversight", title: "AI oversight", number: 14, chapter: 8, subject: "Human review capacity",
    article: "How banks group customers", slug: "customer-segmentation-in-the-banking-industry",
    exercise: "Two records place one customer in different groups. Who can correct the discrepancy before the model runs?",
    decision: "Do you include both records, merge them or set them aside for a data owner?",
    prompt: "Give a colleague two fictional records for the same customer. Write down which field connects them, which fields disagree and who can approve a correction. Check how many people remain in each group.",
    cues: [
      ["09:47", "Data warehouses, lakes and lakehouses, and who governs the data."],
      ["25:52", "When a report or routine automation may be enough for the business."],
      ["41:12", "Where personal data protection enters the discussion."],
    ],
  },
  {
    id: "delivery", title: "Delivery in banks", number: 19, chapter: 9, subject: "Evidence for a release",
    article: "How banks built Zelle for peer payments", slug: "zelle-banks-answer-to-venmo-and-paypal-in-p2p-payments",
    exercise: "A transfer succeeds but the app times out. Before release, design a retry test that rules out a second debit.",
    decision: "Would you ship if the app showed one receipt but the ledger showed two debits?",
    prompt: "Use a test account. Simulate a timeout after the debit posts, then retry the same request. Count the debits and credits. Write the stop condition and name the person who can pause the release.",
    cues: [
      ["09:34", "What to automate and how to judge the return on that investment."],
      ["25:52", "Understanding the strengths of a delivery team."],
      ["41:17", "Adapting to a new team."],
    ],
  },
] as const;

export function pilot(slug: string) {
  const decision = decisions.find(d => pilotSlugs.get(d.number) === slug);
  const guide = decision && episodeGuide.find(g => g.number === decision.number);
  return guide && decision ? { decision, guide } : null;
}

export function chapterHref(chapter: number) {
  return "https://bilingualexecutive.amrelharony.com/human-ai/?chapter=" + chapter;
}
