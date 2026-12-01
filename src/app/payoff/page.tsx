import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Anton, Lato, Lora, Montserrat, Mrs_Saint_Delafield } from "next/font/google";
import { MetaPixel } from "./meta-pixel";
import styles from "./payoff.module.css";

const lora = Lora({
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  variable: "--pw-lora",
});
const montserrat = Montserrat({ subsets: ["latin"], weight: ["500", "700"], variable: "--pw-montserrat" });
const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--pw-anton" });
const lato = Lato({ subsets: ["latin"], weight: ["400", "700"], variable: "--pw-lato" });
const script = Mrs_Saint_Delafield({ subsets: ["latin"], weight: "400", variable: "--pw-script" });

const CHECKOUT = "https://domoremethod.samcart.com/products/how-i-paid-off-over-70k-on-a-60k-salary";
const PRODUCT = "The Financial Comeback System";
const SUBTITLE = "How I Paid Off Over 70k on a 60k Salary";
const TITLE = `${PRODUCT}: ${SUBTITLE}`;
const DESCRIPTION =
  "I paid off $70,000 of debt in 24 months on a $60,000 salary. The Financial Comeback System is the 61-page guide with the exact 5-step order I followed. $37, one time.";

export const metadata: Metadata = {
  title: { absolute: `${TITLE} | Financial Comeback with Mark` },
  description: DESCRIPTION,
  alternates: { canonical: "https://financialcomeback.app/payoff" },
  openGraph: {
    type: "website",
    url: "https://financialcomeback.app/payoff",
    siteName: "Financial Comeback with Mark",
    title: TITLE,
    description: DESCRIPTION,
    images: [
      {
        url: "https://financialcomeback.app/sales/collage.webp",
        width: 1400,
        height: 776,
        alt: "The Financial Comeback System guide, 5-step roadmap, worksheets, progress checklist, and the Financial Comeback app",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["https://financialcomeback.app/sales/collage.webp"],
  },
  robots: { index: true, follow: true },
};

function Cta({ children, coral = false }: { children: React.ReactNode; coral?: boolean }) {
  return (
    <a className={`${styles.btn} ${coral ? styles.btnCoral : ""}`} href={CHECKOUT}>
      {children}
    </a>
  );
}

function PriceLine() {
  return (
    <p className={styles.priceLine}>
      <span className={styles.valueLabel}>Total value</span> <s className={styles.strike}>$97</s>{" "}
      <strong className={styles.priceNow}>$37</strong>
    </p>
  );
}

function Check() {
  return (
    <svg className={styles.check} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#1F7A5A" />
      <path
        d="M6.8 12.6l3.4 3.3 7-7.2"
        stroke="#fff"
        strokeWidth="2.6"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Arrow({ color = "#B35C0C", flip = false }: { color?: string; flip?: boolean }) {
  return (
    <svg
      className={styles.arrow}
      viewBox="0 0 80 40"
      aria-hidden="true"
      style={flip ? { transform: "scaleX(-1)" } : undefined}
    >
      <path d="M4 21c20-2 44-2 66-1" stroke={color} strokeWidth="4.5" fill="none" strokeLinecap="round" />
      <path
        d="M54 8c6 5 12 9 18 12-6 3-12 7-17 13"
        stroke={color}
        strokeWidth="4.5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Pic({ src, alt, w, h, className, priority }: {
  src: string;
  alt: string;
  w: number;
  h: number;
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={`/sales/${src}.webp`}
      alt={alt}
      width={w}
      height={h}
      className={className}
      priority={priority}
      unoptimized
    />
  );
}

const INCLUDED: { lead: string; text: React.ReactNode }[] = [
  {
    lead: "The Financial Comeback System guide (61 pages):",
    text: (
      <>
        my whole story and the full system, written the way I'd explain it to a friend. Every step has a
        goal, a short checklist, "You're ready for the next step when…", and an FAQ for when life gets
        messy.
      </>
    ),
  },
  {
    lead: "The 5-step roadmap:",
    text: (
      <>
        the whole system on one page. Four accounts, budget, accurate budgeting, one-month cushion, crush.{" "}
        <em>(Go in order. Each step sets up the next one.)</em>
      </>
    ),
  },
  {
    lead: "The CCC method, Cover, Cushion, Crush:",
    text: (
      <>
        the simple formula behind every dollar you bring home. <em>Income − Cover − Cushion = Crush.</em>
      </>
    ),
  },
  {
    lead: "Six fill-in worksheets:",
    text: (
      <>
        bill inventory and sinking funds, your four accounts and payday transfer plan, a weekly 10-minute
        check-in, a monthly budget meeting agenda, a one-month Cushion tracker, and your debt list, payoff
        order, and payoff tracker. <em>(Print them or copy them into a notebook.)</em>
      </>
    ),
  },
  {
    lead: "The Financial Comeback System progress checklist:",
    text: (
      <>
        fifteen milestones from "four accounts open" to "debt free!" with a spot to write the date you hit
        each one. Stick it on the fridge and check them off together.
      </>
    ),
  },
  {
    lead: "[Bonus]:",
    text: (
      <>
        your <strong className={styles.green}>first month of the Financial Comeback OS app, free</strong>. It
        walks you through the same 5 steps and does the math for you.
      </>
    ),
  },
];

const HELPS_LEFT = [
  "Set up four bank accounts so your balance finally tells you the truth.",
  "Give every dollar a job before the month even starts.",
  "Stop adding to your credit cards, so the hole stops getting deeper.",
  "Build a one-month cushion, so a surprise bill doesn't land on a card.",
];
const HELPS_RIGHT = [
  "Know exactly which debt to pay next: small ones first, then highest interest.",
  "Roll every freed-up payment into the next debt, so payoff speeds up as you go.",
  "Hold a 10-minute weekly check-in and a monthly budget meeting with your spouse.",
  "Track every milestone, from your first paid-off debt to debt free.",
];

const FAQ: { q: string; a: string }[] = [
  {
    q: "What exactly do I get?",
    a: "The 61-page Financial Comeback System PDF guide with the 5-step roadmap, the CCC method, six fill-in worksheets, and a progress checklist. Inside the guide is a link and QR code to start the Financial Comeback app with your first month free.",
  },
  {
    q: "How do I get it?",
    a: "Right after checkout, you'll get an email with your download link. Read it on your phone, tablet, or computer, or print it.",
  },
  {
    q: "Is this a one-time payment?",
    a: "Yes. The guide is $37 once. The app is separate and optional: your first month is free, then it's $9/month until you cancel.",
  },
  {
    q: "My income isn't the same every month. Will this still work?",
    a: "It's built for a regular paycheck, but the guide covers biweekly and irregular pay too: budget on your lowest normal month, and treat anything above that as extra.",
  },
  {
    q: "Is this debt consolidation, a loan, or debt settlement?",
    a: "No. There are no loans, no credit pulls, and no one calling your creditors. It's a budgeting and payoff system you run yourself.",
  },
  {
    q: "What if it's not for me?",
    a: "You're covered by a 30-day money-back guarantee. If it isn't right for you, email mark@financialcomeback.app within 30 days of your purchase for a refund.",
  },
  {
    q: "Is this financial advice?",
    a: "No. It's education and the exact system my family uses. Think about your own situation, and talk to a qualified professional if you need personal advice.",
  },
];

export default function PayoffSalesPage() {
  const fontVars = [lora.variable, montserrat.variable, anton.variable, lato.variable, script.variable].join(" ");
  return (
    <div className={`${styles.page} ${fontVars}`}>
      <MetaPixel />
      {/* Sticky top bar */}
      <div className={styles.bar}>
        <span className={styles.barText}>
          <strong>
            <span className={styles.barExtra}>The </span>Financial Comeback System
          </strong>{" "}
          · $37<span className={styles.barExtra}> today · Instant access</span>
        </span>
        <a className={styles.barBtn} href={CHECKOUT}>
          GET IT NOW
        </a>
      </div>

      {/* 1. Hero */}
      <section className={`${styles.sec} ${styles.blush} ${styles.hero}`}>
        <div className={styles.wordmark}>
          Financial Comeback <span>with Mark</span>
        </div>
        <h1 className={styles.heroTitle}>
          {PRODUCT}:<span className={styles.heroTitleSub}>{SUBTITLE}</span>
        </h1>
        <p className={styles.heroSub}>
          Not with a bigger paycheck. Here's the exact order I followed to pay off $70,000 of debt in 24 months.
        </p>
        <Pic
          src="collage"
          w={1400}
          h={776}
          priority
          className={styles.heroImg}
          alt="The Financial Comeback System guide, 5-step roadmap, fill-in worksheets, progress checklist, and the Financial Comeback app"
        />
        <p className={styles.lead}>
          The Financial Comeback System is{" "}
          <strong className={styles.coral}>the simple 5-step plan I'd follow if I had to start over today</strong>.
          It works even if you barely have anything left after bills, you've tried budgeting before and quit,
          or you don't know which debt to pay first <em>(one-time payment, yours to keep)</em>.
        </p>
        <PriceLine />
        <Cta>GET THE FINANCIAL COMEBACK SYSTEM FOR $37!</Cta>
      </section>

      {/* 2. Story: image left, text right */}
      <section className={`${styles.sec} ${styles.white}`}>
        <div className={styles.split}>
          <figure className={styles.splitImg}>
            <Pic src="pdf-cover" w={600} h={900} className={styles.cover} alt="The Financial Comeback System guide cover" />
            <figcaption className={styles.caption}>
              The Financial Comeback System: the exact order I followed, in one 61-page guide.
            </figcaption>
          </figure>
          <div className={styles.splitText}>
            <h2 className={styles.h2Dark}>
              I'm not a finance pro. I'm an Army vet with two kids under two, and this is how I{" "}
              <span className={styles.coral}>got out from under $85,000.</span>
            </h2>
            <p className={styles.body}>
              I make about $60,000 a year. No windfall, no big raise. At my worst, I owed over $85,000. Most of it
              was from online business courses I bought and never used, plus student loans and a used car loan,
              and most of it was at over 20% interest.{" "}
              <strong>
                So I built a simple system: four bank accounts, a budget my wife and I go over every month, a
                cushion for surprises, and the right payoff order. I call the method CCC: Cover, Cushion, Crush.
              </strong>{" "}
              For the first time, I've put the whole thing into one guide, step by step, in the exact order I'd
              do it again.
            </p>
            <Cta coral>YES, I WANT THE FINANCIAL COMEBACK SYSTEM!</Cta>
          </div>
        </div>
      </section>

      {/* 3. What's included box */}
      <section className={`${styles.sec} ${styles.blush} ${styles.boxSec}`}>
        <div className={styles.box}>
          <Pic src="collage" w={1400} h={776} className={styles.boxImg} alt="Everything inside The Financial Comeback System" />
          <h2 className={styles.boxTitle}>What's Included In The Financial Comeback System?</h2>
          <ul className={styles.checks}>
            {INCLUDED.map((item) => (
              <li key={item.lead}>
                <Check />
                <p>
                  <strong className={styles.green}>{item.lead}</strong> {item.text}
                </p>
              </li>
            ))}
          </ul>
          <p className={styles.price}>
            Total value <s className={styles.strike}>$97</s> <span className={styles.priceNow}>Today: $37</span>
          </p>
          <div className={styles.boxBtn}>
            <Cta>I'M READY TO START!</Cta>
          </div>
        </div>
      </section>

      {/* 4. Bonus */}
      <section className={`${styles.sec} ${styles.white}`}>
        <h2 className={styles.bonusTitle}>
          <strong className={styles.green}>BONUS:</strong> Your first month of the Financial Comeback OS app is
          free…<strong className={styles.coral}> included with your purchase.</strong>
        </h2>
        <Pic
          src="item-3-app"
          w={700}
          h={520}
          className={styles.dashedImg}
          alt="The Financial Comeback app on a phone"
        />
        <p className={styles.centerBody}>
          I built the app so budgeting takes minutes, not a weekend with a spreadsheet. A guided "Comeback Path"
          walks you through the same 5 steps. It has a CCC budget, a spending tracker, emergency-fund progress,
          and a debt tracker that puts your debts in payoff order for you. Scan the QR code in the guide to
          start at financialcomeback.app.
        </p>
        <p className={styles.fine}>
          Your first month is free. After that it's $9/month, and you can cancel anytime in Settings. The app is
          optional, because the worksheets work on their own.
        </p>
        <Cta>GET THE SYSTEM + MY FREE APP MONTH!</Cta>
      </section>

      {/* 5. How it works */}
      <section className={`${styles.sec} ${styles.blush}`}>
        <h2 className={styles.h2Coral}>Here's how it works:</h2>
        <div className={styles.steps}>
          <div className={styles.step}>
            <span className={styles.stepNum}>1</span>
            <p className={styles.stepTitle}>Cover.</p>
            <p className={styles.stepSmall}>
              Your bills and your everyday personal spending. Minimum debt payments live here too.
            </p>
          </div>
          <Arrow />
          <div className={styles.step}>
            <span className={styles.stepNum}>2</span>
            <p className={styles.stepTitle}>Cushion.</p>
            <p className={styles.stepSmall}>
              Your savings. The safety net that keeps a surprise off your credit card.
            </p>
          </div>
          <Arrow />
          <div className={styles.step}>
            <span className={styles.stepNum}>3</span>
            <p className={styles.stepTitle}>Crush.</p>
            <p className={styles.stepSmall}>
              Extra money on top of your minimum payments, to wipe out debt faster.
            </p>
          </div>
        </div>
        <p className={styles.italicLine}>
          Every dollar you bring home goes into one of three buckets.{" "}
          <strong>Income − Cover − Cushion = Crush.</strong>
        </p>
        <Cta>I'M READY TO GET STARTED!</Cta>
      </section>

      {/* 6. Proof */}
      <section className={`${styles.sec} ${styles.white}`}>
        <h2 className={styles.h2Coral}>
          For example: here's what paid off looks like in my own accounts:
        </h2>
        <Pic
          src="proof-collage"
          w={829}
          h={1024}
          className={styles.proofImg}
          alt="Mark's redacted payoff screenshots: used vehicle loan paid off, Visa Platinum paid off and closed, Chase Freedom paid off and closed, $8,999.80 in payment plans paid in full"
        />
        <Cta>GET THE FINANCIAL COMEBACK SYSTEM FOR $37!</Cta>
        <p className={styles.note}>
          <strong>
            <em>Note:</em>
          </strong>{" "}
          <em>
            My own results. They're not typical and not guaranteed. Yours will depend on your income, expenses,
            debts, interest rates, and effort.
          </em>
        </p>
      </section>

      {/* 7. Coral band */}
      <section className={styles.band}>
        <p>
          You can read the guide <strong>in an evening</strong> and set up your accounts in a week or two.
        </p>
      </section>

      {/* 8. Objection: image left */}
      <section className={`${styles.sec} ${styles.blush}`}>
        <div className={styles.split}>
          <div className={styles.splitImg}>
            <Pic src="item-4-worksheets" w={700} h={520} className={styles.dashedFrame} alt="Six fill-in worksheets" />
          </div>
          <div className={styles.splitText}>
            <h2 className={styles.h2Big}>
              <span className={styles.coral}>But what if I barely have anything left after bills?</span>{" "}
              <span className={styles.green}>Can this still work for me?</span>
            </h2>
            <p className={styles.bodySm}>
              I've thought that too. That's why this system doesn't start with your debt. It starts with seeing
              your money, and every step sets up the next one.{" "}
              <strong>I built this on about $60,000 a year with two babies at home.</strong> Step 3 is about
              working with the money you already have, not a raise you don't have yet. Some steps take a couple of
              weeks. Step 3 took me a few months. Go at your pace, just don't skip ahead.
            </p>
          </div>
        </div>
      </section>

      {/* 9. Benefits, two columns */}
      <section className={`${styles.sec} ${styles.mint}`}>
        <h2 className={styles.h2Green}>The Financial Comeback System will help you…</h2>
        <div className={styles.twoCol}>
          {[HELPS_LEFT, HELPS_RIGHT].map((col, i) => (
            <ul key={i} className={styles.miniChecks}>
              {col.map((t) => (
                <li key={t}>
                  <Check />
                  <p>{t}</p>
                </li>
              ))}
            </ul>
          ))}
        </div>
        <p className={styles.italicLine}>…one step at a time.</p>
        <Cta>YES, I WANT THE FINANCIAL COMEBACK SYSTEM!</Cta>
      </section>

      {/* 10. Question section: image left */}
      <section className={`${styles.sec} ${styles.white}`}>
        <div className={styles.split}>
          <div className={styles.splitImg}>
            <Pic src="item-2-roadmap" w={700} h={520} className={styles.flatImg} alt="The 5-step roadmap" />
          </div>
          <div className={styles.splitText}>
            <h2 className={styles.h2Big}>
              <span className={styles.coral}>Where my family is today:</span>
            </h2>
            <p className={styles.bodySm}>
              We're not completely debt free yet. We still have some things to pay off. But I've paid off and
              closed two of my three credit cards, paid off all my Affirm loans, and paid off my car. Once our debt
              is gone, we're going to put more into our kids' investment accounts and our retirement.
            </p>
            <p className={styles.boldLine}>
              We're not perfect, but we have a vision, and because of this system, it's within reach.
            </p>
          </div>
        </div>
        <h2 className={`${styles.h2Coral} ${styles.afterSplit}`}>
          You don't just beat debt once. This system keeps your debt smart, so you're running it instead of it
          running you.
        </h2>
      </section>

      {/* 11. Inside, row by row */}
      <section className={`${styles.rowsHead} ${styles.mint}`}>
        <h2 className={styles.h2Dark2}>A closer look at what's inside the guide:</h2>
      </section>
      <section className={`${styles.row} ${styles.mint}`}>
        <div className={styles.rowText}>
          <h3>Every step, in the exact order I'd do it again:</h3>
          <p>
            <strong>
              <em>The 61-page guide:</em>
            </strong>{" "}
            <em>each step has a goal, a short checklist, and an FAQ for when life gets messy.</em>
          </p>
        </div>
        <Arrow />
        <Pic src="item-1-guide" w={700} h={520} className={styles.rowImg} alt="The Financial Comeback System guide" />
      </section>
      <section className={`${styles.row} ${styles.rowRev} ${styles.blush}`}>
        <Pic src="item-5-checklist" w={700} h={520} className={styles.rowImg} alt="The Financial Comeback System progress checklist" />
        <Arrow color="#1F7A5A" flip />
        <div className={styles.rowText}>
          <h3 className={styles.coral}>Fifteen milestones, from "four accounts open" to "debt free!":</h3>
          <p>
            <strong>
              <em>The progress checklist:</em>
            </strong>{" "}
            <em>write the date you hit each one, stick it on the fridge, and check them off together.</em>
          </p>
        </div>
      </section>

      {/* 12. FAQ */}
      <section className={`${styles.sec} ${styles.white}`}>
        <h2 className={styles.h2Coral}>Questions I get asked a lot:</h2>
        <ul className={styles.faq}>
          {FAQ.map((f) => (
            <li key={f.q}>
              <Check />
              <p>
                <strong className={styles.green}>{f.q}</strong> {f.a}
              </p>
            </li>
          ))}
        </ul>
        <Cta>GET THE FINANCIAL COMEBACK SYSTEM FOR $37!</Cta>
      </section>

      {/* 13. Final close */}
      <section className={`${styles.sec} ${styles.blush} ${styles.final}`}>
        <p className={styles.finalText}>
          I paid off $70,000 in 24 months on a $60,000 salary.{" "}
          <strong className={styles.coral}>
            <u>Not with a bigger paycheck.</u> With four accounts, an accurate budget, a cushion, and the right
            payoff order.
          </strong>
        </p>
        <PriceLine />
        <Cta>GET THE FINANCIAL COMEBACK SYSTEM FOR $37!</Cta>
        <p className={styles.fine}>
          $37 one-time payment · Instant access · 30-day money-back guarantee
        </p>
      </section>

      {/* Footer */}
      <footer className={styles.footer}>
        <p className={styles.footLinks}>
          <a href="https://domoremethod.mysamcart.com/privacy-policy">Privacy Policy</a> |{" "}
          <a href="https://domoremethod.mysamcart.com/terms-of-service">Terms of Service</a> |{" "}
          <Link href="/privacy">App Privacy</Link> | <Link href="/terms">App Terms</Link> |{" "}
          <a href="mailto:mark@financialcomeback.app">mark@financialcomeback.app</a>
        </p>
        <p>© 2026 Financial Comeback with Mark. All Rights Reserved.</p>
        <p>
          This product provides educational information and budgeting tools. It is not personalized financial,
          legal, or tax advice. Results shown are my personal experience. They are not typical and not guaranteed,
          and individual results vary based on income, expenses, debt, interest rates, effort, and circumstances.
        </p>
        <p>
          This site is not a part of the Facebook website or Facebook Inc. Additionally, this site is NOT endorsed
          by Facebook in any way. FACEBOOK is a trademark of FACEBOOK, Inc.
        </p>
      </footer>
    </div>
  );
}
