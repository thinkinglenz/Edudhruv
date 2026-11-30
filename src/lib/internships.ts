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
    // match the keyword across the fields a student would mean
    const term = f.q.replace(/[%,]/g, " ").trim();
    if (term) {
      query = query.or(
        [
          `title.ilike.%${term}%`,
          `organization.ilike.%${term}%`,
          `description.ilike.%${term}%`,
          `field.ilike.%${term}%`,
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
