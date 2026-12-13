"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { BotMascot } from "@/components/brand";
import { UploadField, type PreparedUpload } from "@/components/UploadField";
import { Button, ErrorNote, Tag } from "@/components/ui";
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
  siteDescription: "A gently sloping corner plot of about 6,500 m² with a mature rain tree along the northern edge.",
  storeys: "20",
  grossFloorArea: "38000",
  surroundings: "Mid-rise condominiums to the east, a two-lane road to the south and a neighbourhood park to the west.",
  userRequirements: "Discerning families and professionals who want privacy, community and a sense of occasion.",
  components: "Luxury residences, residents' clubhouse, sky gardens, small retail at grade, private dining and event spaces.",
  designPriorities: "Memorable identity, community life, greenery, natural ventilation.",
  style: "Italian luxury — refined materials, craft and theatrical elegance",
  greenFeatures: "Vertical greenery, productive gardens, rainwater harvesting, cross-ventilated units.",
  additionalDetails: "",
  functionalLevel: "4",
  aestheticLevel: "5",
  mandatoryConstraints: "Comply with local setbacks and fire egress; universal accessibility throughout.",
};

const TYPES = ["Residential condominium", "Public library", "Primary school", "Community hub", "Office", "Hotel", "Museum", "Mixed-use development", "Healthcare clinic"];

export function SetupView() {
  const router = useRouter();
  const [form, setForm] = useState<Form>(EMPTY);
  const [mode, setMode] = useState<"demo" | "live" | null>(null);
  useEffect(() => {
    api
      .status()
      .then((s) => {
        setMode(s.aiMode);
        // Demo Mode: preload the demonstration brief so a demo starts in one click.
        if (s.aiMode === "demo") setForm((f) => (JSON.stringify(f) === JSON.stringify(EMPTY) ? EXAMPLE : f));
      })
      .catch(() => {});
  }, []);
  const [sitePlan, setSitePlan] = useState<PreparedUpload | null>(null);
  const [locationMap, setLocationMap] = useState<PreparedUpload | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [phase, setPhase] = useState<null | "creating" | "uploading">(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(EMPTY) || !!sitePlan || !!locationMap, [form, sitePlan, locationMap]);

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
    const parsed = briefSchema.safeParse({ ...form, grossFloorArea: form.grossFloorArea.trim() ? form.grossFloorArea : null });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[String(i.path[0])] ||= i.message;
      setErrors(errs);
      document.getElementById(`f-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    try {
      setPhase("creating");
      const { project } = await api.createProject(parsed.data);
      setPhase("uploading");
      if (sitePlan) await api.upload(project.id, "site_plan", sitePlan.blob, sitePlan.width, sitePlan.height);
      if (locationMap) await api.upload(project.id, "location_map", locationMap.blob, locationMap.width, locationMap.height);
      router.push(`/studio?id=${project.id}`);
    } catch (err) {
      setPhase(null);
      if (err instanceof ApiError && err.issues) {
        setErrors(Object.fromEntries(err.issues.map((i) => [i.path.split(".").pop()!, i.message])));
      }
      setFatal(err instanceof ApiError ? err.message : "Could not create the project. Please retry.");
    }
  }

  const field = (k: keyof Form, label: string, opts: { required?: boolean; area?: boolean; placeholder?: string; type?: string; list?: string; hint?: string } = {}) => (
    <div>
      <label htmlFor={`f-${k}`} className="flex items-baseline justify-between">
        <span className="eyebrow text-ink-2">{label}</span>
        <span className={`eyebrow ${opts.required ? "text-cobalt" : "text-ink-3"}`}>{opts.required ? "Required" : "Optional"}</span>
      </label>
      {opts.area ? (
        <textarea
          id={`f-${k}`}
          value={form[k]}
          onChange={(e) => set(k)(e.target.value)}
          placeholder={opts.placeholder}
          rows={3}
          aria-invalid={!!errors[k]}
          className="mt-2 w-full resize-y border border-ink/20 bg-white px-3 py-2.5 text-[0.95rem] outline-none transition focus:border-cobalt focus:shadow-[0_0_0_3px_rgb(41_63_213/0.12)] aria-[invalid=true]:border-route"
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
          className="mt-2 w-full border border-ink/20 bg-white px-3 py-2.5 text-[0.95rem] outline-none transition focus:border-cobalt focus:shadow-[0_0_0_3px_rgb(41_63_213/0.12)] aria-[invalid=true]:border-route"
        />
      )}
      {opts.hint && !errors[k] && <p className="mt-1 text-xs text-ink-3">{opts.hint}</p>}
      {errors[k] && <p className="mt-1 text-xs text-route">{errors[k]}</p>}
    </div>
  );

  return (
    <AppShell>
      <form onSubmit={begin} noValidate className="mx-auto grid max-w-7xl gap-10 px-5 pb-28 pt-10 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-1">
            <div className="eyebrow mb-4 text-ink-3">Brief</div>
            {[
              ["01", "Site & location", "s-site"],
              ["02", "Scale", "s-scale"],
              ["03", "People & programme", "s-people"],
              ["04", "Design intent", "s-intent"],
              ["05", "Constraints", "s-constraints"],
            ].map(([n, t, id]) => (
              <a key={id} href={`#${id}`} className="flex items-center gap-3 border-l-2 border-ink/10 py-2 pl-3 text-sm text-ink-2 hover:border-cobalt hover:text-cobalt">
                <span className="eyebrow text-ink-3">{n}</span>
                {t}
              </a>
            ))}
            <div className="mt-8 border border-ink/10 bg-sheet p-4">
              <BotMascot className="h-12 w-10" />
              <p className="editorial mt-2 text-lg leading-snug text-ink-2">
                Short phrases are plenty. I&apos;ll ask focused questions as we go.
              </p>
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-5">
            <div>
              <span className="eyebrow text-cobalt">Project Setup · 02</span>
              <h1 className="display mt-2 text-[clamp(2.8rem,6vw,4.8rem)]">Define the brief</h1>
              <p className="editorial mt-2 text-xl text-ink-2">Tell BOT about the site, the people and what matters most.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setForm(EXAMPLE);
                setErrors({});
              }}
              className="eyebrow border border-dashed border-ink/40 px-3 py-2 text-ink-2 hover:border-cobalt hover:text-cobalt"
            >
              {mode === "demo" ? "Reload demo brief" : "Fill example: Italian luxury condo"}
            </button>
          </header>
          {mode === "demo" && (
            <div className="mt-4 flex gap-3 border-l-4 border-route bg-white p-3 text-sm">
              <strong className="shrink-0 text-route">Demo Mode</strong>
              <span className="text-ink-2">
                The brief below is the demonstration case — an Italian luxury condominium. BOT&apos;s ideas in Demo Mode are pre-generated for this case
                (they still respond to your choices and own ideas). Switch to Live AI from the header badge for your own briefs.
              </span>
            </div>
          )}

          <Group id="s-site" n="01" title="Site & location" note="Site references help BOT reconstruct believable surroundings in the final visuals.">
            <div className="grid gap-5 md:grid-cols-2">
              {field("buildingType", "Building type", { required: true, list: "types", placeholder: "e.g. Public library" })}
              {field("location", "Address / postal code", { required: true, placeholder: "e.g. Singapore 238859" })}
            </div>
            {field("siteDescription", "Site description", { required: true, area: true, placeholder: "Plot shape, slope, existing trees, access…" })}
            {field("surroundings", "Surroundings", { required: true, area: true, placeholder: "Neighbouring buildings, roads, parks, views…" })}
            <div className="grid gap-5 md:grid-cols-2">
              <UploadField label="Site plan image" hint="JPEG · PNG · WebP" value={sitePlan} onChange={setSitePlan} />
              <UploadField label="Location map / surroundings" hint="Map or aerial reference" value={locationMap} onChange={setLocationMap} />
            </div>
            <p className="text-xs text-ink-3">
              Images are resized in your browser (long edge ≤ 1600px, orientation preserved) and stored privately with this project.
            </p>
          </Group>

          <Group id="s-scale" n="02" title="Scale">
            <div className="grid gap-5 md:grid-cols-2">
              {field("storeys", "Number of storeys", { required: true, type: "number", placeholder: "e.g. 12" })}
              {field("grossFloorArea", "Gross floor area (m²)", { type: "number", placeholder: "e.g. 18000" })}
            </div>
          </Group>

          <Group id="s-people" n="03" title="People & programme">
            {field("userRequirements", "Target users & requirements", { required: true, area: true, placeholder: "Who is it for and what do they need?" })}
            {field("components", "Functional components", { required: true, area: true, placeholder: "Spaces and functions the building must contain" })}
          </Group>

          <Group id="s-intent" n="04" title="Design intent">
            {field("designPriorities", "Design priorities", { required: true, area: true, placeholder: "e.g. community, daylight, identity" })}
            <div className="grid gap-5 md:grid-cols-2">
              {field("style", "Architectural style & identity", { placeholder: "e.g. tropical modernism" })}
              {field("greenFeatures", "Green features", { placeholder: "e.g. vertical greenery, rainwater harvesting" })}
            </div>
            <div className="grid gap-6 md:grid-cols-2">
              <Priority label="Functional priority" value={Number(form.functionalLevel)} onChange={(v) => set("functionalLevel")(String(v))} lo="Flexible" hi="Uncompromising" />
              <Priority label="Aesthetic priority" value={Number(form.aestheticLevel)} onChange={(v) => set("aestheticLevel")(String(v))} lo="Quiet" hi="Distinctive" />
            </div>
            {field("additionalDetails", "Additional details", { area: true })}
          </Group>

          <Group id="s-constraints" n="05" title="Mandatory constraints" note="BOT will never relax safety, accessibility or legal requirements.">
            {field("mandatoryConstraints", "Mandatory constraints", { area: true, placeholder: "Setbacks, height limits, heritage rules, budget caps…" })}
          </Group>

          <datalist id="types">
            {TYPES.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>

          {fatal && <ErrorNote message={fatal} className="mt-6" />}
        </div>

        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-ink/10 bg-paper/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3">
            <span className="hidden text-sm text-ink-2 sm:block">
              {Object.values(errors).some(Boolean) ? (
                <span className="text-route">Please complete the highlighted fields.</span>
              ) : (
                <>Next: BOT opens the Creative Studio with its first question.</>
              )}
            </span>
            <Button type="submit" loading={!!phase} className="ml-auto !px-8 !py-4 !text-sm">
              {phase === "creating" ? "Creating project…" : phase === "uploading" ? "Uploading references…" : "Begin Ideation →"}
            </Button>
          </div>
        </div>
      </form>
    </AppShell>
  );
}

function Group({ id, n, title, note, children }: { id: string; n: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-b border-ink/10 py-9">
      <div className="mb-6 flex items-baseline gap-4">
        <span className="display text-5xl text-cobalt-100">{n}</span>
        <div>
          <h2 className="display text-3xl">{title}</h2>
          {note && <p className="mt-1 text-sm text-ink-2">{note}</p>}
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

/** 1–5 priority as stacked storeys — tap a level. */
function Priority({ label, value, onChange, lo, hi }: { label: string; value: number; onChange: (v: number) => void; lo: string; hi: string }) {
  return (
    <fieldset className="border border-ink/15 bg-white p-4">
      <legend className="flex w-full items-center justify-between px-1">
        <span className="eyebrow text-ink-2">{label}</span>
      </legend>
      <div className="flex items-end justify-between gap-3">
        <div role="radiogroup" aria-label={label} className="flex items-end gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={value === n}
              aria-label={`${n} of 5`}
              onClick={() => onChange(n)}
              className={`w-9 border border-ink transition-all ${n <= value ? "bg-cobalt" : "bg-paper hover:bg-cobalt-100"} ${value === n ? "ring-2 ring-signal ring-offset-1" : ""}`}
              style={{ height: 14 + n * 9 }}
            />
          ))}
        </div>
        <div className="text-right">
          <div className="display text-4xl text-cobalt">
            {value}
            <span className="text-xl text-ink-3">/5</span>
          </div>
          <Tag tone="line">{value <= 2 ? lo : value >= 4 ? hi : "Balanced"}</Tag>
        </div>
      </div>
    </fieldset>
  );
}
