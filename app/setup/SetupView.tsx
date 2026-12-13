"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { BotMascot } from "@/components/brand";
import { SiteReferences, type SiteRef } from "@/components/SiteReferences";
import { Button, ErrorNote } from "@/components/ui";
import { api, ApiError } from "@/lib/client/api";
import { briefSchema } from "@/lib/schemas";
import { EXAMPLE_BRIEF } from "@/lib/example-brief";
import { AESTHETIC_LEVELS, BUILDING_TYPES, FUNCTION_LEVELS, PRIORITY_CHIPS, levelOf, type Level } from "@/lib/brief-guide";

type Form = Record<keyof typeof EMPTY, string>;
const EMPTY = {
  buildingType: "",
  location: "",
  siteDescription: "",
  siteArea: "",
  grossFloorArea: "",
  storeys: "",
  heightLimit: "",
  otherParameters: "",
  userRequirements: "",
  components: "",
  designPriorities: "",
  style: "",
  functionalLevel: "3",
  aestheticLevel: "3",
  mandatoryConstraints: "",
};
const EXAMPLE: Form = EXAMPLE_BRIEF;
const PARAM_KEYS = ["siteArea", "grossFloorArea", "storeys", "heightLimit", "otherParameters"] as const;
const OTHER = "__other__";

const inputCls =
  "mt-2 w-full rounded-xl bg-white px-4 py-3 text-[1rem] text-ink ring-1 ring-ink/15 outline-none transition placeholder:text-ink-3 hover:ring-ink/30 focus:ring-2 focus:ring-cobalt aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-route";

export function SetupView() {
  const router = useRouter();
  const [form, setForm] = useState<Form>(EMPTY);
  const [otherType, setOtherType] = useState(false);
  const [params, setParams] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [custom, setCustom] = useState("");
  const [mode, setMode] = useState<"demo" | "live" | null>(null);
  const [refs, setRefs] = useState<SiteRef[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [phase, setPhase] = useState<null | "creating" | "uploading">(null);
  const [fatal, setFatal] = useState<string | null>(null);

  useEffect(() => {
    api
      .status()
      .then((s) => {
        setMode(s.aiMode);
        // Demo Mode: preload the demonstration brief so a demo starts in one click.
        if (s.aiMode === "demo") {
          setForm((f) => (JSON.stringify(f) === JSON.stringify(EMPTY) ? EXAMPLE : f));
          setParams(true);
        }
      })
      .catch(() => {});
  }, []);

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(EMPTY) || refs.length > 0, [form, refs]);
  useEffect(() => {
    if (!dirty || phase) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, phase]);

  const set = (k: keyof Form) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: "" }));
  };

  async function begin(e: React.FormEvent) {
    e.preventDefault();
    setFatal(null);
    const parsed = briefSchema.safeParse(form);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[String(i.path[0])] ||= i.message;
      setErrors(errs);
      if (PARAM_KEYS.some((k) => errs[k])) setParams(true);
      setTimeout(() => document.getElementById(`f-${Object.keys(errs)[0]}`)?.focus(), 0);
      return;
    }
    try {
      setPhase("creating");
      const { project } = await api.createProject(parsed.data);
      setPhase("uploading");
      for (const [i, r] of refs.entries()) {
        await api.upload(project.id, `ref_${i + 1}`, r.blob, r.width, r.height, r.refType || undefined);
      }
      router.push(`/studio?id=${project.id}`);
    } catch (err) {
      setPhase(null);
      if (err instanceof ApiError && err.issues) {
        setErrors(Object.fromEntries(err.issues.map((i) => [i.path.split(".").pop()!, i.message])));
      }
      setFatal(err instanceof ApiError ? err.message : "Could not create the project. Please retry.");
    }
  }

  /* ---------------- field helpers ---------------- */

  const fieldLabel = (k: string, children: ReactNode, required?: boolean) => (
    <label htmlFor={`f-${k}`} className="block text-[0.95rem] font-semibold text-ink">
      {children}
      {required && (
        <span className="ml-1 text-cobalt" aria-hidden>
          *
        </span>
      )}
      {required && <span className="sr-only"> (required)</span>}
    </label>
  );
  const hint = (k: string, children?: ReactNode) =>
    errors[k] ? (
      <p className="mt-1.5 text-sm text-route">{errors[k]}</p>
    ) : children ? (
      <p id={`f-${k}-hint`} className="mt-1.5 text-sm text-ink-2">
        {children}
      </p>
    ) : null;
  const text = (
    k: keyof Form,
    label: string,
    o: { required?: boolean; area?: boolean; placeholder?: string; hint?: ReactNode; number?: boolean } = {},
  ) => (
    <div>
      {fieldLabel(k, label, o.required)}
      {o.area ? (
        <textarea
          id={`f-${k}`}
          value={form[k]}
          onChange={(e) => set(k)(e.target.value)}
          placeholder={o.placeholder}
          rows={2}
          aria-invalid={!!errors[k]}
          aria-required={o.required}
          className={`${inputCls} min-h-[4.5rem] resize-none [field-sizing:content]`}
        />
      ) : (
        <input
          id={`f-${k}`}
          value={form[k]}
          onChange={(e) => set(k)(o.number ? e.target.value.replace(/[^\d.]/g, "") : e.target.value)}
          placeholder={o.placeholder}
          inputMode={o.number ? "decimal" : undefined}
          aria-invalid={!!errors[k]}
          aria-required={o.required}
          className={inputCls}
        />
      )}
      {hint(k, o.hint)}
    </div>
  );

  const typeChoice = otherType
    ? OTHER
    : (BUILDING_TYPES as readonly string[]).includes(form.buildingType)
      ? form.buildingType
      : form.buildingType
        ? OTHER
        : "";

  const chips = form.designPriorities
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  const hasChip = (c: string) => chips.some((x) => x.toLowerCase() === c.toLowerCase());
  const toggleChip = (c: string) =>
    set("designPriorities")((hasChip(c) ? chips.filter((x) => x.toLowerCase() !== c.toLowerCase()) : [...chips, c]).join(", "));
  const customChips = chips.filter((c) => !(PRIORITY_CHIPS as readonly string[]).some((p) => p.toLowerCase() === c.toLowerCase()));
  const addCustom = () => {
    const c = custom.replace(/,/g, " ").trim();
    if (c && !hasChip(c)) set("designPriorities")([...chips, c].join(", "));
    setCustom("");
    setCustomOpen(false);
  };

  const paramCount = PARAM_KEYS.filter((k) => form[k].trim()).length;
  const siteDone = !!form.buildingType.trim();
  const peopleDone = !!form.userRequirements.trim() && !!form.components.trim();
  const visionDone = chips.length > 0 || !!form.style.trim() || !!form.mandatoryConstraints.trim();

  return (
    <AppShell>
      <form onSubmit={begin} noValidate className="mx-auto grid max-w-6xl gap-12 px-5 pb-36 pt-10 lg:grid-cols-[190px_1fr]">
        <aside className="hidden lg:block">
          <nav className="sticky top-24 space-y-1" aria-label="Brief sections">
            {(
              [
                ["The site", "s-site", siteDone],
                ["The people", "s-people", peopleDone],
                ["The vision", "s-vision", visionDone],
              ] as const
            ).map(([t, id, ok]) => (
              <a key={id} href={`#${id}`} className="flex items-center gap-3 py-2 text-ink-2 hover:text-cobalt">
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[0.6rem] ${ok ? "bg-cobalt text-white" : "ring-1 ring-ink/25"}`}>
                  {ok ? "✓" : ""}
                </span>
                <span className="font-display text-lg font-bold uppercase">{t}</span>
              </a>
            ))}
          </nav>
        </aside>

        <div className="min-w-0">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-sm font-medium text-ink-2">Project setup</span>
              <h1 className="mt-1 font-display text-[clamp(2.2rem,4vw,3.4rem)] font-extrabold uppercase leading-none tracking-tight">
                The brief
              </h1>
            </div>
            <button
              type="button"
              onClick={() => {
                setForm(EXAMPLE);
                setErrors({});
                setParams(true);
              }}
              className="rounded-full px-4 py-2 text-sm font-medium text-ink-2 ring-1 ring-ink/20 transition hover:text-cobalt hover:ring-cobalt"
            >
              {mode === "demo" ? "↺ Reload demo brief" : "Fill example brief"}
            </button>
          </header>
          <p className="mt-4 max-w-2xl text-[0.95rem] text-ink-2">
            Fields marked <span className="font-semibold text-cobalt">*</span> are needed to start. Everything else is optional — leave
            it open and BOT will explore it with you.
          </p>
          {mode === "demo" && (
            <p className="mt-2 max-w-2xl text-sm text-ink-2">
              <span className="font-semibold text-route">Demo Mode</span> · this is the demonstration brief. BOT uses pre-generated
              content; Live AI reads your own brief.
            </p>
          )}

          {/* ------------------------------ THE SITE ------------------------------ */}
          <Group id="s-site" title="The site" bot="Every great building starts somewhere." done={siteDone}>
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                {fieldLabel("buildingType", "Building type", true)}
                <div className="relative">
                  <select
                    id="f-buildingType"
                    value={typeChoice}
                    onChange={(e) => {
                      const v = e.target.value;
                      setOtherType(v === OTHER);
                      set("buildingType")(v === OTHER ? "" : v);
                      if (v === OTHER) setTimeout(() => document.getElementById("f-buildingTypeOther")?.focus(), 0);
                    }}
                    aria-invalid={!!errors.buildingType}
                    aria-required
                    className={`${inputCls} cursor-pointer appearance-none pr-10 ${typeChoice ? "" : "text-ink-3"}`}
                  >
                    <option value="" disabled>
                      Choose a building type
                    </option>
                    {BUILDING_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                    <option value={OTHER}>Other / custom…</option>
                  </select>
                  <svg aria-hidden viewBox="0 0 12 8" className="pointer-events-none absolute right-4 top-[calc(50%+4px)] h-2 w-3 -translate-y-1/2 text-ink-2">
                    <path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                {typeChoice === OTHER && (
                  <input
                    id="f-buildingTypeOther"
                    value={form.buildingType}
                    onChange={(e) => set("buildingType")(e.target.value)}
                    placeholder="Describe the building type"
                    aria-label="Custom building type"
                    aria-invalid={!!errors.buildingType}
                    className={inputCls}
                  />
                )}
                {hint("buildingType")}
              </div>
              {text("location", "Location", {
                placeholder: "Postal code, street address, city or neighbourhood",
                hint: "Leave blank if the site isn't confirmed yet.",
              })}
            </div>
            {text("siteDescription", "Site context", {
              area: true,
              placeholder: "Describe the site, terrain, surrounding buildings or environmental conditions, if known.",
            })}
            <SiteReferences value={refs} onChange={setRefs} />
            <p className="-mt-3 text-sm text-ink-2">BOT reads references alongside your brief but won&apos;t infer exact boundaries, dimensions or planning limits from them.</p>

            <div>
              <button
                type="button"
                onClick={() => setParams((v) => !v)}
                aria-expanded={params}
                aria-controls="site-params"
                className="flex items-center gap-2 rounded-full px-4 py-2 text-[0.95rem] font-semibold text-ink ring-1 ring-ink/20 transition hover:text-cobalt hover:ring-cobalt"
              >
                <span aria-hidden className={`inline-block transition ${params ? "rotate-45" : ""}`}>
                  +
                </span>
                Additional site parameters
                {paramCount > 0 && !params && <span className="rounded-full bg-cobalt px-2 text-xs text-white">{paramCount}</span>}
              </button>
              {params && (
                <div id="site-params" className="mt-5 space-y-6 rounded-2xl bg-white/50 p-5 ring-1 ring-ink/[0.07]">
                  <div className="grid gap-6 md:grid-cols-3">
                    {text("siteArea", "Site area (m²)", { number: true, placeholder: "e.g. 6500", hint: "The size of the land parcel." })}
                    {text("grossFloorArea", "Gross floor area (m²)", {
                      number: true,
                      placeholder: "e.g. 38000",
                      hint: "Total floor area across the development.",
                    })}
                    {text("storeys", "Number of storeys", { number: true, placeholder: "e.g. 20" })}
                  </div>
                  <div className="grid gap-6 md:grid-cols-2">
                    {text("heightLimit", "Known height restriction", { placeholder: "e.g. 80 m above ground" })}
                    {text("otherParameters", "Other development parameters", { placeholder: "e.g. plot ratio, phasing" })}
                  </div>
                  <p className="text-sm text-ink-2">Unknown? Leave these blank — BOT will explore different configurations rather than invent figures.</p>
                </div>
              )}
            </div>
          </Group>

          {/* ------------------------------ THE PEOPLE ------------------------------ */}
          <Group id="s-people" title="The people" bot="Who are we building for?" done={peopleDone}>
            {text("userRequirements", "Who are we designing for?", {
              required: true,
              area: true,
              placeholder: "Families, young professionals, students, older residents, visitors...",
            })}
            {text("components", "Key spaces and requirements", {
              required: true,
              area: true,
              placeholder: "Residential units, shared gardens, retail spaces, learning areas...",
              hint: "List what the building must include. BOT can suggest more along the way.",
            })}
          </Group>

          {/* ------------------------------ THE VISION ------------------------------ */}
          <Group id="s-vision" title="The vision" bot="What matters most to you?" done={visionDone}>
            <div>
              <span className="block text-[0.95rem] font-semibold text-ink">Design priorities</span>
              <p className="mt-1 text-sm text-ink-2">Pick any. None selected means an open, balanced approach.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {PRIORITY_CHIPS.map((c) => {
                  const on = hasChip(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleChip(c)}
                      aria-pressed={on}
                      className={`rounded-full px-4 py-2 text-[0.95rem] transition ${on ? "bg-ink text-paper" : "bg-white text-ink ring-1 ring-ink/15 hover:ring-cobalt"}`}
                    >
                      {c}
                    </button>
                  );
                })}
                {customChips.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleChip(c)}
                    aria-label={`Remove ${c}`}
                    className="flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-[0.95rem] text-paper"
                  >
                    {c}
                    <span aria-hidden className="text-paper/70">
                      ×
                    </span>
                  </button>
                ))}
                {customOpen ? (
                  <span className="flex items-center gap-1 rounded-full bg-white py-1 pl-4 pr-1 ring-2 ring-cobalt">
                    <input
                      autoFocus
                      value={custom}
                      onChange={(e) => setCustom(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addCustom();
                        }
                        if (e.key === "Escape") setCustomOpen(false);
                      }}
                      placeholder="Your priority"
                      aria-label="Custom design priority"
                      maxLength={40}
                      className="w-36 bg-transparent text-[0.95rem] outline-none placeholder:text-ink-3"
                    />
                    <button type="button" onClick={addCustom} className="rounded-full bg-ink px-3 py-1 text-sm font-semibold text-paper">
                      Add
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCustomOpen(true)}
                    className="rounded-full px-4 py-2 text-[0.95rem] font-semibold text-cobalt border border-dashed border-cobalt/60 hover:bg-cobalt-50"
                  >
                    + Custom
                  </button>
                )}
              </div>
            </div>

            {text("style", "Architectural preferences", {
              placeholder: "Italian luxury, contemporary architecture, natural materials, an intimate atmosphere...",
            })}

            <div className="grid gap-5 md:grid-cols-2">
              <Scale
                title="Function"
                question="How important is efficient space utilisation?"
                levels={FUNCTION_LEVELS}
                lo="Form-led"
                hi="Space-optimised"
                value={Number(form.functionalLevel)}
                onChange={(v) => set("functionalLevel")(String(v))}
              />
              <Scale
                title="Aesthetic ambition"
                question="How far should we push architectural creativity?"
                levels={AESTHETIC_LEVELS}
                lo="Understated"
                hi="Experimental"
                value={Number(form.aestheticLevel)}
                onChange={(v) => set("aestheticLevel")(String(v))}
              />
            </div>

            {text("mandatoryConstraints", "Non-negotiable requirements (optional)", {
              area: true,
              placeholder: "Specify any confirmed requirements or constraints that BOT must respect.",
              hint: "Height limits, setbacks, client or accessibility requirements, budget… Safety, accessibility and the law always apply. BOT doesn't verify compliance.",
            })}
          </Group>

          {fatal && <ErrorNote message={fatal} className="mt-6" />}
        </div>

        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-ink/5 bg-paper/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3">
            <span className="hidden text-[0.95rem] text-ink-2 sm:block">
              {Object.values(errors).some(Boolean) ? (
                <span className="font-medium text-route">Please complete the highlighted fields.</span>
              ) : (
                <>Your brief guides BOT&apos;s inspirations and concepts.</>
              )}
            </span>
            <Button type="submit" loading={!!phase} className="ml-auto !rounded-full !bg-ink !px-8 !py-4 !text-sm !shadow-none hover:!bg-cobalt">
              {phase === "creating" ? "Creating project…" : phase === "uploading" ? "Uploading references…" : "Let's spark something →"}
            </Button>
          </div>
        </div>
      </form>
    </AppShell>
  );
}

function Group({ id, title, bot, done, children }: { id: string; title: string; bot: string; done: boolean; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 pt-14">
      <div className="mb-8 flex flex-wrap items-end gap-x-5 gap-y-3 border-b border-ink/10 pb-4">
        <h2 className="font-display text-3xl font-bold uppercase tracking-tight">{title}</h2>
        {done && (
          <span className="mb-1 flex h-6 w-6 items-center justify-center rounded-full bg-cobalt text-xs text-white" aria-label="Complete">
            ✓
          </span>
        )}
        <span className="mb-0.5 flex items-center gap-2 text-ink-2">
          <BotMascot className="h-8 w-6" />
          <span className="editorial text-lg">{bot}</span>
        </span>
      </div>
      <div className="space-y-8">{children}</div>
    </section>
  );
}

/** A 1–5 design preference as rising storeys: heading, question, score, level name and what it means. */
function Scale({
  title,
  question,
  levels,
  lo,
  hi,
  value,
  onChange,
}: {
  title: string;
  question: string;
  levels: Record<1 | 2 | 3 | 4 | 5, Level>;
  lo: string;
  hi: string;
  value: number;
  onChange: (v: number) => void;
}) {
  const v = levelOf(value);
  const id = `scale-${title.replace(/\W+/g, "-").toLowerCase()}`;
  const onKey = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = Math.min(5, Math.max(1, v + d));
    onChange(next);
    document.getElementById(`${id}-${next}`)?.focus();
  };
  return (
    <div className="rounded-2xl bg-white/70 p-5 ring-1 ring-ink/[0.08]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id={id} className="font-display text-xl font-bold uppercase tracking-tight">
            {title}
          </h3>
          <p className="mt-0.5 text-sm text-ink-2">{question}</p>
        </div>
        <span className="display shrink-0 tabular-nums text-3xl leading-none text-ink">
          {v}
          <span className="ml-0.5 text-base text-ink-3">/5</span>
        </span>
      </div>
      <div role="radiogroup" aria-labelledby={id} aria-describedby={`${id}-desc`} onKeyDown={onKey} className="mt-5 flex items-end gap-1.5">
        {([1, 2, 3, 4, 5] as const).map((n) => (
          <button
            key={n}
            id={`${id}-${n}`}
            type="button"
            role="radio"
            aria-checked={v === n}
            aria-label={`${n} of 5 — ${levels[n].label}`}
            title={levels[n].label}
            tabIndex={v === n ? 0 : -1}
            onClick={() => onChange(n)}
            className={`relative flex-1 rounded-md outline-none transition-all duration-300 focus-visible:ring-2 focus-visible:ring-cobalt/40 focus-visible:ring-offset-2 ${
              n <= v ? "bg-cobalt" : "bg-ink/[0.08] hover:bg-cobalt/25"
            } ${n < v ? "opacity-70" : ""}`}
            style={{ height: 10 + n * 7 }}
          >
            {v === n && <span aria-hidden className="absolute -top-2.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-signal" />}
          </button>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-sm font-medium text-ink-2">
        <span>{lo}</span>
        <span>{hi}</span>
      </div>
      <div id={`${id}-desc`} aria-live="polite" className="mt-4 border-t border-ink/10 pt-3">
        <span className="text-[0.95rem] font-semibold text-cobalt">{levels[v].label}</span>
        <p className="mt-0.5 text-sm text-ink">{levels[v].ui}</p>
      </div>
    </div>
  );
}
