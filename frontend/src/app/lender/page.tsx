"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  DollarSign,
  Search,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PortalShell } from "@/components/layout/PortalShell";
import {
  Card,
  CardHeader,
  RiskBadge,
  StatCard,
} from "@/components/ui/primitives";
import {
  api,
  LenderDashboardResponse,
  LenderSummary,
} from "@/lib/api";

const RISK_COLORS: Record<string, string> = {
  High: "#e11d48",
  Medium: "#d97706",
  Low: "#0d9488",
};

export default function LenderDashboardPage() {
  const [lenders, setLenders] = useState<LenderSummary[]>([]);
  const [lenderId, setLenderId] = useState<number>(1);
  const [data, setData] = useState<LenderDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState<"All" | "High" | "Medium" | "Low">("All");

  useEffect(() => {
    const saved = Number(localStorage.getItem("edulens_lender_id") || "1");
    setLenderId(saved);
    api.listLenders().then(setLenders).catch(console.error);
  }, []);

  useEffect(() => {
    setLoading(true);
    api
      .getLenderDashboard(lenderId)
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [lenderId]);

  const filteredBorrowers = useMemo(() => {
    if (!data) return [];
    return data.borrowers.filter((b) => {
      if (riskFilter !== "All" && b.risk_tier !== riskFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        b.full_name.toLowerCase().includes(q) ||
        b.student_id.toLowerCase().includes(q) ||
        b.field_of_study.toLowerCase().includes(q) ||
        b.destination_country.toLowerCase().includes(q)
      );
    });
  }, [data, search, riskFilter]);

  const pieData = useMemo(() => {
    if (!data) return [];
    return [
      { name: "Low", value: data.stats.low_risk_count },
      { name: "Medium", value: data.stats.medium_risk_count },
      { name: "High", value: data.stats.high_risk_count },
    ];
  }, [data]);

  const curveData = useMemo(() => {
    if (!data) return [];
    return [
      { horizon: "3 Months", probability: Math.round(data.stats.avg_prob_3m * 1000) / 10 },
      { horizon: "6 Months", probability: Math.round(data.stats.avg_prob_6m * 1000) / 10 },
      { horizon: "12 Months", probability: Math.round(data.stats.avg_prob_12m * 1000) / 10 },
    ];
  }, [data]);

  return (
    <PortalShell
      portal="lender"
      subtitle={
        data
          ? `${data.lender.name} — Portfolio Risk & Employability Monitor`
          : "Lender Portfolio Overview"
      }
    >
      {/* Top Lender Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-slate-600">
            Active Lender:
          </label>
          <select
            value={lenderId}
            onChange={(e) => {
              const id = Number(e.target.value);
              setLenderId(id);
              localStorage.setItem("edulens_lender_id", String(id));
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-teal-500 focus:outline-none"
          >
            {lenders.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        {data && (
          <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800">
            Active Model:{" "}
            <strong className="ml-1 uppercase">{data.active_model}</strong>
          </span>
        )}
      </div>

      {loading || !data ? (
        <Card className="p-10 text-center text-sm text-slate-500">
          Loading portfolio analytics...
        </Card>
      ) : (
        <>
          {/* KPI Bento Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Financed Exposure"
              value={`$${Math.round(data.stats.total_exposure_usd).toLocaleString()}`}
              subtext={`${data.stats.total_borrowers} borrowers • Avg $${Math.round(
                data.stats.avg_loan_usd
              ).toLocaleString()}`}
              icon={<DollarSign className="h-5 w-5" />}
            />
            <StatCard
              label="High-Risk Exposure"
              value={`$${Math.round(data.stats.at_risk_exposure_usd).toLocaleString()}`}
              subtext={`${data.stats.high_risk_count} high-risk • ${data.stats.medium_risk_count} medium-risk`}
              icon={<AlertTriangle className="h-5 w-5" />}
              accent="rose"
            />
            <StatCard
              label="Avg 6-Month Placement"
              value={`${(data.stats.avg_prob_6m * 100).toFixed(1)}%`}
              subtext={`3m: ${(data.stats.avg_prob_3m * 100).toFixed(1)}% • 12m: ${(
                data.stats.avg_prob_12m * 100
              ).toFixed(1)}%`}
              icon={<Users className="h-5 w-5" />}
            />
            <StatCard
              label="Avg Expected Salary"
              value={`$${Math.round(data.stats.avg_expected_salary_usd).toLocaleString()}`}
              subtext="Predicted post-graduation starting pay"
              icon={<Briefcase className="h-5 w-5" />}
            />
          </div>

          {/* Charts Bento Row */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader
                title="Delay Risk Classification"
                subtitle="Portfolio split by 6-month placement risk"
              />
              <div className="h-64 p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {pieData.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={RISK_COLORS[entry.name]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-center gap-4 border-t border-slate-100 px-4 py-3 text-xs">
                {pieData.map((d) => (
                  <span key={d.name} className="flex items-center gap-1.5 text-slate-600">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: RISK_COLORS[d.name] }}
                    />
                    {d.name}: <strong>{d.value}</strong>
                  </span>
                ))}
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Cumulative Placement Curve"
                subtitle="Portfolio average across 3, 6, and 12 months"
              />
              <div className="h-72 p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={curveData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="horizon" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(v) => [`${v}%`, "Placement Prob"]} />
                    <Area
                      type="monotone"
                      dataKey="probability"
                      stroke="#0d9488"
                      fill="#ccfbf1"
                      strokeWidth={2.5}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Risk by Field of Study"
                subtitle="Borrower risk distribution across programs"
              />
              <div className="h-72 p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.risk_by_field}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="field" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="Low" stackId="a" fill="#0d9488" />
                    <Bar dataKey="Medium" stackId="a" fill="#d97706" />
                    <Bar dataKey="High" stackId="a" fill="#e11d48" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Searchable Borrowers Table */}
          <Card>
            <CardHeader
              title="Financed Borrowers"
              subtitle="Click any borrower to inspect SHAP drivers, loan terms, and placement curve"
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search name, ID, field..."
                      className="rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                  <select
                    value={riskFilter}
                    onChange={(e) =>
                      setRiskFilter(
                        e.target.value as "All" | "High" | "Medium" | "Low"
                      )
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-teal-500 focus:outline-none"
                  >
                    <option value="All">All Risk Tiers</option>
                    <option value="High">High Risk</option>
                    <option value="Medium">Medium Risk</option>
                    <option value="Low">Low Risk</option>
                  </select>
                </div>
              }
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Borrower</th>
                    <th className="px-4 py-3">Program & Country</th>
                    <th className="px-4 py-3">Loan & EMI</th>
                    <th className="px-4 py-3">CGPA</th>
                    <th className="px-4 py-3">3m / 6m / 12m Prob</th>
                    <th className="px-4 py-3">Expected Salary</th>
                    <th className="px-4 py-3">Risk Tier</th>
                    <th className="px-4 py-3 text-right">Explain</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBorrowers.map((b) => (
                    <tr
                      key={b.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {b.full_name}
                        </p>
                        <p className="font-mono text-[11px] text-slate-400">
                          {b.student_id}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-slate-800">
                          {b.degree_level} • {b.field_of_study}
                        </p>
                        <p className="text-slate-500">{b.destination_country}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          ${Math.round(b.loan_amount_usd).toLocaleString()}
                        </p>
                        <p className="text-slate-500">
                          ${Math.round(b.estimated_emi_usd)}/mo • {b.interest_rate}%
                        </p>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {b.cgpa.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700">
                        {(b.prob_3m * 100).toFixed(0)}% /{" "}
                        <strong className="text-slate-900">
                          {(b.prob_6m * 100).toFixed(0)}%
                        </strong>{" "}
                        / {(b.prob_12m * 100).toFixed(0)}%
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        ${Math.round(b.expected_salary_min / 1000)}k–$
                        {Math.round(b.expected_salary_max / 1000)}k
                      </td>
                      <td className="px-4 py-3">
                        <RiskBadge tier={b.risk_tier} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/lender/students/${b.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-100"
                        >
                          SHAP
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </PortalShell>
  );
}
