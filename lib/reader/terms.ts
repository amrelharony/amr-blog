// Terms in both of the site's languages: what a term means to the business, and
// how the technology does it. The first mention in an article can be tapped.

export interface Term {
  id: string;
  name: string;
  /** Spellings to look for. In capitals they have to be written that way. */
  words: string[];
  business: string;
  technology: string;
}

const term = (name: string, words: string, business: string, technology: string): Term =>
  ({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name, words: words.split("|"), business, technology });

export const TERM_GROUPS: { name: string; terms: Term[] }[] = [
  { name: "Payments and banking", terms: [
  term("KYC", "KYC|know your customer", "Checking who a customer is before doing business with them. The law asks for it, and it is often the slowest step of signing up.", "Document scans, face matching and lookups in official registers, usually called through an outside provider and stored as evidence."),
  term("AML", "AML|anti-money laundering|money laundering", "The duty to notice and report money that comes from crime. Failing at it costs banks heavy fines and sometimes their licence.", "Rules and models that watch every transaction, score the unusual ones and send them to a person to review."),
  term("Open banking", "open banking", "Customers can let another company see their account or pay from it, so banks have to compete on service instead of on holding the data.", "Banks publish secure APIs. The customer grants a limited, revocable token, and the password never leaves the bank."),
  term("Embedded finance", "embedded finance", "Payments, loans or insurance offered inside a product people already use, which earns the host a share of the revenue.", "A licensed provider exposes its services as APIs, and the host app calls them in the background."),
  term("BNPL", "BNPL|buy now, pay later|buy now pay later", "The shopper pays in instalments and the shop is paid at once. The shop pays a fee because baskets get bigger.", "A credit decision in the second before checkout ends, made from a light check and the shopper's history."),
  term("Neobank", "neobank|neobanks|neo-bank|challenger bank", "A bank with no branches. It costs less to run, and lives or dies by how many people make it their main account.", "Cloud software from the start, with a mobile app in front and often another bank's licence behind it."),
  term("Core banking", "core banking|core banking system", "The system that knows every account and balance. Replacing it is among the riskiest projects a bank can take on.", "The ledger and the rules that post to it, often running on a mainframe with decades of changes in it."),
  term("Payment gateway", "payment gateway|payment gateways", "The service that lets a shop take card payments, for a fee on each sale.", "It encrypts the card details, passes them to the card network and returns approved or declined in about a second."),
  term("Digital wallet", "digital wallet|digital wallets|mobile wallet|mobile wallets|e-wallet", "It keeps cards and passes on a phone. Whoever owns the wallet sits between the bank and its customer.", "The phone stores a stand-in number instead of the card's own, so a stolen payment message is worth nothing."),
  term("Cross-border payment", "cross-border payment|cross-border payments", "Money sent to another country. Fees, exchange rates and days of waiting are where newcomers attack.", "Banks that hold accounts with each other pass messages along a chain, or a provider settles locally at both ends."),
  term("SWIFT", "SWIFT", "The network banks use to tell each other about international payments. It moves the message, not the money.", "Standardised, signed messages between member banks. The money itself moves through accounts they keep with one another."),
  term("ISO 20022", "ISO 20022", "A common language for payments that carries more detail, so fewer payments need a person to repair them.", "A standard for structured messages with named fields, replacing short lines of free text."),
  term("CBDC", "CBDC|CBDCs|central bank digital currency|central bank digital currencies", "Cash in digital form, issued by the central bank itself. It is a claim on the state, not on a commercial bank.", "A central or shared ledger run by the central bank, with wallets offered by banks or apps."),
  term("Financial inclusion", "financial inclusion", "Bringing people without a bank account into the system. It is a social goal, and also a large market nobody serves.", "Accounts that work on simple phones, with identity checks and credit scores that do not need paper records."),
  term("Credit scoring", "credit scoring|credit score|credit scores", "A number for how likely someone is to pay back. It decides who gets a loan and at what price.", "A statistical model over payment history. Newer ones add other data, and then have to explain their answers."),
  term("Robo-advisor", "robo-advisor|robo-advisors|robo advisor|robo advisors", "Automatic investing for a low fee, for people an adviser would find too small to serve.", "A questionnaire sets the level of risk, and software buys a matching mix and rebalances it."),
  term("Regtech", "regtech", "Software that makes following the rules cheaper than hiring more people to do it.", "Automated reporting, monitoring and rule checks that read from the company's own systems."),
  term("Insurtech", "insurtech", "Young companies that sell or price insurance in a new way, by the trip or by behaviour.", "Data from phones, cars and sensors goes into pricing models, and simple claims are paid without a person."),
  term("GDPR", "GDPR", "Europe's privacy law. It covers any company with European customers, and fines go up to 4% of worldwide revenue.", "Data has to be findable, exportable and erasable for each person, which old systems were never built for."),
  term("PSD2", "PSD2", "The European rule that made banks open their accounts to licensed companies, with the customer's consent.", "Account APIs, and two independent proofs of identity for most online payments."),
  ] },
  { name: "Digital money", terms: [
  term("Blockchain", "blockchain|blockchains", "A record that several parties share and none of them can quietly change. It is useful where they do not trust one another.", "Blocks of transactions, each carrying a fingerprint of the one before it, copied across many computers that agree on the order."),
  term("Smart contract", "smart contract|smart contracts", "An agreement that carries itself out, with no one in the middle to chase or to pay.", "A program stored on a blockchain. When its conditions are met it runs, and it cannot easily be stopped or corrected."),
  term("Stablecoin", "stablecoin|stablecoins", "A digital coin meant to stay at one dollar. It is only as good as the reserves behind it.", "Tokens on a blockchain, created when dollars come in and destroyed when they are paid out."),
  term("Tokenization", "tokenization|tokenisation", "Turning a right to something into a digital unit, so that it can be traded in small parts or kept safely.", "Either a token on a blockchain that stands for an asset, or a random number that stands in for a card number."),
  term("DeFi", "DeFi|decentralized finance|decentralised finance", "Lending, trading and saving with no bank in between. The yields can be high, and nobody covers the losses.", "Smart contracts hold the money and follow fixed formulas. A mistake in the code is a hole in the vault."),
  term("NFT", "NFT|NFTs|non-fungible token|non-fungible tokens", "Proof of owning one particular digital item. What it is worth depends on who still wants it.", "A unique token on a blockchain that usually points to a file kept somewhere else."),
  term("DAO", "DAO|DAOs|decentralized autonomous organization", "A group that votes with tokens in place of a board. Who holds the most tokens decides.", "Smart contracts count the votes and release the funds."),
  term("Web3", "Web3", "The idea that users own their data and assets on the web, and platforms do not.", "Apps that keep ownership on a blockchain and sign people in with a wallet in place of a password."),
  term("Proof of work", "proof of work|proof-of-work", "Security that is paid for in electricity. Cheating costs more than it brings in.", "Computers race to solve a puzzle that is hard to solve and easy to check. The winner adds the next block."),
  term("Proof of stake", "proof of stake|proof-of-stake", "Security that is paid for with a deposit. Cheat and you lose it.", "Validators lock up coins and are picked at random to add blocks. It uses a small fraction of the energy of mining."),
  term("Private key", "private key|private keys", "Whoever has it owns the money. Lose it, and no bank can reset it for you.", "A very large secret number that signs transactions. Others can check the signature without learning the number."),
  term("Liquidity", "liquidity", "How fast something turns into cash without the price dropping. Companies fail from lacking it more often than from lacking profit.", "In a market, the volume of orders waiting near the price. In DeFi, tokens pooled in a contract for others to trade against."),
  ] },
  { name: "AI and data", terms: [
  term("Generative AI", "generative AI|gen AI|GenAI", "Software that drafts text, images or code. It saves the first hour of a task and still needs someone to check the result.", "Large models trained to continue a pattern, one small piece at a time."),
  term("LLM", "LLM|LLMs|large language model|large language models", "The engine behind chat assistants. You rent it by the word, so long answers cost more.", "A neural network that predicts the next piece of text, with billions of settings learned from reading."),
  term("AI agent", "AI agent|AI agents|agentic AI", "AI that does the steps of a task, and does not only describe them. Decide what it may do without asking.", "A language model in a loop. It picks a tool, reads the result and picks again until the goal is met."),
  term("RAG", "RAG|retrieval-augmented generation|retrieval augmented generation", "It makes an AI answer from your own documents, so the answers can be checked.", "A search finds the relevant passages first, and they are put in front of the model together with the question."),
  term("Machine learning", "machine learning", "Letting software find the pattern in past cases when nobody can write the rule down.", "A model adjusts its numbers until its guesses match known answers, then is used on new cases."),
  term("AI hallucination", "AI hallucination|AI hallucinations|hallucinations", "When an AI states something false with full confidence. The risk lies in how right it sounds.", "The model picks likely words. Nothing in it checks whether they are true."),
  term("Prompt engineering", "prompt engineering", "Asking an AI clearly enough to get work you can use.", "Structuring the instructions, examples and context that go into the model along with a request."),
  term("Algorithmic trading", "algorithmic trading|high-frequency trading", "Trading by rules, faster and steadier than a person can.", "Programs read market data and send orders, some of them within microseconds."),
  ] },
  { name: "Building software", terms: [
  term("API", "API|APIs|application programming interface", "A door into a system that partners can use. It turns what you built into something others can build on and pay for.", "A documented set of requests a program accepts and the answers it gives, usually over the web."),
  term("Technical debt", "technical debt|tech debt", "Shortcuts taken in software. You pay interest on them, because every later change gets slower.", "Duplicated, untested or outdated code that has to be worked around until someone cleans it up."),
  term("Legacy system", "legacy system|legacy systems", "Old software the business still cannot run without. It works, but every change is slow and expensive.", "It tends to have few interfaces, little documentation and few people left who know the language it is written in."),
  term("Microservices", "microservices|microservice", "Splitting one large system so that teams can release without waiting for each other. It pays off for large teams.", "Small programs that each own one job and talk over the network, which brings its own failures to handle."),
  term("Cloud computing", "cloud computing", "Renting computers in place of buying them. You trade a large purchase for a bill that follows use.", "Shared data centres that hand out processing, storage and services on request, through an API."),
  term("SaaS", "SaaS|software as a service|software-as-a-service", "Software by subscription. Income is steady as long as customers do not leave.", "One system serves every customer over the web, keeps their data apart, and is updated for all of them at once."),
  term("DevOps", "DevOps", "The people who build software also run it, so changes ship in hours and problems reach those who can fix them.", "Automated tests, releases and monitoring, with the servers themselves described in code."),
  term("Edge computing", "edge computing", "Doing the work close to where it is needed, when waiting for a distant data centre takes too long.", "Processing on the device or at a nearby site, sending only results to the cloud."),
  term("Quantum computing", "quantum computing|quantum computer|quantum computers", "A new kind of computer that is years from daily use. The question for a bank today is which secrets have to last that long.", "Qubits hold many states at once. For a few problems, including breaking today's encryption, that is a great shortcut."),
  term("IoT", "IoT|internet of things", "Everyday objects that report on themselves, so you sell a service in place of a thing.", "Sensors with small computers send readings over a network to a platform that stores and acts on them."),
  ] },
  { name: "Everyday technology", terms: [
  term("Algorithm", "algorithm|algorithms", "A recipe a computer follows. When it decides who gets a loan or a job, someone in the business still has to answer for it.", "Fixed steps from input to output. Some are written by people, others are learned from data."),
  term("Artificial intelligence", "artificial intelligence", "Software that does tasks we used to think needed a person. Ask which task, and how you will know it was done well.", "Mostly machine learning today: models trained on examples in place of rules written by hand."),
  term("Semiconductor", "semiconductor|semiconductors", "The chips inside almost everything. A few companies make the best ones, so a shortage stops whole industries.", "Silicon etched with billions of switches. Smaller switches do more work with less power."),
  term("GPU", "GPU|GPUs", "The chip AI runs on. Demand is higher than supply, which sets the price of building AI.", "Thousands of simple cores working side by side, first made for drawing games and well suited to neural networks."),
  term("Cryptocurrency", "cryptocurrency|cryptocurrencies", "Digital money with no central bank behind it. The price moves a lot, so few people use it for buying things.", "Balances kept on a blockchain and moved by signing with a private key."),
  term("Augmented reality", "augmented reality|virtual reality", "Seeing a product at home before buying it, or training for a dangerous job without the danger.", "Cameras and motion sensors track where you look, and graphics are drawn to match many times a second."),
  term("5G", "5G", "Faster mobile internet. For a business the point is less the speed than how many devices can connect at once.", "Higher radio frequencies and smaller cells, with capacity that can be set aside for one customer."),
  term("Open source", "open source|open-source", "Software anyone may use and change. It is free to take, and you still pay for running and securing it.", "The code is public under a licence. The licence says what you owe back, so read it."),
  term("User experience", "user experience", "How it feels to get something done with your product. People leave a bad one without telling you why.", "Research, layout, wording and speed. A slow page is a bad experience however good it looks."),
  term("E-commerce", "e-commerce|ecommerce", "Selling online. The shop never closes, and delivery and returns eat the margin.", "A catalogue, a basket, a payment and a warehouse, each often a separate system that has to agree on the stock."),
  ] },
  { name: "Money and markets", terms: [
  term("Supply chain", "supply chain|supply chains", "Everyone who has to deliver before you can. It breaks at the link nobody was watching.", "Orders, stock and shipments tracked across companies, whose systems seldom speak the same format."),
  term("Market share", "market share", "Your slice of everything sold. A growing slice of a shrinking market is still a problem.", "Your sales divided by the market's. The second number is an estimate, so ask where it came from."),
  term("Valuation", "valuation|valuations", "What investors say a company is worth. It is an opinion about the future until somebody pays it.", "Usually future cash, discounted to today, or a multiple of revenue taken from similar companies."),
  term("IPO", "IPO|IPOs|initial public offering", "Selling shares to the public for the first time. It brings in money, and results are on show every quarter.", "Banks collect orders to set the price, then the shares are listed and trade on an exchange."),
  term("Merger", "merger|mergers", "Two companies become one. The saving is on paper at first, and people and systems decide whether it arrives.", "Two of every system have to become one. Joining the customer data usually takes the longest."),
  term("Venture capital", "venture capital", "Money for young companies in exchange for shares. Most of them fail, so each has to be able to become huge.", "Funds spread the money over many bets, and one or two pay for the rest."),
  term("Private equity", "private equity", "Funds that buy whole companies, improve them and sell them, often with borrowed money.", "New owners look for one set of systems and numbers they can trust early on, because the plan depends on both."),
  term("Hedge fund", "hedge fund|hedge funds", "A fund for wealthy investors that can bet on prices falling as well as rising, and charges for it.", "Many run on models that look for small, repeating differences in price."),
  term("Inflation", "inflation", "Money buys less than it did. Raise prices too late and your margin pays for it.", "Tracked as the price of a fixed basket of goods. Your own basket may be rising faster."),
  term("Interest rate", "interest rate|interest rates", "The price of borrowed money. When it rises, projects that looked good stop paying off.", "Central banks set a base rate, and lending systems add a margin for risk on top."),
  term("Recession", "recession|recessions", "The economy shrinks for months. Customers wait, and companies with cash get to buy cheaply.", "Often counted as two quarters of falling output, and usually confirmed only after it has begun."),
  term("GDP", "GDP|gross domestic product", "Everything a country produces in a year. It shows size, not how evenly it is shared.", "Added up from surveys and tax data, and revised for years afterwards."),
  term("Market cap", "market cap|market capitalization|market capitalisation", "The price of a whole company on the stock market. It is what buyers think today, not what is in the bank.", "The share price times the number of shares, recalculated with every trade."),
  term("Profit margin", "profit margin|profit margins", "What is left from each sale after costs. A small change in price moves it more than a large change in volume.", "Profit divided by revenue. Check which costs were counted before comparing two companies."),
  term("Dividend", "dividend|dividends", "Profit paid out to shareholders. A high one can also mean the company has no better use for the money.", "Paid per share to whoever is on the register on a set date."),
  term("Antitrust", "antitrust", "The law against using size to shut others out. It can block a purchase or break up a company.", "Regulators look at market data and at how platforms rank, bundle and share data."),
  term("Tariff", "tariff|tariffs", "A tax on imports. The importer pays it, and much of it ends up in the price.", "Every product has a customs code that sets the rate, so getting the code right is worth money."),
  term("Network effect", "network effect|network effects", "A product gets better with every user. It is hard to start, and then hard to stop.", "The possible connections grow much faster than the number of users."),
  term("Freemium", "freemium", "Free to start, paid for more. The free users are your advertising, so they must cost little.", "One product with switches for what each plan can do, and data on who is close to upgrading."),
  term("Economies of scale", "economies of scale|economy of scale", "Making more makes each one cheaper. It favours whoever is already big.", "Software shows it best. The first copy costs millions and the next almost nothing."),
  term("Carbon footprint", "carbon footprint", "All the greenhouse gas behind a product. Large customers now ask their suppliers for the number.", "Energy, transport and materials converted into tonnes of CO2, much of it from estimates."),
  term("Outsourcing", "outsourcing", "Paying another company to do part of the work. You hand over the task and keep the responsibility.", "The contract needs measurable service levels, and access to systems that you can take away again."),
  ] },
  { name: "Security", terms: [
  term("Cybersecurity", "cybersecurity|cyber security", "Keeping the business running when somebody attacks it. It belongs on the board's agenda, not only in IT.", "Layers: updates, access control, monitoring, backups that were tested, and a plan for the bad day."),
  term("Data privacy", "data privacy", "Using people's data only in ways they would expect. Trust takes years to build and one leak to lose.", "Collect less, encrypt it, log who looks at it, and delete it on schedule."),
  term("Encryption", "encryption", "Making data useless to whoever steals it. In many countries it also decides whether you have to announce a breach.", "Mathematics scrambles the data, and only the right key turns it back."),
  term("Zero trust", "zero trust|zero-trust", "Nobody is trusted for being inside the office network. It limits how far a break-in can spread.", "Every request is checked for who, what and from which device, and gets only the access it needs."),
  term("Phishing", "phishing", "Tricking a person instead of breaking a system. It is still one of the commonest ways in.", "Fake messages and sign-in pages that collect passwords. Passkeys stop them, because they only work on the real site."),
  term("Two-factor authentication", "two-factor authentication|multi-factor authentication|two-factor|2FA|MFA", "A second proof when signing in. It is a small nuisance that stops most stolen passwords.", "Something you know together with something you have, such as a code, an app or a key."),
  ] },
  { name: "Working together", terms: [
  term("Scrum", "Scrum", "A way for a team to deliver in short rounds, so that mistakes show up after two weeks and not after a year.", "Fixed-length sprints, a ranked backlog, a short daily meeting, and a review and retrospective at the end."),
  term("Kanban", "Kanban", "It makes work visible and limits how much is started, so that more gets finished.", "A board with a column for each stage and a cap on the cards in it. The measure is how long a card takes to cross."),
  term("MVP", "MVP|minimum viable product", "The smallest version that shows whether anyone wants it, before the money is spent.", "One path through the product built properly, with the rest left out or done by hand."),
  term("Product owner", "product owner|product owners", "The person who decides what the team builds next, and answers for the result.", "They keep the backlog in order and say when a piece of work meets its acceptance criteria."),
  term("User story", "user story|user stories", "A need written from the customer's side, so that a team builds for a reason and not from a list.", "A short card with who, what and why, and the conditions that show it is done."),
  term("OKR", "OKR|OKRs", "A goal people can remember, with a few numbers that show whether you got there.", "One objective and three to five measurable key results, set each quarter and scored at the end."),
  term("KPI", "KPI|KPIs|key performance indicator|key performance indicators", "The few numbers that show whether the business is healthy. More than a handful, and nobody steers by them.", "A defined calculation over agreed data. Most arguments about a KPI are really about its definition."),
  term("ROI", "ROI|return on investment", "What you got back for each unit of money you put in.", "Gain minus cost, divided by cost. For software, include running it and not only building it."),
  term("Churn", "churn rate|customer churn|churn", "The share of customers who leave. Small changes in it decide whether growth lasts.", "Customers lost in a period divided by those at its start. Models flag who is likely to be next."),
  term("Digital transformation", "digital transformation", "Changing how a company works because of what technology allows. Buying software is the easy part.", "Old systems opened through APIs, data brought together, and manual steps automated one at a time."),
  term("Emotional intelligence", "emotional intelligence", "Reading a room, and your own temper, well enough to act on it. It shows most in how someone handles bad news.", "Software that claims to measure it scores voice, words or faces, and is often wrong. Treat such scores with care."),
  term("Imposter syndrome", "imposter syndrome|impostor syndrome", "Feeling like a fraud in spite of good work. It is common among people who have just been promoted.", "In technology it comes with the pace. Nobody knows all of it, and looking things up is part of the job."),
  term("Stakeholder", "stakeholder|stakeholders", "Anyone the work touches who can help it or stop it. Missing one early is what delays projects late.", "Every connected system has an owner. They are stakeholders too, even when only an interface links you."),
  term("Risk management", "risk management", "Deciding in advance which losses you can live with, and what you will do about the others.", "A register of what could go wrong, scored by likelihood and damage, with limits and alerts built into the systems."),
  term("Psychological safety", "psychological safety", "People can admit a mistake or disagree without paying for it. Bad news then arrives while it is still small.", "In engineering teams it shows as blameless reviews after a failure, and early questions in code reviews."),
  ] },
];
export const TERMS = TERM_GROUPS.flatMap(({ terms }) => terms);

const SPELLINGS = new Map<string, Term>();
for (const entry of TERMS) for (const word of entry.words) SPELLINGS.set(word.toLowerCase(), entry);
export const termById = new Map(TERMS.map((entry) => [entry.id, entry]));

const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Longest first, so that "customer churn" is not marked as "churn".
const ANY = new RegExp(`(?<![\\p{L}\\p{N}_#@/.-])(?:${[...SPELLINGS.keys()].sort((a, b) => b.length - a.length).map(escape).join("|")})(?![\\p{L}\\p{N}_-])`, "giu");
/** Short forms count only as they are written here: a "rag" is not RAG. */
const EXACT = new Set(TERMS.flatMap(({ words }) => words.filter((word) => /^\S*[A-Z]\S*[A-Z]\S*$/.test(word))).map((word) => word.toLowerCase()));
const WRITTEN = new Set(TERMS.flatMap(({ words }) => words));

/** The terms of a text, in the order they come. `typed` is for words from a search box, where "kyc" is KYC. */
export function termsIn(text: string, typed = false): Term[] {
  const found = [...text.matchAll(ANY)].flatMap(([word]) =>
    typed || WRITTEN.has(word) || !EXACT.has(word.toLowerCase()) ? [SPELLINGS.get(word.toLowerCase())!] : []);
  return [...new Set(found)];
}

/** A few in an article help. More would turn it into a page of links. */
const MOST = 7;
/** Text in these is left alone. */
const CLOSED = /^(?:a|h[1-6]|code|pre|button|sup)$/;

/** Marks the first mention of each known term. Takes sanitized HTML. */
export function explain(html: string): string {
  const seen = new Set<Term>();
  const closed: string[] = [];
  let here = 0;
  return html.replace(/<(\/?)([a-z][a-z0-9]*)\b[^>]*>|[^<]+/gi, (part, slash: string | undefined, tag: string | undefined) => {
    if (tag) {
      const name = tag.toLowerCase();
      if (/^(?:p|li|blockquote)$/.test(name)) here = 0;
      if (CLOSED.test(name)) {
        if (!slash) closed.push(name);
        else if (closed.at(-1) === name) closed.pop();
      }
      return part;
    }
    if (closed.length) return part;
    return part.replace(ANY, (word) => {
      const entry = SPELLINGS.get(word.toLowerCase());
      if (!entry || seen.has(entry) || seen.size >= MOST || here >= 2) return word;
      if (EXACT.has(word.toLowerCase()) && !WRITTEN.has(word)) return word;
      seen.add(entry);
      here++;
      return `<span class="rd-term" role="button" tabindex="0" data-term="${entry.id}">${word}</span>`;
    });
  });
}
