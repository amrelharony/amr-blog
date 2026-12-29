import { createHash } from "node:crypto";
import { decisions } from "./banking-decisions";
import type { Article } from "./types";

// Public reading editions of three archived articles. A new author edit
// takes precedence immediately. Keep the original date, source and URL.
export const reviews = [
  {
    number: 6,
    fingerprint: "61ac828404e98f4da92193c09406f74da067b4833b6f7e39f4e231b7e67a8614",
    source: "Visa Risk Models for Cards",
    url: "https://www.visa.com/en-us/products/visa-risk-models-cards",
    excerpt: "Two identical charges can tell very different stories. What should the bank check first?",
    tldr: "A risk score helps a bank decide which payments need attention. A reviewer still needs to check what actually posted to the account.",
    content: `You buy a train ticket and the app freezes. You try again. A minute later you see two entries for the same fare. Has someone copied your card, did you buy two tickets, or are you seeing two stages of one purchase?

## What the data can tell you

A bank can compare a payment with earlier activity on the account. Imagine a small purchase followed by a large one from a new device. A fraudster might be testing a stolen card. A traveller buying a coffee before booking a flight could leave a similar trail.

A risk model puts signals like these together. Visa describes a service that scores transactions in real time. The bank still has to decide what to do with that score. It might let the payment through, ask for another check or decline it.

## The cost of being wrong

A false alarm can strand the traveller at the ticket machine. A missed warning can leave a fraudulent payment on the account. Ask the team to count both errors. A lower alert count alone tells you little about the customers affected.

## Back to the two tickets

Start with the payment references and the status of each entry. A temporary hold and the final charge may describe one purchase. Two settled charges need a different investigation. The amount and the merchant name look the same in both examples. The records behind them change the next step.`,
  },
  {
    number: 14,
    fingerprint: "41043e564b330f29e71fd8f51ce54aab7c09e1aea9e27efa831b261514dbb23e",
    source: "Basel Committee on risk data aggregation and reporting",
    url: "https://www.bis.org/publications/implementation-principles-effective-risk-data-aggregation-and-risk-reporting-bcbs-239-principles",
    excerpt: "A bank wants to help customers who stopped using its app. One person appears in two groups. How would you count them?",
    tldr: "Start with the decision a segment will inform. Agree who can resolve conflicting records before counting customers or sending an offer.",
    content: `Imagine a bank offering a short tutorial to customers who have stopped using its app. One record says a customer last signed in yesterday. Another shows no activity for six months. Which record should the team use?

## Choose the question first

Customer segmentation groups people who share characteristics relevant to a decision. Location might matter when planning branch support. A pattern of abandoned transfers might tell you more about where people need help in the app.

A common way to describe behaviour is RFM. Recency asks how long ago someone acted. Frequency counts how often. Monetary value measures the amount involved. For a tutorial, the first two may be useful. How much money someone moves could add little to the decision.

## Count people or accounts?

A customer can hold two accounts. If the team counts inactive accounts, one of them may qualify. If the team counts people who need help using the app, yesterday’s sign-in changes the answer. Agree on the unit before measuring the group.

## Give someone responsibility for the correction

The Basel Committee’s work on aggregating risk data discusses governance and data quality. Its scope is risk reporting. For this separate marketing exercise, borrow a practical question from that work. Who owns the data when systems disagree?

Ask the owner to check the customer identifier, the source of each event and the time each record last changed. Then rerun the count and record which rule changed the result. Revisit the rule when the bank changes how it tracks activity.`,
  },
  {
    number: 19,
    fingerprint: "2c24b399ffd670a4f253c928bcb1e8a302a0dc4779a3833ef9d7ee1c73cce960",
    source: "Early Warning’s 2022 Zelle network results",
    url: "https://www.earlywarning.com/press-release/financial-institutions-joining-zelle-networkr-increased-40-2022",
    excerpt: "A bank can make sending money easy. The harder question is what to show when a transfer succeeds and the app loses the reply.",
    tldr: "Zelle brought person-to-person transfers into participating banks’ apps. A payment service also needs a clear answer when a customer tries again after a timeout.",
    content: `Two friends split a restaurant bill. One opens a separate payments app. The other opens the banking app they already use. For a bank competing with services such as Venmo and PayPal, the second choice is the attraction of Zelle.

## What the 2022 figures show

Early Warning, the network operator, reported 2.3 billion payments totalling $629 billion over Zelle in 2022. Those figures describe the scale of the network in that year. They say nothing about how often a customer sent money to the wrong person or how an individual dispute was resolved.

An earlier version of this article cited a forecast for fraud claims in 2022. The reported payment totals above measure something different. They cannot verify that forecast.

## One transfer, two screens

Consider a fictional banking app. The sender taps once and the bank records a debit. The connection drops before the app receives the result. The recipient sees the money arrive while the sender sees a spinning wheel.

Should the app invite the sender to pay again? A second request could mean a second transfer. One design is to give the original request a reference and let the app check its status before offering another payment.

## What would you test?

Run the same request twice with that reference. Look at both accounts as well as the receipt on the screen. The test passes only if the intended transfer happened once. This is a design exercise for a banking team. It makes no claim about how Zelle handles retries internally.`,
  },
];

export function reviewOf(article: Pick<Article, "slug" | "content">) {
  const decision = decisions.find(d => d.slug === article.slug);
  if (!decision || !article.content) return;
  const digest = createHash("sha256").update(article.content).digest("hex");
  const revision = reviews.find(r => r.number === decision.number && r.fingerprint === digest);
  return revision && { decision, revision };
}

export function reviewed(article: Article | null) {
  const match = article && reviewOf(article);
  if (!article || !match) return article;
  const { tldr, content, excerpt } = match.revision;
  return { ...article, tldr, content, excerpt };
}
