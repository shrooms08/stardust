import type { CSSProperties } from "react";
import { CODE_URL, CONTRACT_URL, SHOPS } from "@/lib/config";
import { formatMoney, roundUpOf } from "@/lib/money";
import { Dust } from "./dust";
import { StillRoll } from "./figure";
import { PhoneTotal } from "./phone-total";
import { Icon, type IconName } from "./icon";
import { CreateWalletButton, EntryButtons } from "./landing-actions";
import { StarLayer } from "./star-layer";
import { Story } from "./story";
import { LandingMotion, LINES_SCRIPT } from "./landing-motion";
import { Notice } from "./notice";
import { PauseOffscreen } from "./pause-offscreen";
import { SavingsHero } from "./savings-view";
import { Logo } from "./star";

const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: "pay", title: "Pay", text: "You pay 3.40 for coffee" },
  { icon: "up", title: "Round up", text: "0.60 is set aside automatically" },
  { icon: "star", title: "Watch it grow", text: "Your savings earn yield until you take them out" },
];
const REAL = [
  "Live on Stellar testnet with test dollars, not real money.",
  "Your savings sit under your own wallet. Stardust never holds them.",
  "Open source. Unaudited hackathon code.",
];
const ONE_DAY = SHOPS.slice(0, 3);

/**
 * Each word in its own mask, so lines can rise from behind a clipped edge. The words of a line share
 * `--l`, set by LINES_SCRIPT and components/landing-motion.tsx once the lines are known.
 */
function Words({ text }: { text: string }) {
  return text.split(" ").map((word, index) => (
    <span key={index}>
      {index > 0 && " "}
      <span className="w">
        <span>{word}</span>
      </span>
    </span>
  ));
}

/**
 * What signed-out visitors see. Its motion is in styles/motion.css: the opening plays from the first
 * paint, the scroll effects follow the page's own scrolling, and components/landing-motion.tsx adds
 * the entrances and pointer effects once scripts run. Without scripts everything is simply in place.
 */
export function Landing() {
  return (
    <>
      <StarLayer />
      <div className="lmenu on-dark">
        <div className="menu">
          <a className="brand" href="#top">
            <Logo size={30} />
            Stardust
          </a>
          <nav aria-label="Sections">
            <a href="#how">How it works</a>
            <a href="#real">What&apos;s real</a>
          </nav>
          <CreateWalletButton className="btn w sm" />
        </div>
      </div>
      <div className="lp" id="top">
        <LandingMotion />
        <header data-tl="exit">
          <PauseOffscreen className="lhero on-dark sl">
            <Dust on="dark" count={0} />
            <HeroArms />
            <div className="menu-space" />
            <div className="pglow lpill">
              <span className="sheen" />
              <Logo size={48} />
            </div>
            <h1 className="tag">
              <Words text="Your spare change, saved in the stars." />
            </h1>
            <script dangerouslySetInnerHTML={{ __html: LINES_SCRIPT }} />
            <p className="sub">
              Pay as normal. Every payment rounds up, and the difference is saved for you.
            </p>
            <EntryButtons />
            <p className="fine">No seed phrase. No fees. Uses your fingerprint or face.</p>
            <PhonePreview />
            <p className="example">Example</p>
          </PauseOffscreen>
        </header>
        <main>
          <PauseOffscreen className="lwrap" data-tl="">
            <Dust on="pale" count={0} />
            <section className="lsec" id="how">
              <h2 className="ink sl" data-rv="" data-tl="">
                <Words text="How it works" />
              </h2>
              <div className="g3 steps" data-rv="">
                <span className="thread" aria-hidden="true" />
                {STEPS.map(({ icon, title, text }, index) => (
                  <div className="card" key={title} style={{ "--i": index } as CSSProperties}>
                    <span className="step">
                      <Icon name={icon} size={22} />
                    </span>
                    <h3 className="ink sl" data-tl="">
                      {title}
                    </h3>
                    <p className="ink sl" data-tl="">
                      {text}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </PauseOffscreen>
          <PauseOffscreen className="ldark on-dark" data-tl="">
            <Dust on="dark" count={0} />
            <h2 className="ink sl" data-rv="" data-tl="">
              <Words text="One day of spare change" />
            </h2>
            <p className="example">Example</p>
            <Story
              fallback={
                <div className="rcpt" data-rv="">
                  {ONE_DAY.map((shop, index) => (
                    <div className="rrow" key={shop.id} style={{ "--i": index } as CSSProperties}>
                      <span>
                        {shop.name}
                        <small>You pay {formatMoney(shop.price)}</small>
                      </span>
                      <span className="ptext">saved {formatMoney(roundUpOf(shop.price))}</span>
                    </div>
                  ))}
                  <div className="rtot">
                    <span className="lbl">Total saved</span>
                    <span className="big pglow">
                      <StillRoll
                        value={ONE_DAY.reduce((sum, shop) => sum + roundUpOf(shop.price), 0n)}
                      />
                    </span>
                  </div>
                </div>
              }
            />
          </PauseOffscreen>
          <PauseOffscreen className="lwrap" data-tl="">
            <Dust on="pale" count={0} />
            <section className="lsec" id="real">
              <h2 className="ink sl" data-rv="" data-tl="">
                <Words text="What's real" />
              </h2>
              <div className="g3" data-rv="">
                {REAL.map((text, index) => (
                  <div className="card" key={text} style={{ "--i": index } as CSSProperties}>
                    <p className="big-p ink sl" data-tl="">
                      {text}
                    </p>
                  </div>
                ))}
              </div>
              <div className="links" data-rv="">
                <a className="btn" href={CODE_URL} target="_blank" rel="noreferrer">
                  View the code
                </a>
                <a className="btn q" href={CONTRACT_URL} target="_blank" rel="noreferrer">
                  View the contract
                </a>
              </div>
            </section>
          </PauseOffscreen>
        </main>
        <footer className="foot" data-rv="">
          <div>
            <span className="chip">
              <Logo size={26} />
            </span>
            Built for Stellar Hacks: Full Orbit
          </div>
          <nav aria-label="Links">
            <a href="#how">How it works</a>
            <a href="#real">What&apos;s real</a>
            <a href={CODE_URL} target="_blank" rel="noreferrer">
              View the code
            </a>
            <a href={CONTRACT_URL} target="_blank" rel="noreferrer">
              View the contract
            </a>
          </nav>
        </footer>
      </div>
    </>
  );
}

const SAMPLE = ONE_DAY.slice(0, 2);
const SAMPLE_TOTAL = SAMPLE.reduce((sum, shop) => sum + roundUpOf(shop.price), 0n);

/** A picture of the Savings screen after a coffee and a lunch, made from the real components. */
function PhonePreview() {
  return (
    <div className="stage" data-tl="">
      <div className="dglow sl" aria-hidden="true" />
      <div className="device sl" role="img" aria-label="The Savings screen of Stardust on a phone">
        <div className="screen" aria-hidden="true" inert>
          <Notice />
          <div className="hero-gap" />
          <SavingsHero
            stage={2}
            total={<PhoneTotal value={SAMPLE_TOTAL} />}
            empty={false}
            roundUps={SAMPLE.length}
            currentValue={SAMPLE_TOTAL + 2n}
            earned={2n}
            action={
              <span className="btn w block mid" style={{ marginTop: 12 }}>
                Withdraw
              </span>
            }
          />
          <div className="sec">
            <b style={{ fontSize: 15, fontWeight: 600 }}>History</b>
            {SAMPLE.toReversed().map((shop, index) => (
              <div className="row" key={shop.id}>
                <span className="ic">
                  <Icon name={shop.id as IconName} />
                </span>
                <span className="t">
                  {shop.name}
                  <small>{["21 Dec, 13:12", "21 Dec, 09:40"][index]}</small>
                </span>
                <span className="r">saved {formatMoney(roundUpOf(shop.price))}</span>
                <span className="go">
                  <Icon name="pay" size={18} />
                </span>
              </div>
            ))}
            <p className="note" style={{ marginTop: 8 }}>
              Older activity isn&apos;t shown. Your totals include everything.
            </p>
          </div>
          <div className="nav">
            <a>
              <Icon name="home" />
              Home
            </a>
            <a>
              <Icon name="pay" />
              Pay
            </a>
            <a aria-current="page">
              <span className="glide" />
              <Icon name="star" />
              <span>Savings</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Arms of a spiral, like the logo's, as page-sized faint lines behind the hero. */
const ARMS = Array.from({ length: 10 }, (_, index) => {
  const start = Math.floor(index / 2) * ((Math.PI * 2) / 5) + (index % 2) * 0.16;
  const growth = Math.log(12) / (2.6 * Math.PI);
  const points: string[] = [];
  for (let turn = 0; turn <= 2.6 * Math.PI; turn += 0.08) {
    const radius = 40 * Math.exp(growth * turn);
    points.push(
      `${(Math.cos(start + turn) * radius).toFixed(1)} ${(Math.sin(start + turn) * radius).toFixed(1)}`,
    );
  }
  return { d: `M${points.join("L")}`, faint: index % 2 === 1 };
});

function HeroArms() {
  return (
    <svg className="arms" viewBox="-500 -500 1000 1000" aria-hidden="true">
      {ARMS.map(({ d, faint }, index) => (
        <path key={index} d={d} className={faint ? "faint" : undefined} />
      ))}
    </svg>
  );
}
