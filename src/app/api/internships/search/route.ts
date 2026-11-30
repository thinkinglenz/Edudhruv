import { NextRequest, NextResponse } from "next/server";
import { getPublishedInternships, type InternshipFilters } from "@/lib/internships";

/**
 * AI-assisted internship search.
 *
 *   student types:  "funded research internship in Germany for engineering"
 *   Gemini parses:  { country:"Germany", field:"engineering",
 *                     type:"research", funding:"funded", keywords:"" }
 *   we return:      published rows from OUR DB matching those filters.
 *
 * The model only understands the query — it never invents results. If Gemini
 * is unavailable, we fall back to a plain keyword search so the box still works.
 */

const FIELDS_HINT =
  "country (a country name), field (study area like engineering, computer science, " +
  "business, medicine, research, arts), type (one of: research, corporate, government, " +
  "co-op, summer, ngo), funding (one of: funded, stipend, paid, unpaid), " +
  "keywords (any leftover words like a company or college name)";

// gemini-3.5-flash-lite: cheap, fast, no thinking tokens — ideal for parsing.
async function parseWithGemini(query: string): Promise<InternshipFilters | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_SEARCH_MODEL || "gemini-3.5-flash-lite";
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: {
            parts: [{
              text:
                "You turn a student's internship search into JSON filters. " +
                "Extract only what is clearly stated; omit anything not mentioned. " +
                "Return a JSON object with these optional keys: " + FIELDS_HINT + ". " +
                "Use lowercase for type and funding. Do not invent values.",
            }],
          },
          contents: [{ role: "user", parts: [{ text: query }] }],
          generationConfig: {
            responseMimeType: "application/json",
            maxOutputTokens: 256,
          },
        }),
      },
    );
    const data = await res.json();
    if (!res.ok) {
      console.error("internship search gemini error:", data?.error?.message);
      return null;
    }
    const text = (data?.candidates?.[0]?.content?.parts || [])
      .map((p: any) => p.text || "").join("");
    const parsed = JSON.parse(text);
    const clean: InternshipFilters = {};
    if (typeof parsed.country === "string") clean.country = parsed.country.trim();
    if (typeof parsed.field === "string") clean.field = parsed.field.trim();
    if (typeof parsed.type === "string") clean.type = parsed.type.trim().toLowerCase();
    if (typeof parsed.funding === "string") clean.funding = parsed.funding.trim().toLowerCase();
    if (typeof parsed.keywords === "string" && parsed.keywords.trim()) clean.q = parsed.keywords.trim();
    return clean;
  } catch (err) {
    console.error("internship search parse failed:", err);
    return null;
  }
}

// "funded", "stipend" and "paid" all mean financially supported — a student
// who types "funded" should still see a stipend programme like DAAD RISE.
// Only "unpaid" is treated strictly.
function fundingMatches(fundingPref: string | undefined, rowFunding: string | null): boolean {
  if (!fundingPref) return true;
  if (fundingPref === "unpaid") return rowFunding === "unpaid";
  return !!rowFunding && rowFunding !== "unpaid";
}

export async function POST(req: NextRequest) {
  try {
    const { query } = await req.json();
    if (typeof query !== "string" || !query.trim()) {
      return NextResponse.json({ error: "query required" }, { status: 400 });
    }
    const q = query.trim().slice(0, 300);

    // AI parse; on failure fall back to treating the whole query as a keyword.
    const aiFilters = await parseWithGemini(q);
    const f = aiFilters;

    // Relaxation ladder: most specific first, widening until we find matches.
    // Funding is applied as a post-filter (synonym-aware), never as a hard
    // DB filter, so "funded" still surfaces stipend/paid programmes.
    const ladder: InternshipFilters[] = f
      ? [
          { country: f.country, field: f.field, type: f.type },
          { country: f.country, field: f.field },
          { country: f.country, type: f.type },
          { field: f.field, type: f.type },
          { country: f.country },
          { field: f.field },
          { q: f.q || q },
        ]
      : [{ q }];

    let results: Awaited<ReturnType<typeof getPublishedInternships>> = [];
    let stepIndex = -1;
    for (let s = 0; s < ladder.length; s++) {
      const step = ladder[s];
      if (!step.q && !step.country && !step.field && !step.type) continue; // skip empty
      const rows = await getPublishedInternships({ ...step, limit: 60 });
      const filtered = rows.filter((r) => fundingMatches(f?.funding, r.funding));
      if (filtered.length) { results = filtered; stepIndex = s; break; }
    }

    return NextResponse.json({
      results,
      count: results.length,
      parsed: aiFilters ?? { q },
      provider: aiFilters ? "gemini" : "keyword",
      broadened: stepIndex > 0, // true when we had to relax the exact filters
    });
  } catch (err) {
    console.error("internship search error:", err);
    return NextResponse.json({ error: "Search failed. Please try again." }, { status: 500 });
  }
}
