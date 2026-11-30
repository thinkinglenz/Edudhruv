import Link from "next/link";
import type { Internship } from "@/lib/internships";

const TYPE_ICON: Record<string, string> = {
  research: "🔬", corporate: "🏢", government: "🏛️",
  "co-op": "🔁", summer: "☀️", ngo: "🤝",
};

const FUNDING_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  funded: { bg: "#E7F8EF", color: "#0B8A4B", label: "Fully funded" },
  stipend: { bg: "#EBF7FD", color: "#2585B5", label: "Stipend" },
  paid: { bg: "#EBF7FD", color: "#2585B5", label: "Paid" },
  unpaid: { bg: "#FBEEEE", color: "#B4433B", label: "Unpaid" },
};

export default function InternshipCard({ i }: { i: Internship }) {
  const fund = i.funding ? FUNDING_STYLE[i.funding] : undefined;
  return (
    <Link
      href={`/internships/${i.slug}`}
      className="flex flex-col bg-white rounded-2xl border-2 border-gray-100 p-5 hover:shadow-lg hover:border-brand transition-all group"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full"
              style={{ background: "#EBF7FD", color: "#3AAFE5" }}>
          📍 {i.country}
        </span>
        {fund && (
          <span className="text-xs font-bold px-2.5 py-1 rounded-full"
                style={{ background: fund.bg, color: fund.color }}>
            {fund.label}
          </span>
        )}
      </div>

      <h2 className="font-extrabold text-lg text-gray-900 leading-snug mb-1 group-hover:text-brand">
        {i.type ? `${TYPE_ICON[i.type] ?? ""} ` : ""}{i.title}
      </h2>
      {i.organization && (
        <p className="text-sm text-gray-500 mb-2">{i.organization}</p>
      )}

      <div className="flex flex-wrap gap-1.5 mb-3">
        {i.field && <Tag>{i.field}</Tag>}
        {i.type && <Tag>{i.type}</Tag>}
        {i.duration && <Tag>{i.duration}</Tag>}
      </div>

      <span className="mt-auto inline-flex items-center gap-1 font-bold text-sm" style={{ color: "#3AAFE5" }}>
        View details &amp; how to apply →
      </span>
    </Link>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[11px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 capitalize">
      {children}
    </span>
  );
}
