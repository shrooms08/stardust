import { CODE_URL, CONTRACT_URL, SHOPS } from "@/lib/config";
import { formatMoney, roundUpOf } from "@/lib/money";
import { Dust } from "./dust";
import { Figure } from "./figure";
import { Icon, type IconName } from "./icon";
import { CreateWalletButton, EntryButtons } from "./landing-actions";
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

/** What signed-out visitors see. */
export function Landing() {
  return (
    <div className="lp" id="top">
      <header>
        <PauseOffscreen className="lhero on-dark">
          <Dust on="dark" count={34} />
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
          <div className="pglow lpill">
            <Logo size={48} />
          </div>
          <h1 className="tag">Your spare change, saved in the stars.</h1>
          <p className="sub">
            Pay as normal. Every payment rounds up, and the difference is saved for you.
          </p>
          <EntryButtons />
          <p className="fine">No seed phrase. No fees. Uses your fingerprint or face.</p>
          <PhonePreview />
        </PauseOffscreen>
      </header>
      <main>
        <PauseOffscreen className="lwrap">
          <Dust on="pale" count={16} seed={11} />
          <section className="lsec" id="how">
            <h2>How it works</h2>
            <div className="g3">
              {STEPS.map(({ icon, title, text }) => (
                <div className="card" key={title}>
                  <span className="step">
                    <Icon name={icon} size={22} />
                  </span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              ))}
            </div>
          </section>
        </PauseOffscreen>
        <PauseOffscreen className="ldark on-dark">
          <Dust on="dark" count={22} seed={23} />
          <h2>One day of spare change</h2>
          <div className="rcpt">
            {ONE_DAY.map((shop) => (
              <div className="rrow" key={shop.id}>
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
                <Figure value={ONE_DAY.reduce((sum, shop) => sum + roundUpOf(shop.price), 0n)} />
              </span>
            </div>
          </div>
        </PauseOffscreen>
        <PauseOffscreen className="lwrap">
          <Dust on="pale" count={16} seed={41} />
          <section className="lsec" id="real">
            <h2>What&apos;s real</h2>
            <div className="g3">
              {REAL.map((text) => (
                <div className="card" key={text}>
                  <p className="big-p">{text}</p>
                </div>
              ))}
            </div>
            <div className="links">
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
      <footer className="foot">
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
  );
}

const SAMPLE = ONE_DAY.slice(0, 2);
const SAMPLE_TOTAL = SAMPLE.reduce((sum, shop) => sum + roundUpOf(shop.price), 0n);

/** A picture of the Savings screen after a coffee and a lunch, made from the real components. */
function PhonePreview() {
  return (
    <div className="device" role="img" aria-label="The Savings screen of Stardust on a phone">
      <div className="screen" aria-hidden="true" inert>
        <Notice />
        <div className="hero-gap" />
        <SavingsHero
          stage={2}
          total={<Figure value={SAMPLE_TOTAL} />}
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
  );
}
