"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { BotMascot } from "@/components/brand";
import { UploadField, type PreparedUpload } from "@/components/UploadField";
import { Button, ErrorNote } from "@/components/ui";
import { api, ApiError } from "@/lib/client/api";
import { briefSchema } from "@/lib/schemas";

type Form = Record<keyof typeof EMPTY, string>;
const EMPTY = {
  buildingType: "",
  location: "",
  siteDescription: "",
  storeys: "",
  grossFloorArea: "",
  surroundings: "",
  userRequirements: "",
  components: "",
  designPriorities: "",
  style: "",
  greenFeatures: "",
  additionalDetails: "",
  functionalLevel: "4",
  aestheticLevel: "4",
  mandatoryConstraints: "",
};

/**
 * The demonstration case: an Italian-inspired luxury condominium. Demo Mode's
 * pre-generated responses follow this brief; in Live AI Mode it is only an example.
 */
const EXAMPLE: Form = {
  buildingType: "Luxury residential condominium",
  location: "Singapore 238859",
  siteDescription:
    "A gently sloping corner plot of about 6,500 m² with a mature rain tree along the northern edge.",
  storeys: "20",
  grossFloorArea: "38000",
  surroundings:
    "Mid-rise condominiums to the east, a two-lane road to the south and a neighbourhood park to the west.",
  userRequirements:
    "Discerning families and professionals who want privacy, community and a sense of occasion.",
  components:
    "Luxury residences, residents' clubhouse, sky gardens, small retail at grade, private dining and event spaces.",
  designPriorities:
    "Memorable identity, community life, greenery, natural ventilation.",
  style: "Italian luxury — refined materials, craft and theatrical elegance",
  greenFeatures:
    "Vertical greenery, productive gardens, rainwater harvesting, cross-ventilated units.",
  additionalDetails: "",
  functionalLevel: "4",
  aestheticLevel: "5",
  mandatoryConstraints:
    "Comply with local setbacks and fire egress; universal accessibility throughout.",
};

const PRIORITY_CHIPS = [
  "Memorable identity",
  "Community life",
  "Greenery",
  "Natural ventilation",
  "Privacy",
  "Flexibility",
  "Craft & materials",
  "Wellbeing",
  "Views",
  "Sustainability",
];

const TYPES = [
  "Luxury residential condominium",
  "Residential condominium",
  "Public housing (HDB)",
  "Mixed-use development",
  "Office",
  "Hotel",
  "Retail / mall",
  "Public library",
  "Academic / university building",
  "Primary school",
  "Community hub",
  "Museum / gallery",
  "Healthcare clinic",
];
const OTHER = "__other__";
/** Singapore postal codes are 6 digits; the form stores "Singapore 123456". */
const postalOf = (location: string) =>
  location.replace(/^\s*singapore\s*/i, "").trim();

export function SetupView() {
  const router = useRouter();
  const [form, setForm] = useState<Form>(EMPTY);
  const [otherType, setOtherType] = useState(false);
  const [mode, setMode] = useState<"demo" | "live" | null>(null);
  useEffect(() => {
    api
      .status()
      .then((s) => {
        setMode(s.aiMode);
        // Demo Mode: preload the demonstration brief so a demo starts in one click.
        if (s.aiMode === "demo")
          setForm((f) =>
            JSON.stringify(f) === JSON.stringify(EMPTY) ? EXAMPLE : f,
          );
      })
      .catch(() => {});
  }, []);
  const [sitePlan, setSitePlan] = useState<PreparedUpload | null>(null);
  const [locationMap, setLocationMap] = useState<PreparedUpload | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [phase, setPhase] = useState<null | "creating" | "uploading">(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const dirty = useMemo(
    () =>
      JSON.stringify(form) !== JSON.stringify(EMPTY) ||
      !!sitePlan ||
      !!locationMap,
    [form, sitePlan, locationMap],
  );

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
    const parsed = briefSchema.safeParse({
      ...form,
      grossFloorArea: form.grossFloorArea.trim() ? form.grossFloorArea : null,
    });
    const postalBad = !/^\d{6}$/.test(postalOf(form.location));
    if (!parsed.success || postalBad) {
      const errs: Record<string, string> = {};
      if (postalBad) errs.location = "Enter a 6-digit Singapore postal code";
      if (!parsed.success)
        for (const i of parsed.error.issues)
          errs[String(i.path[0])] ||= i.message;
      setErrors(errs);
      document.getElementById(`f-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    try {
      setPhase("creating");
      const { project } = await api.createProject(parsed.data);
      setPhase("uploading");
      if (sitePlan)
        await api.upload(
          project.id,
          "site_plan",
          sitePlan.blob,
          sitePlan.width,
          sitePlan.height,
        );
      if (locationMap)
        await api.upload(
          project.id,
          "location_map",
          locationMap.blob,
          locationMap.width,
          locationMap.height,
        );
      router.push(`/studio?id=${project.id}`);
    } catch (err) {
      setPhase(null);
      if (err instanceof ApiError && err.issues) {
        setErrors(
          Object.fromEntries(
            err.issues.map((i) => [i.path.split(".").pop()!, i.message]),
          ),
        );
      }
      setFatal(
        err instanceof ApiError
          ? err.message
          : "Could not create the project. Please retry.",
      );
    }
  }

  type Kind = "required" | "flexible" | "mandatory" | "unverified" | "optional";
  const KIND: Record<Kind, [string, string]> = {
    required: ["Required", "text-cobalt"],
    flexible: ["Flexible preference", "text-ink-3"],
    mandatory: ["Must-have · mandatory", "text-route"],
    unverified: ["Assumptions · to verify", "text-ink-3"],
    optional: ["Optional", "text-ink-3"],
  };
  const field = (
    k: keyof Form,
    label: string,
    opts: {
      required?: boolean;
      kind?: Kind;
      area?: boolean;
      placeholder?: string;
      type?: string;
      list?: string;
      hint?: string;
    } = {},
  ) => {
    const kind: Kind = opts.kind ?? (opts.required ? "required" : "optional");
    const cls =
      "mt-1 w-full border-0 border-b border-ink/20 bg-transparent px-0 py-2 text-[1.05rem] outline-none transition placeholder:text-ink-3/60 focus:border-cobalt aria-[invalid=true]:border-route";
    return (
      <div>
        <label
          htmlFor={`f-${k}`}
          className="flex items-baseline justify-between gap-3"
        >
          <span className="text-sm font-medium text-ink-2">{label}</span>
          <span className={`eyebrow !text-[0.58rem] ${KIND[kind][1]}`}>
            {KIND[kind][0]}
          </span>
        </label>
        {opts.area ? (
          <textarea
            id={`f-${k}`}
            value={form[k]}
            onChange={(e) => set(k)(e.target.value)}
            placeholder={opts.placeholder}
            rows={1}
            aria-invalid={!!errors[k]}
            className={`${cls} resize-none [field-sizing:content]`}
          />
        ) : (
          <input
            id={`f-${k}`}
            value={form[k]}
            onChange={(e) => set(k)(e.target.value)}
            placeholder={opts.placeholder}
            type={opts.type ?? "text"}
            list={opts.list}
            inputMode={opts.type === "number" ? "numeric" : undefined}
            aria-invalid={!!errors[k]}
            className={cls}
          />
        )}
        {opts.hint && !errors[k] && (
          <p className="mt-1 text-xs text-ink-3">{opts.hint}</p>
        )}
        {errors[k] && <p className="mt-1 text-xs text-route">{errors[k]}</p>}
      </div>
    );
  };
  const lineCls =
    "w-full border-0 border-b border-ink/20 bg-transparent px-0 py-2 text-[1.05rem] outline-none transition placeholder:text-ink-3/60 focus:border-cobalt aria-[invalid=true]:border-route";
  const labelRow = (id: string, label: string) => (
    <label htmlFor={id} className="flex items-baseline justify-between gap-3">
      <span className="text-sm font-medium text-ink-2">{label}</span>
      <span className={`eyebrow !text-[0.58rem] ${KIND.required[1]}`}>
        {KIND.required[0]}
      </span>
    </label>
  );
  const typeChoice = otherType
    ? OTHER
    : TYPES.includes(form.buildingType)
      ? form.buildingType
      : form.buildingType
        ? OTHER
        : "";
  const buildingTypeField = (
    <div>
      {labelRow("f-buildingType", "Building type")}
      <div className="relative">
        <select
          id="f-buildingType"
          value={typeChoice}
          onChange={(e) => {
            const v = e.target.value;
            setOtherType(v === OTHER);
            set("buildingType")(v === OTHER ? "" : v);
            if (v === OTHER)
              setTimeout(
                () => document.getElementById("f-buildingTypeOther")?.focus(),
                0,
              );
          }}
          aria-invalid={!!errors.buildingType}
          className={`${lineCls} mt-1 cursor-pointer appearance-none pr-7 ${typeChoice ? "" : "text-ink-3/70"}`}
        >
          <option value="" disabled>
            Choose a building type
          </option>
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
          <option value={OTHER}>Other…</option>
        </select>
        <svg
          aria-hidden
          viewBox="0 0 12 8"
          className="pointer-events-none absolute right-1 top-1/2 h-2 w-3 -translate-y-1/2 text-cobalt"
        >
          <path
            d="M1 1l5 5 5-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {typeChoice === OTHER && (
        <input
          id="f-buildingTypeOther"
          value={form.buildingType}
          onChange={(e) => set("buildingType")(e.target.value)}
          placeholder="Describe the building type"
          aria-label="Other building type"
          aria-invalid={!!errors.buildingType}
          className={`${lineCls} mt-2`}
        />
      )}
      {errors.buildingType && (
        <p className="mt-1 text-xs text-route">{errors.buildingType}</p>
      )}
    </div>
  );
  const postal = postalOf(form.location);
  const locationField = (
    <div>
      {labelRow("f-location", "Postal code")}
      <div className="mt-1 flex items-baseline gap-2 border-b border-ink/20 transition focus-within:border-cobalt has-[[aria-invalid=true]]:border-route">
        <span className="py-2 text-[1.05rem] text-ink-2">Singapore</span>
        <input
          id="f-location"
          value={postal}
          onChange={(e) =>
            set("location")(
              `Singapore ${e.target.value.replace(/\D/g, "").slice(0, 6)}`.trim(),
            )
          }
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          placeholder="238859"
          aria-invalid={!!errors.location}
          aria-describedby="f-location-hint"
          className="w-full border-0 bg-transparent px-0 py-2 text-[1.05rem] tracking-wider outline-none placeholder:text-ink-3/50"
        />
      </div>
      {errors.location ? (
        <p className="mt-1 text-xs text-route">{errors.location}</p>
      ) : (
        <p id="f-location-hint" className="mt-1 text-xs text-ink-3">
          6-digit postal code
        </p>
      )}
    </div>
  );
  const done = (keys: (keyof Form)[]) =>
    keys.every((k) => String(form[k]).trim().length > 0);
  const chips = form.designPriorities
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  const toggleChip = (c: string) => {
    const has = chips.some((x) => x.toLowerCase() === c.toLowerCase());
    set("designPriorities")(
      (has
        ? chips.filter((x) => x.toLowerCase() !== c.toLowerCase())
        : [...chips, c]
      ).join(", "),
    );
  };

  return (
    <AppShell>
      <form
        onSubmit={begin}
        noValidate
        className="mx-auto grid max-w-6xl gap-12 px-5 pb-32 pt-10 lg:grid-cols-[200px_1fr]"
      >
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-1">
            {[
              [
                "The site",
                "s-site",
                done([
                  "buildingType",
                  "location",
                  "siteDescription",
                  "surroundings",
                  "storeys",
                ]),
              ],
              [
                "The people",
                "s-people",
                done(["userRequirements", "components"]),
              ],
              ["The vision", "s-vision", done(["designPriorities"])],
            ].map(([t, id, ok]) => (
              <a
                key={id as string}
                href={`#${id}`}
                className="flex items-center gap-3 py-2 text-sm text-ink-2 hover:text-cobalt"
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[0.6rem] ${ok ? "bg-cobalt text-white" : "border border-ink/25"}`}
                >
                  {ok ? "✓" : ""}
                </span>
                <span className="font-display text-lg font-bold uppercase">
                  {t as string}
                </span>
              </a>
            ))}
          </div>
        </aside>

        <div className="min-w-0">
          <header className="flex flex-wrap items-end justify-between gap-4 pb-2">
            <div>
              <span className="eyebrow text-ink-3">Project Setup</span>
              <h1 className="mt-2 font-display text-[clamp(2.2rem,4vw,3.4rem)] font-extrabold uppercase leading-none tracking-tight">
                The brief
              </h1>
            </div>
            <button
              type="button"
              onClick={() => {
                setForm(EXAMPLE);
                setErrors({});
              }}
              className="font-mono text-xs uppercase tracking-wider text-ink-3 hover:text-cobalt"
            >
              {mode === "demo"
                ? "↺ Reload demo brief"
                : "Fill example: Italian luxury condo"}
            </button>
          </header>
          {mode === "demo" && (
            <p className="mt-3 max-w-2xl text-sm text-ink-3">
              <span className="font-medium text-route">Demo Mode</span> · this
              is the demonstration case. BOT&apos;s ideas come from a
              pre-written library and follow your choices; Live AI reads your
              own brief.
            </p>
          )}

          <Group
            id="s-site"
            title="The site"
            bot="Every great building starts somewhere."
            done={done([
              "buildingType",
              "location",
              "siteDescription",
              "surroundings",
              "storeys",
            ])}
          >
            <div className="grid gap-6 md:grid-cols-2">
              {buildingTypeField}
              {locationField}
            </div>
            {field("siteDescription", "Site", {
              required: true,
              area: true,
              placeholder: "Plot shape, slope, trees, access…",
            })}
            {field("surroundings", "Surroundings", {
              required: true,
              area: true,
              placeholder: "Neighbours, roads, parks, views…",
            })}
            <div className="grid gap-6 md:grid-cols-2">
              {field("storeys", "Storeys", {
                required: true,
                type: "number",
                placeholder: "e.g. 12",
              })}
              {field("grossFloorArea", "Gross floor area (m²)", {
                type: "number",
                placeholder: "e.g. 18000",
              })}
            </div>
            <div>
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium text-ink-2">
                  Site references
                </span>
                <span className="eyebrow !text-[0.58rem] text-ink-3">
                  Optional · stored privately
                </span>
              </div>
              <div className="mt-2 grid gap-4 md:grid-cols-2">
                <UploadField
                  label="Site plan"
                  hint="JPEG · PNG · WebP"
                  value={sitePlan}
                  onChange={setSitePlan}
                />
                <UploadField
                  label="Location map / reference"
                  hint="Map, aerial or photo"
                  value={locationMap}
                  onChange={setLocationMap}
                />
              </div>
              <p className="mt-2 text-xs text-ink-3">
                BOT won&apos;t invent missing site facts — unknowns stay marked
                as indicative.
              </p>
            </div>
          </Group>

          <Group
            id="s-people"
            title="The people"
            bot="Who are we building for?"
            done={done(["userRequirements", "components"])}
          >
            {field("userRequirements", "Who it's for & how it should feel", {
              required: true,
              area: true,
              placeholder: "Users, needs, experience…",
            })}
            {field("components", "Spaces, functions & amenities", {
              required: true,
              area: true,
              placeholder: "What the building must contain",
            })}
          </Group>

          <Group
            id="s-vision"
            title="The vision"
            bot="What will make this building unforgettable?"
            done={done(["designPriorities"])}
          >
            <div>
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium text-ink-2">
                  Design priorities
                </span>
                <span className="eyebrow !text-[0.58rem] text-cobalt">
                  Required · pick any
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {PRIORITY_CHIPS.map((c) => {
                  const on = chips.some(
                    (x) => x.toLowerCase() === c.toLowerCase(),
                  );
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleChip(c)}
                      aria-pressed={on}
                      className={`rounded-full px-3.5 py-1.5 text-sm transition ${on ? "bg-ink text-paper" : "bg-white ring-1 ring-ink/15 hover:ring-cobalt"}`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
              {field("designPriorities", "", {
                area: true,
                kind: "flexible",
                placeholder: "…or write your own, separated by commas",
              })}
            </div>
            <div className="grid gap-6 md:grid-cols-2">
              {field("style", "Architectural identity", {
                kind: "flexible",
                placeholder: "e.g. Italian luxury, tropical modernism",
              })}
              {field("greenFeatures", "Sustainability", {
                kind: "flexible",
                placeholder: "e.g. vertical greenery, rainwater",
              })}
            </div>
            <div className="grid gap-6 md:grid-cols-2">
              <Priority
                label="Function"
                value={Number(form.functionalLevel)}
                onChange={(v) => set("functionalLevel")(String(v))}
                lo="Flexible"
                hi="Uncompromising"
              />
              <Priority
                label="Aesthetic ambition"
                value={Number(form.aestheticLevel)}
                onChange={(v) => set("aestheticLevel")(String(v))}
                lo="Quiet"
                hi="Distinctive"
              />
            </div>
            {field("mandatoryConstraints", "Mandatory constraints", {
              kind: "mandatory",
              area: true,
              placeholder: "Setbacks, height limits, heritage, budget caps…",
              hint: "Safety, accessibility and legal requirements always apply — even when you go wild.",
            })}
            {field("additionalDetails", "Assumptions & things to verify", {
              kind: "unverified",
              area: true,
              placeholder: "Anything uncertain or still to confirm",
            })}
          </Group>

          {fatal && <ErrorNote message={fatal} className="mt-6" />}
        </div>

        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-ink/5 bg-paper/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3">
            <span className="hidden text-sm text-ink-2 sm:block">
              {Object.values(errors).some(Boolean) ? (
                <span className="text-route">
                  Please complete the highlighted fields.
                </span>
              ) : (
                <>Next: BOT lays out inspiration ingredients.</>
              )}
            </span>
            <Button
              type="submit"
              loading={!!phase}
              className="ml-auto !rounded-full !bg-ink !px-8 !py-4 !text-sm !shadow-none hover:!bg-cobalt"
            >
              {phase === "creating"
                ? "Creating project…"
                : phase === "uploading"
                  ? "Uploading references…"
                  : "Let's spark something →"}
            </Button>
          </div>
        </div>
      </form>
    </AppShell>
  );
}

function Group({
  id,
  title,
  bot,
  done,
  children,
}: {
  id: string;
  title: string;
  bot: string;
  done: boolean;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 pt-14">
      <div className="mb-8 flex flex-wrap items-end gap-x-5 gap-y-3">
        <h2 className="font-display text-3xl font-bold uppercase tracking-tight">
          {title}
        </h2>
        {done && (
          <span
            className="mb-1 flex h-6 w-6 items-center justify-center rounded-full bg-cobalt text-xs text-white"
            aria-label="Complete"
          >
            ✓
          </span>
        )}
        <span className="mb-0.5 flex items-center gap-2 text-ink-2">
          <BotMascot className="h-8 w-6" />
          <span className="editorial text-lg">{bot}</span>
        </span>
      </div>
      <div className="space-y-7">{children}</div>
    </section>
  );
}

/** 1–5 priority as stacked storeys — tap a level. */
function Priority({
  label,
  value,
  onChange,
  lo,
  hi,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  lo: string;
  hi: string;
}) {
  const word = value <= 2 ? lo : value >= 4 ? hi : "Balanced";
  const id = `prio-${label.replace(/\W+/g, "-").toLowerCase()}`;
  // Arrow keys move the choice, as in a native radio group.
  const onKey = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = Math.min(5, Math.max(1, value + d));
    onChange(next);
    document.getElementById(`${id}-${next}`)?.focus();
  };
  return (
    <div className="rounded-2xl bg-white/60 px-5 pb-4 pt-4 ring-1 ring-ink/[0.07]">
      <div className="flex items-baseline justify-between gap-3">
        <span id={id} className="text-sm font-medium text-ink-2">
          {label}
        </span>
        <span className="flex items-baseline gap-2">
          <span className="font-mono text-[0.62rem] uppercase tracking-[0.14em] text-cobalt">{word}</span>
          <span className="display tabular-nums text-2xl leading-none text-ink">
            {value}
            <span className="ml-0.5 text-sm text-ink-3">/5</span>
          </span>
        </span>
      </div>
      <div role="radiogroup" aria-labelledby={id} onKeyDown={onKey} className="mt-4 flex items-end gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            id={`${id}-${n}`}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} of 5`}
            tabIndex={value === n ? 0 : -1}
            onClick={() => onChange(n)}
            className={`group relative flex-1 rounded-md outline-none transition-all duration-300 focus-visible:ring-2 focus-visible:ring-cobalt/40 focus-visible:ring-offset-2 ${
              n <= value ? "bg-cobalt" : "bg-ink/[0.07] hover:bg-cobalt/25"
            } ${n < value ? "opacity-70" : ""}`}
            style={{ height: 10 + n * 7 }}
          >
            {value === n && <span aria-hidden className="absolute -top-2 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-signal" />}
          </button>
        ))}
      </div>
      <div className="mt-2 flex justify-between font-mono text-[0.6rem] uppercase tracking-[0.12em] text-ink-3">
        <span>{lo}</span>
        <span>{hi}</span>
      </div>
    </div>
  );
}
