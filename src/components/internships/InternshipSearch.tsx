"use client";
import { useMemo, useState } from "react";
import type { Internship } from "@/lib/internships";
import InternshipCard from "./InternshipCard";

interface Props {
  initial: Internship[];
  facets: { countries: string[]; fields: string[] };
}

const EXAMPLES = [
  "Funded research internship in Germany for engineering",
  "Summer internship in Canada for computer science",
  "Paid internship in the USA for life sciences",
];

export default function InternshipSearch({ initial, facets }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Internship[]>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  // quick structured filters applied client-side over the current results
  const [country, setCountry] = useState("");
  const [field, setField] = useState("");

  const shown = useMemo(() => {
    return results.filter(
      (r) =>
        (!country || r.country === country) &&
        (!field || (r.field || "") === field),
    );
  }, [results, country, field]);

  async function runSearch(q: string) {
    const term = q.trim();
    if (!term) {
      setResults(initial); setSearched(false); setNote(null); setError(null);
      return;
    }
    setLoading(true); setError(null); setNote(null);
    try {
      const res = await fetch("/api/internships/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: term }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Search failed");
      setResults(data.results || []);
      setSearched(true);
      setCountry(""); setField("");
      if (data.broadened) setNote("No exact match — showing the closest internships.");
    } catch (e: any) {
      setError("Something went wrong searching. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setQuery(""); setResults(initial); setSearched(false);
    setError(null); setNote(null); setCountry(""); setField("");
  }

  return (
    <div>
      {/* AI search box */}
      <form
        onSubmit={(e) => { e.preventDefault(); runSearch(query); }}
        className="rounded-2xl p-4 sm:p-5 mb-4"
        style={{ background: "linear-gradient(135deg,#1a1a4a 0%,#3AAFE5 100%)" }}
      >
        <label className="block text-white/90 text-sm font-semibold mb-2">
          🔎 Describe the internship you want — our AI finds the match
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. funded research internship in Germany for engineering"
            className="flex-1 rounded-xl px-4 py-3 text-sm text-gray-900 outline-none"
            aria-label="Search internships"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl px-6 py-3 font-bold text-sm text-white disabled:opacity-60"
            style={{ background: "#F5A71A" }}
          >
            {loading ? "Searching…" : "Search"}
          </button>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => { setQuery(ex); runSearch(ex); }}
              className="text-[11px] text-white/90 bg-white/15 hover:bg-white/25 rounded-full px-3 py-1"
            >
              {ex}
            </button>
          ))}
        </div>
      </form>

      {/* quick filters */}
      <div className="flex flex-wrap items-center gap-2 mb-5 text-sm">
        <select value={country} onChange={(e) => setCountry(e.target.value)}
                className="rounded-lg border border-gray-200 px-3 py-2 bg-white">
          <option value="">All countries</option>
          {facets.countries.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={field} onChange={(e) => setField(e.target.value)}
                className="rounded-lg border border-gray-200 px-3 py-2 bg-white capitalize">
          <option value="">All fields</option>
          {facets.fields.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        {(searched || country || field) && (
          <button onClick={reset} className="text-brand font-semibold text-sm px-2">
            ↺ Reset
          </button>
        )}
        <span className="ml-auto text-gray-400">{shown.length} result{shown.length === 1 ? "" : "s"}</span>
      </div>

      {note && <p className="text-sm text-amber-700 bg-amber-50 rounded-lg px-3 py-2 mb-4">{note}</p>}
      {error && (
        <div className="text-sm text-red-700 bg-red-50 rounded-lg px-4 py-3 mb-4">
          {error} <button onClick={() => runSearch(query)} className="underline font-semibold">Retry</button>
        </div>
      )}

      {/* results / states */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2].map((n) => (
            <div key={n} className="h-44 rounded-2xl bg-gray-100 animate-pulse" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="text-center py-14 border-2 border-dashed border-gray-200 rounded-2xl">
          <p className="text-gray-700 font-semibold mb-1">No internships match that yet.</p>
          <p className="text-gray-500 text-sm mb-4">
            We add curated programs regularly. Try a broader search, or let a counsellor help you find one.
          </p>
          <a href="/free-counselling" className="inline-block rounded-xl px-5 py-2.5 font-bold text-white text-sm"
             style={{ background: "#3AAFE5" }}>
            Get free help finding an internship →
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shown.map((i) => <InternshipCard key={i.id} i={i} />)}
        </div>
      )}
    </div>
  );
}
