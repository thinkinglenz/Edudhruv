import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedInternships, getInternshipFacets, getInternshipCountries } from "@/lib/internships";
import InternshipSearch from "@/components/internships/InternshipSearch";
import { breadcrumbSchema, collectionPageSchema } from "@/lib/seo-schemas";

export const revalidate = 3600;

const URL = "https://www.edudhruv.com/internships";

export const metadata: Metadata = {
  title: "Internships Abroad for Indian Students — Search by Country & Field",
  description:
    "Find curated, funded and paid internships abroad for Indian students — research, summer and co-op programs in Germany, Canada, the USA, Singapore and more. AI-assisted search plus step-by-step guidance on how to apply.",
  alternates: { canonical: URL },
  openGraph: {
    title: "Internships Abroad for Indian Students — EduDhruv",
    description: "Search curated internships abroad by country, field and funding, with how-to-apply guides.",
    url: URL,
    type: "website",
  },
};

export default async function InternshipsPage() {
  const [internships, facets, countries] = await Promise.all([
    getPublishedInternships({ limit: 100 }),
    getInternshipFacets(),
    getInternshipCountries(),
  ]);

  const breadcrumb = breadcrumbSchema([
    { name: "Home", url: "/" },
    { name: "Internships", url: "/internships" },
  ]);
  const collection = collectionPageSchema(
    "Internships Abroad for Indian Students",
    "Curated funded and paid internships abroad with how-to-apply guidance.",
    URL,
    internships.length,
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collection) }} />

      <nav className="text-sm text-gray-400 mb-6" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-brand">Home</Link>
        <span className="mx-2">›</span>
        <span className="text-gray-700">Internships</span>
      </nav>

      <header className="mb-8">
        <h1 className="text-3xl sm:text-5xl font-extrabold text-gray-900 leading-tight mb-3">
          🌍 Internships Abroad for Indian Students
        </h1>
        <p className="text-base sm:text-lg text-gray-600 max-w-3xl">
          Hand-picked research, summer and co-op internships that take Indian students — many fully funded
          or paid. Search in plain English, then follow our step-by-step guide to apply.
        </p>
      </header>

      <InternshipSearch initial={internships} facets={facets} />

      {/* Browse by country — internal linking + crawlable per-country pages */}
      {countries.length > 0 && (
        <section className="mt-12">
          <h2 className="text-lg font-bold text-gray-900 mb-3">Browse internships by country</h2>
          <div className="flex flex-wrap gap-2">
            {countries.map((c) => (
              <Link
                key={c.slug}
                href={`/internships/in/${c.slug}`}
                className="text-sm font-medium px-3.5 py-2 rounded-full border border-gray-200 text-gray-700 hover:border-brand hover:text-brand transition-colors"
              >
                Internships in {c.name} <span className="text-gray-400">({c.count})</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* lead capture */}
      <section className="mt-12 rounded-2xl p-8 text-white"
               style={{ background: "linear-gradient(135deg,#1a1a4a 0%,#3AAFE5 100%)" }}>
        <h2 className="text-2xl font-extrabold mb-2">Not sure which internship fits you?</h2>
        <p className="text-white/90 max-w-2xl mb-4">
          Tell us your field, year and target country, and a counsellor will shortlist the right internships
          and walk you through the application — free.
        </p>
        <Link href="/free-counselling"
              className="inline-block bg-white rounded-xl px-6 py-3 font-bold text-sm"
              style={{ color: "#1a1a4a" }}>
          Get free internship guidance →
        </Link>
      </section>
    </div>
  );
}
