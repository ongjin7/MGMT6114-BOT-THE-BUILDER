import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { BotMascot } from "@/components/brand";
import { Expandable } from "@/components/Lightbox";

export const metadata = { title: "User Guide — BOT the Builder" };

/** The user guide: plain content, no AI calls, readable without signing in. */
export default function GuidePage() {
  return (
    <AppShell>
      <article className="pb-24">
        {/* ---------------- always-visible way back (sits under the site header while scrolling) ---------------- */}
        <div className="sticky top-16 z-20 border-b border-ink/[0.06] bg-paper/90 backdrop-blur-md">
          <div className="page-wrap flex h-14 items-center justify-between gap-6">
            <Link
              href="/"
              className="group inline-flex min-h-10 items-center gap-2 rounded-full bg-ink py-2 pl-3 pr-4 text-[0.9rem] font-semibold text-paper shadow-[0_10px_24px_-16px_rgba(28,29,36,.9)] transition hover:bg-cobalt"
            >
              <span aria-hidden className="flex h-6 w-6 items-center justify-center rounded-full bg-signal text-ink transition group-hover:-translate-x-0.5">←</span>
              Back to My Studio
            </Link>
            <nav aria-label="Jump to a section" className="hidden items-center gap-1 lg:flex">
              {[
                ["Modes", "#modes"],
                ["Setup", "#setup"],
                ["SPARK", "#spark"],
                ["REMIX", "#remix"],
                ["BUILD", "#build"],
                ["Gallery", "#gallery"],
                ["Demo journeys", "#journeys"],
                ["FAQ", "#faq"],
              ].map(([label, href]) => (
                <a key={href} href={href} className="rounded-full px-3 py-1.5 text-[0.85rem] font-medium text-ink-2 transition hover:bg-cobalt-50 hover:text-cobalt">
                  {label}
                </a>
              ))}
            </nav>
          </div>
        </div>

        {/* ---------------- intro ---------------- */}
        <header className="page-wrap grid items-end gap-8 pb-9 pt-9 lg:grid-cols-[1.3fr_1fr] lg:pt-12">
          <div className="animate-rise">
            <p className="eyebrow text-cobalt">User guide</p>
            <h1 className="mt-3 max-w-[16ch] font-display text-[clamp(2.6rem,5.4vw,4.8rem)] font-extrabold leading-[0.94] tracking-[-0.02em]">
              From a brief to a building concept.
            </h1>
            <p className="mt-6 max-w-[58ch] text-[1.1rem] leading-relaxed text-ink-2">
              BOT the Builder helps you explore early architectural ideas. You borrow ideas from unexpected places, blend them into
              concepts, and build the strongest one into a presented design. BOT suggests and draws; you choose, combine and decide.
            </p>
          </div>
          <div className="flex items-end gap-4 lg:justify-end">
            <BotMascot className="h-28 w-24 shrink-0" mood="idle" />
            <p className="editorial max-w-[24ch] pb-2 text-[1.25rem] leading-snug text-ink-2">A Demo session takes about five minutes. Start there.</p>
          </div>
        </header>

        {/* ---------------- the journey at a glance ---------------- */}
        <nav aria-label="Guide contents" className="page-wrap">
          <ol className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              ["01", "Project Setup", "Tell BOT about the site, people and vision.", "#setup"],
              ["02", "SPARK", "Pick ingredients and blend them.", "#spark"],
              ["03", "REMIX", "Choose concepts and transform them.", "#remix"],
              ["04", "BUILD", "Review, refine and approve.", "#build"],
              ["05", "Concept Gallery", "Your concept sheet and views.", "#gallery"],
            ].map(([n, title, line, href], i) => (
              <li key={href} className={i === 4 ? "col-span-2 lg:col-span-1" : undefined}>
                <a href={href} className="group flex h-full flex-col rounded-2xl bg-white p-4 ring-1 ring-ink/10 sm:p-5 transition hover:-translate-y-0.5 hover:ring-cobalt">
                  <span className="eyebrow text-cobalt">{n}</span>
                  <span className="mt-2 font-display text-xl font-bold uppercase leading-none">{title}</span>
                  <span className="mt-2 text-[0.95rem] text-ink-2">{line}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {/* ---------------- modes ---------------- */}
        <Section id="modes" n="00" title="Demo or Live AI" lead="Choose when you press Start creating on My Studio.">
          <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1">
            <div className="rounded-2xl bg-white p-6 ring-1 ring-ink/10">
              <h3 className="font-display text-2xl font-bold uppercase">Demo Mode</h3>
              <p className="mt-2 text-[1.05rem] font-semibold leading-snug text-ink">
                Explore BOT using previously generated architectural concepts and images. You can experiment with the interface, but outputs are pre-generated.
              </p>
              <ul className="mt-3 space-y-2 text-[1rem] leading-relaxed text-ink-2">
                <li>Free, with no access code.</li>
                <li>Follow one of four guided demo journeys, or start from a brief and click around freely.</li>
                <li>Demo builds aren&apos;t saved to Your Projects.</li>
              </ul>
            </div>
            <div className="rounded-2xl bg-ink p-6 text-paper">
              <h3 className="flex items-center gap-2 font-display text-2xl font-bold uppercase">
                Live AI Mode <span className="rounded-full bg-signal px-2 py-0.5 font-sans text-xs font-semibold normal-case text-ink">Access code</span>
              </h3>
              <p className="mt-2 text-[1.05rem] font-semibold leading-snug">
                Create an original architectural concept based on your own brief, inspirations and creative decisions.
              </p>
              <ul className="mt-3 space-y-2 text-[1rem] leading-relaxed text-paper/80">
                <li>Uses paid AI credit, so it needs the access code from the BOT team.</li>
                <li>Saved builds appear in Your Projects, where everyone using the app can see them.</li>
              </ul>
            </div>
          </div>
          <Shot src="/guide/start.webp" alt="My Studio with Start creating open: Demo Mode, Live AI Mode and the demo journeys" caption="My Studio → Start creating. Pick a mode; in Demo Mode, pick a guided journey or Start from a brief." />
          </div>
        </Section>

        {/* ---------------- setup ---------------- */}
        <Section id="setup" n="01" title="Project Setup" lead="The brief sets the boundaries for exploration. It doesn't need to describe the building.">
          <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
            <Steps
              items={[
                <>Three fields are required: <strong>Building type</strong>, who you&apos;re designing for, and the key spaces. Leave anything you haven&apos;t decided blank; BOT will explore it with you.</>,
                <>Use <strong>Load a sample brief</strong> for a ready-made project, or <strong>Clear all</strong> to start over.</>,
                <>Add <strong>site references</strong>: site plans, location maps, aerial images or photos. In Live AI Mode BOT reads them.</>,
                <>Set the two sliders: <strong>Function</strong> (how much space efficiency matters) and <strong>Aesthetic ambition</strong> (how far to push creativity).</>,
                <>Press <strong>Let&apos;s spark something</strong>.</>,
              ]}
            />
            <div className="grid gap-8">
              <Shot src="/guide/setup.webp" alt="Project Setup: the brief with The Site, The People and The Vision" caption="In a demo journey the brief is shown as it was in the original Live run, and can't be edited." />
            </div>
          </div>
        </Section>

        {/* ---------------- spark ---------------- */}
        <Section id="spark" n="02" title="SPARK — Borrow" lead="Collect ideas from near and far, then blend them.">
          <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
            <Steps
              items={[
                <>Each card is an <strong>ingredient</strong>: an idea from architecture, nature, culture or everyday life, with what it would look like in your building.</>,
                <>Tap or drag cards into <strong>the Blender</strong>. One is enough; two or three make it interesting. BOT tells you what the mix could become.</>,
                <><strong>Shuffle</strong> shows more ingredients. <strong>Surprise Me</strong> adds a wildcard from far away. <strong>My Own Idea</strong> adds yours; a short phrase is plenty.</>,
                <>Press <strong>Blend my ideas</strong> (<strong>Let&apos;s create</strong> with a single ingredient) to see three concepts.</>,
              ]}
            />
            <div className="grid gap-8">
              <Shot src="/guide/spark.webp" alt="SPARK: ingredient cards on the left and the Blender on the right" caption="Cards marked Yours are your own ideas; Wildcard cards came from Surprise Me." />
            </div>
          </div>
        </Section>

        {/* ---------------- remix ---------------- */}
        <Section id="remix" n="03" title="REMIX — Blend" lead="Pick a direction, then push it somewhere new.">
          <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
            <Steps
              items={[
                <>BOT proposes three concepts, from close to practice to unconventional. Select <strong>one</strong>, or <strong>two</strong> to combine. Open <strong>Why this works</strong> for the reasoning.</>,
                <>Add any of the creative tools.</>,
                <><strong>Continue with this concept</strong> develops it as it is. <strong>Remix my design</strong> applies your tools and shows the transformation.</>,
              ]}
            />
            <ul aria-label="Creative tools" className="grid gap-2 sm:grid-cols-2">
              {[
                ["Fuse it", "Combine two architectural concepts"],
                ["Borrow it", "Borrow a working principle from another domain"],
                ["Go wild", "Explore an unexpected architectural direction"],
                ["Break it", "Challenge an established design assumption"],
                ["My twist", "Introduce your own design modification"],
              ].map(([t, d]) => (
                <li key={t} className="rounded-xl bg-white px-4 py-3 text-[1rem] ring-1 ring-ink/10">
                  <span className="font-semibold text-ink">{t}</span> <span className="text-ink-2">— {d}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-8 grid gap-8 lg:grid-cols-2">
            <Shot src="/guide/remix-concepts.webp" alt="REMIX: three concept sketches to choose from" caption="Three concepts, each with its own sketch." />
            <Shot src="/guide/remix-reveal.webp" alt="REMIX: before, creative action and after" caption="The transformation: before → creative action → after, with what changed and why it matters. Undo or remix again if it isn't right." />
          </div>
        </Section>

        {/* ---------------- build ---------------- */}
        <Section id="build" n="04" title="BUILD" lead="BOT reviews the design and raises its biggest open question.">
          <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
            <Steps
              items={[
                <>Read the <strong>key design challenge</strong>. Pick a suggested refinement or write <strong>My own solution</strong>, then <strong>Apply refinement</strong> to make a new version. Or keep the design as it is.</>,
                <>The <strong>design scorecard</strong> rates originality, interestingness, usefulness, integrative depth and preliminary feasibility out of 5. It&apos;s an indicative AI assessment, not professional validation.</>,
                <>Press <strong>Bring it to life</strong> to approve the design and open the Concept Gallery.</>,
              ]}
            />
            <div className="grid gap-8">
              <Shot src="/guide/build.webp" alt="BUILD: the concept on the drawing board, the design challenge and refinements" caption="In a demo journey, follow the run's own refinement so the gallery images match the design." />
            </div>
          </div>
        </Section>

        {/* ---------------- gallery ---------------- */}
        <Section id="gallery" n="05" title="Concept Gallery" lead="Your approved concept, presented.">
          <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
            <Steps
              items={[
                <>The <strong>concept sheet</strong> shows the whole building and the idea behind it. Switch to <strong>Day</strong>, <strong>Night</strong> and <strong>Rain</strong> views of the same building. In Live AI Mode these views are made when you ask for them.</>,
                <>Open any image at full size or download it.</>,
                <>Scroll down for how the concept evolved, the scorecard and the design record: which ideas came from you and which from BOT.</>,
                <>In Live AI Mode, <strong>Save project build</strong> adds it to Your Projects. <strong>Back to Creative Studio</strong> returns to the design steps.</>,
              ]}
            />
            <div className="grid gap-8">
              <Shot src="/guide/gallery.webp" alt="Concept Gallery: the concept sheet with Day, Night and Rain views" caption="The images are AI concept visualisations for early design discussion — not engineering, planning or survey drawings." />
            </div>
          </div>
        </Section>

        {/* ---------------- demo journeys ---------------- */}
        <Section id="journeys" n="06" title="The demo journeys" lead="Four complete Live AI runs you can replay for free.">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[
              ["LKCSB — Residential Transformation", "Turning SMU's Lee Kong Chian School of Business into homes. Shows Fuse It: Cloister Spine and Verandah Weave combined into Verandah Cloister."],
              ["The Tidal Canopy — Sentosa Resort", "A resort hotel on the Singapore Oceanarium site. Shows Break It: Layered Promenade challenged into Cipher Promenade."],
              ["Garden Oasis — Mixed-Use Development", "Shops, offices, a hotel and apartments by Jurong Lake. Shows Go Wild + My Twist, then a BUILD refinement into Layered Water Court."],
              ["Healing Current — Wellness Hospital", "A lakeside general hospital built around recovery. Shows Fuse It + Go Wild + My Twist, then the architect's own safety refinement."],
            ].map(([t, d]) => (
              <div key={t} className="rounded-2xl bg-white p-6 ring-1 ring-ink/10">
                <h3 className="font-display text-xl font-bold uppercase leading-tight">{t}</h3>
                <p className="mt-2 text-[1rem] leading-relaxed text-ink-2">{d}</p>
              </div>
            ))}
          </div>
          <p className="mt-5 max-w-[70ch] text-[1rem] leading-relaxed text-ink-2">
            Each journey shows a blue banner with the next step and a button to follow it. You can also make your own choices; in Demo Mode BOT
            will still finish on a design from a saved run, so the images always match.
          </p>
        </Section>

        {/* ---------------- good to know ---------------- */}
        <Section id="faq" n="07" title="Good to know">
          <dl className="grid gap-x-10 gap-y-6 md:grid-cols-2">
            {[
              ["Who can see saved projects?", "Your Projects is one shared library: everyone who uses the app sees every saved Live AI build. Deleting one needs the Live AI access code."],
              ["What is Design DNA?", "The record of your design: the inspirations you started from, and the architectural principles and features they turned into."],
              ["A step is taking a while.", "Live AI steps can take up to a minute or two, especially drawings. BOT shows what it's doing and offers a retry if something fails. Your earlier work is kept."],
              ["Can I change my mind?", "Yes. Undo and Remix again in REMIX, Back to Remix in BUILD, and Edit inspirations to return to SPARK."],
            ].map(([q, a]) => (
              <div key={q}>
                <dt className="font-semibold text-ink">{q}</dt>
                <dd className="mt-1 text-[1rem] leading-relaxed text-ink-2">{a}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <div className="page-wrap mt-14">
          <div className="flex flex-col items-start gap-5 rounded-[28px] bg-white px-7 py-8 ring-1 ring-ink/10 sm:flex-row sm:items-center sm:justify-between sm:px-10">
            <div>
              <p className="font-display text-[clamp(1.6rem,3vw,2.2rem)] font-extrabold uppercase leading-none">
                Borrow. Blend. <span className="text-cobalt">Build.</span>
              </p>
              <p className="editorial mt-2 text-[1.15rem] text-ink-2">Where architectural creativity meets play.</p>
            </div>
            <Link href="/" className="group inline-flex items-center gap-3 rounded-full bg-ink py-3.5 pl-6 pr-3.5 font-mono text-sm uppercase tracking-[0.14em] text-paper transition hover:bg-cobalt">
              Start creating
              <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-signal text-ink transition group-hover:translate-x-1">→</span>
            </Link>
          </div>
        </div>
      </article>
    </AppShell>
  );
}

function Section({ id, n, title, lead, children }: { id: string; n: string; title: string; lead?: string; children: ReactNode }) {
  return (
    <section id={id} className="page-wrap scroll-mt-32 pt-12 lg:pt-16">
      <div className="flex items-baseline gap-4 border-b border-ink/10 pb-4">
        <span className="eyebrow w-8 shrink-0 text-cobalt">{n}</span>
        <div>
          <h2 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-extrabold uppercase leading-none tracking-tight">{title}</h2>
          {lead && <p className="mt-2 text-[1.05rem] text-ink-2">{lead}</p>}
        </div>
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="grid max-w-[70ch] gap-4">
      {items.map((it, i) => (
        <li key={i} className="flex gap-4 text-[1.05rem] leading-relaxed text-ink-2 [&_strong]:font-semibold [&_strong]:text-ink">
          <span aria-hidden className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-signal font-mono text-xs font-bold text-ink">
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">{it}</div>
        </li>
      ))}
    </ol>
  );
}

function Shot({ src, alt, caption, className = "" }: { src: string; alt: string; caption: string; className?: string }) {
  return (
    <figure className={className}>
      <Expandable fullSrc={src} alt={alt} caption={caption} className="overflow-hidden rounded-2xl bg-white shadow-[0_30px_60px_-40px_rgba(23,37,143,.55)] ring-1 ring-ink/10 transition hover:ring-cobalt">
        <Image src={src} alt={alt} width={1440} height={950} sizes="(min-width: 1024px) 60vw, 100vw" className="h-auto w-full" />
      </Expandable>
      <figcaption className="mt-3 max-w-[80ch] text-[0.95rem] text-ink-2">{caption}</figcaption>
    </figure>
  );
}
