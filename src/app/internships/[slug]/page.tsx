import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  getInternshipBySlug,
  getAllPublishedInternshipSlugs,
} from "@/lib/internships";
import { breadcrumbSchema } from "@/lib/seo-schemas";

export const revalidate = 3600;

export async function generateStaticParams() {
  const slugs = await getAllPublishedInternshipSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata(
  { params }: { params: { slug: string } },
): Promise<Metadata> {
  const i = await getInternshipBySlug(params.slug);
  if (!i) return { title: "Internship not found — EduDhruv" };
  const url = `https://www.edudhruv.com/internships/${i.slug}`;
  const desc =
    `${i.title}${i.organization ? " — " + i.organization : ""} in ${i.country}. ` +
    `Eligibility, funding and how Indian students can apply.`;
  return {
    title: `${i.title} (${i.country}) — Internship for Indian Students | EduDhruv`,
    description: desc.slice(0, 160),
    alternates: { canonical: url },
    openGraph: { title: i.title, description: desc.slice(0, 160), url, type: "article" },
  };
}

function Fact({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className="flex flex-col">
      <dt className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{label}</dt>
      <dd className="text-sm text-gray-800 mt-0.5 capitalize">{value}</dd>
    </div>
  );
}

export default async function InternshipDetail(
  { params }: { params: { slug: string } },
) {
  const i = await getInternshipBySlug(params.slug);
  if (!i) notFound();

  const url = `https://www.edudhruv.com/internships/${i.slug}`;
  const breadcrumb = breadcrumbSchema([
    { name: "Home", url: "/" },
    { name: "Internships", url: "/internships" },
    { name: i.title, url: `/internships/${i.slug}` },
  ]);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />

      <nav className="text-sm text-gray-400 mb-6" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-brand">Home</Link>
        <span className="mx-2">›</span>
        <Link href="/internships" className="hover:text-brand">Internships</Link>
        <span className="mx-2">›</span>
        <span className="text-gray-700">{i.country}</span>
      </nav>

      <header className="mb-6">
        <span className="inline-block text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full mb-3"
              style={{ background: "#EBF7FD", color: "#3AAFE5" }}>
          📍 {i.country}
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 leading-tight">{i.title}</h1>
        {i.organization && <p className="text-gray-500 mt-1">{i.organization}</p>}
      </header>

      {/* fact box */}
      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-5 rounded-2xl bg-gray-50 border border-gray-100 mb-8">
        <Fact label="Country" value={i.country} />
        <Fact label="Field" value={i.field} />
        <Fact label="Type" value={i.type} />
        <Fact label="Funding" value={i.funding} />
        <Fact label="Duration" value={i.duration} />
        <Fact label="Open to Indians" value={i.open_to_indians ? "Yes" : "Check eligibility"} />
      </dl>

      {i.description && (
        <div className="prose prose-sm sm:prose max-w-none mb-8"
             dangerouslySetInnerHTML={{ __html: i.description }} />
      )}

      {i.eligibility && (
        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-2">Who can apply</h2>
          <p className="text-gray-700 leading-relaxed">{i.eligibility}</p>
        </section>
      )}

      {(i.stipend_detail || i.deadline) && (
        <section className="mb-8 grid sm:grid-cols-2 gap-4">
          {i.stipend_detail && (
            <div className="rounded-xl border border-gray-100 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Funding &amp; stipend</h3>
              <p className="text-sm text-gray-700">{i.stipend_detail}</p>
            </div>
          )}
          {i.deadline && (
            <div className="rounded-xl border border-gray-100 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">Deadline</h3>
              <p className="text-sm text-gray-700">{i.deadline}</p>
            </div>
          )}
        </section>
      )}

      {i.how_to_apply && (
        <section className="mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-3">How to apply</h2>
          <div className="prose prose-sm sm:prose max-w-none"
               dangerouslySetInnerHTML={{ __html: i.how_to_apply }} />
        </section>
      )}

      {/* actions */}
      <div className="flex flex-col sm:flex-row gap-3 mb-10">
        {i.apply_url && (
          <a href={i.apply_url} target="_blank" rel="noopener nofollow"
             className="inline-flex items-center justify-center rounded-xl px-6 py-3 font-bold text-white text-sm"
             style={{ background: "#F5A71A" }}>
            Apply on the official site ↗
          </a>
        )}
        <Link href="/free-counselling"
              className="inline-flex items-center justify-center rounded-xl px-6 py-3 font-bold text-sm border-2"
              style={{ borderColor: "#3AAFE5", color: "#3AAFE5" }}>
          💬 Get free help applying
        </Link>
      </div>

      <p className="text-xs text-gray-400 border-t border-gray-100 pt-4">
        Details are curated by EduDhruv and can change — always confirm dates, eligibility and funding on the
        official programme website before applying.
      </p>

      <div className="mt-8">
        <Link href="/internships" className="text-brand font-semibold text-sm">← Browse all internships</Link>
      </div>
    </div>
  );
}
