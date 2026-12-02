/**
 * Internships data layer — EduDhruv's OWN curated internship database.
 *
 * Design note: this is deliberately NOT a web scraper. Listings are curated
 * programs/pathways (research schemes, co-ops, govt-funded, grad programmes)
 * that we vet and keep accurate, so we never serve students a dead link.
 * The AI search (api/internships/search) only parses a student's words into
 * these filters — every result still comes from this table, never from a model.
 */
import { supabase } from "./supabase";

export interface Internship {
  id: string;
  slug: string;
  title: string;
  organization: string | null;
  country: string;
  field: string | null;
  type: string | null;              // research | corporate | government | co-op | summer | ngo
  funding: string | null;           // funded | stipend | paid | unpaid
  open_to_indians: boolean;
  eligibility: string | null;
  duration: string | null;
  stipend_detail: string | null;
  deadline: string | null;
  apply_url: string | null;
  how_to_apply: string | null;      // HTML
  description: string | null;       // HTML
  tags: string[];
  status: "draft" | "published";
  created_at: string;
  updated_at: string;
}

/** Filters the AI search (or the UI dropdowns) can set. All optional. */
export interface InternshipFilters {
  country?: string;
  field?: string;
  type?: string;
  funding?: string;
  q?: string;        // free-text keyword (title / organization / description)
  limit?: number;
}

const COLS =
  "id,slug,title,organization,country,field,type,funding,open_to_indians," +
  "eligibility,duration,stipend_detail,deadline,apply_url,how_to_apply," +
  "description,tags,status,created_at,updated_at";

const isMock = () => !supabase;

// Words too common to narrow a search — dropped so "internship in germany for
// research" doesn't demand the literal words "in"/"for" appear in a row.
const STOPWORDS = new Set([
  "a", "an", "the", "in", "for", "of", "to", "and", "or", "with", "at", "on",
  "internship", "internships", "intern", "program", "programme", "programs",
]);

/** Split a free-text keyword into meaningful search tokens (max 6). */
function tokenize(q: string): string[] {
  return q
    .toLowerCase()
    .replace(/[%,()]/g, " ")          // strip PostgREST-sensitive chars
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w))
    .slice(0, 6);
}

/** Published internships matching the filters, newest first. Results come
 *  ONLY from the DB — safe to hand straight to students. */
export async function getPublishedInternships(
  f: InternshipFilters = {},
): Promise<Internship[]> {
  if (isMock()) return [];
  let query = supabase
    .from("internships")
    .select(COLS)
    .eq("status", "published");

  // ilike = case-insensitive; keeps "Germany" == "germany" for student queries
  if (f.country) query = query.ilike("country", `%${f.country}%`);
  if (f.field) query = query.ilike("field", `%${f.field}%`);
  if (f.type) query = query.ilike("type", `%${f.type}%`);
  if (f.funding) query = query.ilike("funding", `%${f.funding}%`);
  if (f.q) {
    // Tokenize so a loose query ("remote open source") matches a row that has
    // each word SOMEWHERE — not only where the exact phrase appears together.
    // Each .or() group is one token across every field a student would mean;
    // chaining them AND-s the tokens, so every word must be present.
    const tokens = tokenize(f.q);
    // If tokenizing stripped everything (e.g. all stopwords), fall back to the
    // raw phrase so the box never silently returns nothing.
    const groups = tokens.length ? tokens : [f.q.replace(/[%,()]/g, " ").trim()];
    for (const t of groups) {
      if (!t) continue;
      query = query.or(
        [
          `title.ilike.%${t}%`,
          `organization.ilike.%${t}%`,
          `description.ilike.%${t}%`,
          `field.ilike.%${t}%`,
          `eligibility.ilike.%${t}%`,
        ].join(","),
      );
    }
  }

  const { data, error } = await query
    .order("created_at", { ascending: false })
    .limit(f.limit ?? 50);
  if (error) {
    console.error("getPublishedInternships error:", error.message);
    return [];
  }
  return (data as Internship[]) || [];
}

export async function getInternshipBySlug(slug: string): Promise<Internship | null> {
  if (isMock()) return null;
  const { data } = await supabase
    .from("internships")
    .select(COLS)
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  return (data as Internship) || null;
}

/** Distinct countries + fields for the filter dropdowns and per-country pages. */
export async function getInternshipFacets(): Promise<{
  countries: string[];
  fields: string[];
}> {
  if (isMock()) return { countries: [], fields: [] };
  const { data } = await supabase
    .from("internships")
    .select("country,field")
    .eq("status", "published");
  const countries = new Set<string>();
  const fields = new Set<string>();
  for (const row of (data as { country: string; field: string | null }[]) || []) {
    if (row.country) countries.add(row.country);
    if (row.field) fields.add(row.field);
  }
  return {
    countries: [...countries].sort(),
    fields: [...fields].sort(),
  };
}

/** For sitemap.ts — published internship slugs. */
export async function getAllPublishedInternshipSlugs(): Promise<string[]> {
  if (isMock()) return [];
  const { data } = await supabase
    .from("internships")
    .select("slug")
    .eq("status", "published");
  return ((data as { slug: string }[]) || []).map((r) => r.slug);
}

// ── Per-country landing pages (/internships/in/[country]) ──────────────────
// "Global" programmes aren't a place — they surface as a worldwide section on
// every country page rather than owning a page of their own.
const GLOBAL = "Global";

/** URL-safe slug for a country name: "United States" → "united-states". */
export function countrySlug(name: string): string {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** Real countries (not "Global") that have published internships, with counts. */
export async function getInternshipCountries(): Promise<
  { name: string; slug: string; count: number }[]
> {
  if (isMock()) return [];
  const { data } = await supabase
    .from("internships")
    .select("country")
    .eq("status", "published");
  const counts = new Map<string, number>();
  for (const row of (data as { country: string }[]) || []) {
    if (!row.country || row.country === GLOBAL) continue;
    counts.set(row.country, (counts.get(row.country) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, slug: countrySlug(name), count }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Resolve a country slug back to its stored display name, or null if unknown. */
export async function resolveCountrySlug(slug: string): Promise<string | null> {
  const countries = await getInternshipCountries();
  return countries.find((c) => c.slug === slug)?.name ?? null;
}

/** Published internships for one exact country (newest first). */
export async function getInternshipsForCountry(name: string): Promise<Internship[]> {
  if (isMock()) return [];
  const { data, error } = await supabase
    .from("internships")
    .select(COLS)
    .eq("status", "published")
    .eq("country", name)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("getInternshipsForCountry error:", error.message);
    return [];
  }
  return (data as Internship[]) || [];
}

/** Worldwide ("Global") programmes shown as a secondary list on country pages. */
export async function getGlobalInternships(): Promise<Internship[]> {
  return getInternshipsForCountry(GLOBAL);
}
