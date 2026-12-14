"use client";

import React, { useEffect, useState } from "react";
import {
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { PortalShell } from "@/components/layout/PortalShell";
import { Button, Card, CardHeader, StatCard } from "@/components/ui/primitives";
import { api, DatasetRowsResponse } from "@/lib/api";

export default function DatasetManagementPage() {
  const [data, setData] = useState<DatasetRowsResponse | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [fieldFilter, setFieldFilter] = useState("All");
  const [retraining, setRetraining] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [newRow, setNewRow] = useState({
    cgpa: 8.2,
    backlogs: 0,
    degree_level: "Masters",
    field_of_study: "CS & AI",
    stem_designated: 1,
    institute_tier: 1,
    institute_placement_rate: 0.85,
    destination_country: "USA",
    industry_demand_index: 0.85,
    macro_job_market_index: 0.78,
    visa_friendliness_score: 0.7,
    internships_count: 2,
    internship_performance_score: 8.5,
    certifications_count: 3,
    projects_count: 4,
    skills_match_score: 0.82,
    prior_work_exp_months: 12,
    applications_submitted: 50,
    interviews_scheduled: 6,
    job_portal_activity_score: 0.8,
    loan_amount_usd: 60000,
    lender_name: "Prodigy Finance",
    placed_3m: 1,
    placed_6m: 1,
    placed_12m: 1,
    starting_salary_usd: 105000,
  });

  const loadRows = () => {
    api
      .listDatasetRows({
        page,
        page_size: 20,
        search,
        field_of_study: fieldFilter,
      })
      .then(setData)
      .catch(console.error);
  };

  useEffect(() => {
    loadRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, fieldFilter]);

  const handleRetrain = async () => {
    setRetraining(true);
    setBanner(null);
    try {
      const res = await api.retrainModels();
      setBanner(
        `Retrained LightGBM & XGBoost on updated CSV! Active model (${res.active_model.toUpperCase()}) refreshed predictions for ${res.repredicted_demo_students} demo borrowers.`
      );
      loadRows();
    } catch (err) {
      setBanner(`Retrain error: ${(err as Error).message}`);
    } finally {
      setRetraining(false);
    }
  };

  const handleAddRow = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await api.addDatasetRow(newRow);
    setBanner(
      `Added ${res.student_id} to training CSV (${res.total_rows.toLocaleString()} rows). Click "Retrain Models" to update ML weights and dashboards.`
    );
    setShowAdd(false);
    loadRows();
  };

  const handleDelete = async (studentId: string) => {
    const res = await api.deleteDatasetRow(studentId);
    setBanner(
      `Deleted ${studentId} from CSV (${res.total_rows.toLocaleString()} rows remaining). Click "Retrain Models" to apply.`
    );
    loadRows();
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await api.uploadDatasetCsv(file);
    setBanner(
      `Uploaded CSV (${res.total_rows.toLocaleString()} rows). Click "Retrain Models" to retrain LightGBM & XGBoost.`
    );
    setPage(1);
    loadRows();
  };

  return (
    <PortalShell
      portal="lender"
      subtitle="Training Dataset Management (CSV) & Live Retraining"
    >
      {banner && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">
          {banner}
        </div>
      )}

      {/* Action Bar */}
      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            students_dataset.csv
          </h2>
          <p className="text-xs text-slate-500">
            Separate from the 120-student demo cohort. Edits persist to CSV and
            trigger full model retraining on demand.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => setShowAdd(!showAdd)}>
            <Plus className="h-4 w-4" />
            Add Record
          </Button>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <Upload className="h-4 w-4" />
            Upload CSV
            <input
              type="file"
              accept=".csv"
              onChange={handleUpload}
              className="hidden"
            />
          </label>
          <Button onClick={handleRetrain} disabled={retraining}>
            <RefreshCw
              className={`h-4 w-4 ${retraining ? "animate-spin" : ""}`}
            />
            {retraining ? "Retraining..." : "Retrain Models & Refresh"}
          </Button>
        </div>
      </Card>

      {/* Summary Stats */}
      {data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Training Records"
            value={data.total_rows.toLocaleString()}
            subtext="Matching current filter"
          />
          <StatCard
            label="6-Month Placement Rate"
            value={`${(data.summary.placed_6m_rate * 100).toFixed(1)}%`}
            subtext={`3m: ${(data.summary.placed_3m_rate * 100).toFixed(1)}% • 12m: ${(
              data.summary.placed_12m_rate * 100
            ).toFixed(1)}%`}
          />
          <StatCard
            label="Average CGPA"
            value={data.summary.avg_cgpa.toFixed(2)}
            subtext="Across filtered rows"
          />
          <StatCard
            label="Avg Starting Salary"
            value={`$${Math.round(data.summary.avg_salary_usd).toLocaleString()}`}
            subtext="Annualized USD"
          />
        </div>
      )}

      {/* Add Row Form */}
      {showAdd && (
        <Card>
          <CardHeader title="Add Training Record" />
          <form
            onSubmit={handleAddRow}
            className="grid gap-4 p-5 text-xs sm:grid-cols-3 lg:grid-cols-6"
          >
            <div>
              <label className="font-medium text-slate-700">CGPA</label>
              <input
                type="number"
                step="0.1"
                value={newRow.cgpa}
                onChange={(e) =>
                  setNewRow({ ...newRow, cgpa: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="font-medium text-slate-700">Field</label>
              <select
                value={newRow.field_of_study}
                onChange={(e) =>
                  setNewRow({ ...newRow, field_of_study: e.target.value })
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
                  <option key={f}>{f}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-medium text-slate-700">Country</label>
              <select
                value={newRow.destination_country}
                onChange={(e) =>
                  setNewRow({ ...newRow, destination_country: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
              >
                {["USA", "UK", "Canada", "Germany", "Australia", "India"].map(
                  (c) => (
                    <option key={c}>{c}</option>
                  )
                )}
              </select>
            </div>
            <div>
              <label className="font-medium text-slate-700">Skills Match</label>
              <input
                type="number"
                step="0.05"
                min="0.2"
                max="0.99"
                value={newRow.skills_match_score}
                onChange={(e) =>
                  setNewRow({
                    ...newRow,
                    skills_match_score: Number(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="font-medium text-slate-700">Placed 6m (0/1)</label>
              <input
                type="number"
                min="0"
                max="1"
                value={newRow.placed_6m}
                onChange={(e) =>
                  setNewRow({ ...newRow, placed_6m: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full">
                Save Row
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Table */}
      <Card>
        <CardHeader
          title="CSV Dataset Explorer"
          subtitle="Paginated view of students_dataset.csv"
          action={
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      setPage(1);
                      loadRows();
                    }
                  }}
                  placeholder="Search ID, country..."
                  className="rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs focus:border-teal-500 focus:outline-none"
                />
              </div>
              <select
                value={fieldFilter}
                onChange={(e) => {
                  setFieldFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="All">All Fields</option>
                {[
                  "CS & AI",
                  "Data Science",
                  "Engineering",
                  "Finance",
                  "Management",
                  "Healthcare",
                ].map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </div>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Program & Country</th>
                <th className="px-4 py-3">CGPA</th>
                <th className="px-4 py-3">Internships</th>
                <th className="px-4 py-3">Skills Match</th>
                <th className="px-4 py-3">Placed 3m/6m/12m</th>
                <th className="px-4 py-3">Salary</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.rows.map((r) => (
                <tr key={String(r.student_id)} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono text-slate-700">
                    {r.student_id}
                  </td>
                  <td className="px-4 py-2.5">
                    {r.degree_level} • {r.field_of_study} ({r.destination_country})
                  </td>
                  <td className="px-4 py-2.5">{r.cgpa}</td>
                  <td className="px-4 py-2.5">{r.internships_count}</td>
                  <td className="px-4 py-2.5">{r.skills_match_score}</td>
                  <td className="px-4 py-2.5 font-mono">
                    {r.placed_3m} / {r.placed_6m} / {r.placed_12m}
                  </td>
                  <td className="px-4 py-2.5">
                    ${Number(r.starting_salary_usd).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      onClick={() => handleDelete(String(r.student_id))}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      title="Delete row"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
            <span>
              Page {data.page} of {Math.max(1, Math.ceil(data.total_rows / 20))}
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                disabled={page * 20 >= data.total_rows}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </PortalShell>
  );
}
