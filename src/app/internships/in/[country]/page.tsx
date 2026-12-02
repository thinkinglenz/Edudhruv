import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  getInternshipCountries,
  resolveCountrySlug,
  getInternshipsForCountry,
  getGlobalInternships,
} from "@/lib/internships";
import InternshipCard from "@/components/internships/InternshipCard";
import { breadcrumbSchema, collectionPageSchema } from "@/lib/seo-schemas";

export const revalidate = 3600;

const BASE = "https://www.edudhruv.com/internships/in";

export async function generateStaticParams() {
  const countries = await getInternshipCountries();
  return countries.map((c) => ({ country: c.slug }));
}

export async function generateMetadata(
  { params }: { params: { country: string } },
): Promise<Metadata> {
  const name = await resolveCountrySlug(params.country);
  if (!name) return { title: "Internships not found — EduDhruv" };
  const url = `${BASE}/${params.country}`;
  // Root layout applies the "%s | EduDhruv" title template — don't repeat it here.
  const title = `Internships in ${name} for Indian Students (${new Date().getFullYear()})`;
  const description =
    `Curated, funded and paid internships in ${name} open to Indian students — ` +
    `research, summer and co-op programmes with eligibility, stipend and how-to-apply guidance.`;
  return {
    title,
    description: description.slice(0, 160),
    alternates: { canonical: url },
    openGraph: { title, description: description.slice(0, 160), url, type: "website" },
  };
}

export default async function CountryInternshipsPage(
  { params }: { params: { country: string } },
) {
  const name = await resolveCountrySlug(params.country);
  if (!name) notFound();

  const [here, worldwide, allCountries] = await Promise.all([
    getInternshipsForCountry(name),
    getGlobalInternships(),
    getInternshipCountries(),
  ]);

  const url = `${BASE}/${params.country}`;
  const breadcrumb = breadcrumbSchema([
    { name: "Home", url: "/" },
    { name: "Internships", url: "/internships" },
    { name, url: `/internships/in/${params.country}` },
  ]);
  const collection = collectionPageSchema(
    `Internships in ${name} for Indian Students`,
    `Curated funded and paid internships in ${name}, with how-to-apply guidance.`,
    url,
    here.length,
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collection) }} />

      <nav className="text-sm text-gray-400 mb-6" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-brand">Home</Link>
        <span className="mx-2">›</span>
        <Link href="/internships" className="hover:text-brand">Internships</Link>
        <span className="mx-2">›</span>
        <span className="text-gray-700">{name}</span>
      </nav>

      <header className="mb-8">
        <h1 className="text-3xl sm:text-5xl font-extrabold text-gray-900 leading-tight mb-3">
          Internships in {name} for Indian Students
        </h1>
        <p className="text-base sm:text-lg text-gray-600 max-w-3xl">
          {here.length > 0 ? (
            <>
              {here.length} hand-picked {here.length === 1 ? "programme" : "programmes"} in {name} open
              to Indian students — many funded or paid. Each one has eligibility, deadlines and a
              step-by-step guide on how to apply.
            </>
          ) : (
            <>
              We&apos;re still curating internships specifically in {name}. In the meantime, the worldwide
              programmes below are open to students in India and almost everywhere.
            </>
          )}
        </p>
      </header>

      {here.length > 0 && (
        <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 mb-14">
          {here.map((i) => (
            <InternshipCard key={i.id} i={i} />
          ))}
        </section>
      )}

      {/* Worldwide programmes also open to students in this country */}
      {worldwide.length > 0 && (
        <section className="mb-14">
          <h2 className="text-2xl font-extrabold text-gray-900 mb-1">
            Also open worldwide (including from {name})
          </h2>
          <p className="text-gray-500 mb-5 max-w-3xl">
            Global programmes with no single host country — Indian students can apply from anywhere.
          </p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {worldwide.map((i) => (
              <InternshipCard key={i.id} i={i} />
            ))}
          </div>
        </section>
      )}

      {/* Browse other countries — internal linking for discovery + SEO */}
      <section className="mb-14">
        <h2 className="text-lg font-bold text-gray-900 mb-3">Internships in other countries</h2>
        <div className="flex flex-wrap gap-2">
          {allCountries
            .filter((c) => c.slug !== params.country)
            .map((c) => (
              <Link
                key={c.slug}
                href={`/internships/in/${c.slug}`}
                className="text-sm font-medium px-3 py-1.5 rounded-full border border-gray-200 text-gray-700 hover:border-brand hover:text-brand transition-colors"
              >
                {c.name} <span className="text-gray-400">({c.count})</span>
              </Link>
            ))}
          <Link
            href="/internships"
            className="text-sm font-semibold px-3 py-1.5 rounded-full text-white"
            style={{ background: "#F5A71A" }}
          >
            Search all internships →
          </Link>
        </div>
      </section>

      {/* lead capture */}
      <section className="rounded-2xl p-8 text-white"
               style={{ background: "linear-gradient(135deg,#1a1a4a 0%,#3AAFE5 100%)" }}>
        <h2 className="text-2xl font-extrabold mb-2">Want help applying to an internship in {name}?</h2>
        <p className="text-white/90 max-w-2xl mb-4">
          Tell us your field and year, and a counsellor will shortlist the right programmes and walk you
          through the application — free.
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
