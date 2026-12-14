"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PortalShell } from "@/components/layout/PortalShell";
import { Card, CardHeader, RiskBadge } from "@/components/ui/primitives";
import { api, LenderStudentDetail } from "@/lib/api";

function LenderStudentDetailContent() {
  const params = useParams<{ id: string }>();
  const studentId = Number(params.id);
  const [detail, setDetail] = useState<LenderStudentDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getLenderStudentDetail(studentId)
      .then(setDetail)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [studentId]);

  if (loading || !detail) {
    return (
      <PortalShell portal="lender" subtitle="Borrower Risk & SHAP Analysis">
        <Card className="p-10 text-center text-sm text-slate-500">
          Loading borrower analysis...
        </Card>
      </PortalShell>
    );
  }

  const curveData = [
    { horizon: "3 Months", probability: Math.round(detail.prob_3m * 1000) / 10 },
    { horizon: "6 Months", probability: Math.round(detail.prob_6m * 1000) / 10 },
    { horizon: "12 Months", probability: Math.round(detail.prob_12m * 1000) / 10 },
  ];

  const shapChartData = [...detail.shap_drivers]
    .slice(0, 8)
    .reverse()
    .map((d) => ({
      label: d.label,
      shap_value: d.shap_value,
      impact: d.impact,
    }));

  return (
    <PortalShell
      portal="lender"
      subtitle={`Borrower Deep-Dive — ${detail.full_name} (${detail.student_id})`}
    >
      <div className="flex items-center justify-between">
        <Link
          href="/lender"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Portfolio
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">
            Explained by <strong className="uppercase">{detail.model_name}</strong>
          </span>
          <RiskBadge tier={detail.risk_tier} />
        </div>
      </div>

      {/* Top Summary Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Loan & Repayment Profile
          </p>
          <div className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Lender</span>
              <span className="font-medium text-slate-900">{detail.lender_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Loan Amount</span>
              <span className="font-semibold text-slate-900">
                ${Math.round(detail.loan_amount_usd).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Interest / Tenure</span>
              <span className="text-slate-800">
                {detail.interest_rate}% • {detail.tenure_months} mos
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Estimated EMI</span>
              <span className="font-medium text-slate-900">
                ${Math.round(detail.estimated_emi_usd).toLocaleString()}/mo
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Expected Salary Range</span>
              <span className="font-semibold text-teal-700">
                ${Math.round(detail.expected_salary_min).toLocaleString()} – $
                {Math.round(detail.expected_salary_max).toLocaleString()}
              </span>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Academic & Market Context
          </p>
          <div className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Program</span>
              <span className="font-medium text-slate-900">
                {detail.degree_level} • {detail.field_of_study}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Destination & Tier</span>
              <span className="text-slate-800">
                {detail.destination_country} • Tier {detail.institute_tier}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">CGPA / Backlogs</span>
              <span className="font-medium text-slate-900">
                {detail.cgpa.toFixed(2)} / {detail.backlogs}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Internships / Projects</span>
              <span className="text-slate-800">
                {detail.internships_count} / {detail.projects_count}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Applications / Interviews</span>
              <span className="text-slate-800">
                {detail.applications_submitted} / {detail.interviews_scheduled}
              </span>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Cumulative Placement Probability"
            subtitle="Guaranteed monotonic 3 / 6 / 12-month forecast"
          />
          <div className="h-48 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={curveData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="horizon" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => [`${v}%`, "Probability"]} />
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
      </div>

      {/* SHAP Explainability Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="SHAP Feature Contributions"
            subtitle="Teal bars increase placement likelihood; rose bars increase delay risk"
          />
          <div className="h-80 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={shapChartData}
                layout="vertical"
                margin={{ left: 30, right: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis
                  dataKey="label"
                  type="category"
                  width={150}
                  tick={{ fontSize: 11 }}
                />
                <ReferenceLine x={0} stroke="#64748b" />
                <Tooltip />
                <Bar dataKey="shap_value" radius={[4, 4, 4, 4]}>
                  {shapChartData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.shap_value >= 0 ? "#0d9488" : "#e11d48"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Top Individual Risk & Readiness Drivers"
            subtitle="Exact TreeExplainer attributions for this borrower"
          />
          <div className="divide-y divide-slate-100">
            {detail.shap_drivers.slice(0, 8).map((d) => (
              <div
                key={d.feature}
                className="flex items-center justify-between px-5 py-3 text-xs"
              >
                <div>
                  <p className="font-medium text-slate-900">{d.label}</p>
                  <p className="text-slate-500">
                    Observed value:{" "}
                    <span className="font-mono text-slate-700">
                      {String(d.value)}
                    </span>
                  </p>
                </div>
                <span
                  className={`font-mono font-semibold ${
                    d.shap_value >= 0 ? "text-teal-700" : "text-rose-600"
                  }`}
                >
                  {d.shap_value >= 0 ? "+" : ""}
                  {d.shap_value.toFixed(4)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </PortalShell>
  );
}

export default function LenderStudentDetailPage() {
  return (
    <Suspense
      fallback={
        <PortalShell portal="lender" subtitle="Borrower Risk & SHAP Analysis">
          <Card className="p-10 text-center text-sm text-slate-500">
            Loading borrower analysis...
          </Card>
        </PortalShell>
      }
    >
      <LenderStudentDetailContent />
    </Suspense>
  );
}
