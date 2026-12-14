"use client";

import React, { useEffect, useState } from "react";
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
import { Button, Card, CardHeader, RiskBadge } from "@/components/ui/primitives";
import { api, WhatIfResponse } from "@/lib/api";

const INITIAL_INPUTS = {
  model_name: "lightgbm",
  cgpa: 7.6,
  backlogs: 0,
  degree_level: "Masters",
  field_of_study: "CS & AI",
  stem_designated: 1,
  institute_tier: 2,
  institute_placement_rate: 0.76,
  destination_country: "USA",
  industry_demand_index: 0.82,
  macro_job_market_index: 0.75,
  visa_friendliness_score: 0.68,
  internships_count: 1,
  internship_performance_score: 7.5,
  certifications_count: 2,
  projects_count: 3,
  skills_match_score: 0.72,
  prior_work_exp_months: 12,
  applications_submitted: 45,
  interviews_scheduled: 4,
  job_portal_activity_score: 0.7,
  loan_amount_usd: 55000,
};

export default function WhatIfPage() {
  const [inputs, setInputs] = useState(INITIAL_INPUTS);
  const [result, setResult] = useState<WhatIfResponse | null>(null);
  const [running, setRunning] = useState(false);

  const simulate = async (payload = inputs) => {
    setRunning(true);
    try {
      const res = await api.runWhatIf(payload);
      setResult(res);
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    simulate(INITIAL_INPUTS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateNum = (key: string, val: number) => {
    const next = { ...inputs, [key]: val };
    setInputs(next);
  };

  const curveData = result
    ? [
        { horizon: "3 Months", probability: Math.round(result.prob_3m * 1000) / 10 },
        { horizon: "6 Months", probability: Math.round(result.prob_6m * 1000) / 10 },
        { horizon: "12 Months", probability: Math.round(result.prob_12m * 1000) / 10 },
      ]
    : [];

  const shapData = result
    ? [...result.shap_drivers]
        .slice(0, 7)
        .reverse()
        .map((d) => ({
          label: d.label,
          shap_value: d.shap_value,
        }))
    : [];

  return (
    <PortalShell
      portal="lender"
      subtitle="Interactive What-If Scenario Simulator"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Controls */}
        <Card className="lg:col-span-5">
          <CardHeader
            title="Scenario Parameters"
            subtitle="Adjust borrower & macro signals, then run live ML inference"
            action={
              <Button onClick={() => simulate()} disabled={running}>
                {running ? "Simulating..." : "Run Simulation"}
              </Button>
            }
          />
          <div className="space-y-4 p-5 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-medium text-slate-700">Model</label>
                <select
                  value={inputs.model_name}
                  onChange={(e) =>
                    setInputs({ ...inputs, model_name: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                >
                  <option value="lightgbm">LightGBM</option>
                  <option value="xgboost">XGBoost</option>
                </select>
              </div>
              <div>
                <label className="font-medium text-slate-700">Country</label>
                <select
                  value={inputs.destination_country}
                  onChange={(e) =>
                    setInputs({ ...inputs, destination_country: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                >
                  {["USA", "UK", "Canada", "Germany", "Australia", "India"].map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="font-medium text-slate-700">Field</label>
                <select
                  value={inputs.field_of_study}
                  onChange={(e) =>
                    setInputs({ ...inputs, field_of_study: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                >
                  {[
                    "CS & AI",
                    "Data Science",
                    "Engineering",
                    "Finance",
                    "Management",
                    "Healthcare",
                  ].map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-medium text-slate-700">Degree</label>
                <select
                  value={inputs.degree_level}
                  onChange={(e) =>
                    setInputs({ ...inputs, degree_level: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                >
                  {["Bachelors", "Masters", "MBA", "PhD"].map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {[
              { key: "cgpa", label: "CGPA", min: 5, max: 10, step: 0.1 },
              { key: "backlogs", label: "Backlogs", min: 0, max: 6, step: 1 },
              { key: "internships_count", label: "Internships", min: 0, max: 4, step: 1 },
              { key: "skills_match_score", label: "Skills Match Score", min: 0.2, max: 0.99, step: 0.02 },
              { key: "projects_count", label: "Projects", min: 0, max: 10, step: 1 },
              { key: "certifications_count", label: "Certifications", min: 0, max: 8, step: 1 },
              { key: "interviews_scheduled", label: "Interviews Scheduled", min: 0, max: 20, step: 1 },
              { key: "macro_job_market_index", label: "Macro Job Market Index", min: 0.4, max: 0.96, step: 0.02 },
              { key: "loan_amount_usd", label: "Loan Amount ($)", min: 10000, max: 120000, step: 2000 },
            ].map((s) => (
              <div key={s.key}>
                <div className="flex justify-between font-medium text-slate-700">
                  <span>{s.label}</span>
                  <span className="font-mono text-teal-700">
                    {inputs[s.key as keyof typeof inputs]}
                  </span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={Number(inputs[s.key as keyof typeof inputs])}
                  onChange={(e) => updateNum(s.key, Number(e.target.value))}
                  className="mt-1 w-full accent-teal-600"
                />
              </div>
            ))}
          </div>
        </Card>

        {/* Live Outputs */}
        <div className="space-y-6 lg:col-span-7">
          {result && (
            <>
              <Card className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium uppercase text-slate-500">
                      Simulated Outcome ({result.model_name.toUpperCase()})
                    </p>
                    <p className="mt-1 text-2xl font-semibold text-slate-900">
                      {(result.prob_6m * 100).toFixed(1)}%{" "}
                      <span className="text-sm font-normal text-slate-500">
                        6-month placement probability
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Expected Starting Salary:{" "}
                      <strong className="text-teal-700">
                        ${result.expected_salary_min.toLocaleString()} – $
                        {result.expected_salary_max.toLocaleString()}
                      </strong>
                    </p>
                  </div>
                  <RiskBadge tier={result.risk_tier} />
                </div>
              </Card>

              <Card>
                <CardHeader
                  title="Simulated Cumulative Placement Curve"
                  subtitle="Monotonic 3 / 6 / 12-month forecast"
                />
                <div className="h-56 p-4">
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

              <Card>
                <CardHeader
                  title="Live SHAP Attribution"
                  subtitle="How each parameter drives this simulated outcome"
                />
                <div className="h-72 p-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={shapData}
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
                        {shapData.map((entry, idx) => (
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
            </>
          )}
        </div>
      </div>
    </PortalShell>
  );
}
