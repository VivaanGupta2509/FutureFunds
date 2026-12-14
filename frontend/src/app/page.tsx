"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  GraduationCap,
  Landmark,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { api, LenderSummary, StudentLoginItem } from "@/lib/api";
import { Button, Card } from "@/components/ui/primitives";

export default function HomePage() {
  const router = useRouter();
  const [lenders, setLenders] = useState<LenderSummary[]>([]);
  const [students, setStudents] = useState<StudentLoginItem[]>([]);
  const [selectedLenderId, setSelectedLenderId] = useState<number>(1);
  const [selectedStudentId, setSelectedStudentId] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.listLenders(), api.listStudentsForLogin()])
      .then(([l, s]) => {
        setLenders(l);
        setStudents(s);
        if (l.length > 0) setSelectedLenderId(l[0].id);
        if (s.length > 0) setSelectedStudentId(s[0].id);
      })
      .catch((err) => setError(err.message || "Failed to connect to FastAPI backend"))
      .finally(() => setLoading(false));
  }, []);

  const enterLenderPortal = () => {
    localStorage.setItem("edulens_lender_id", String(selectedLenderId));
    router.push("/lender");
  };

  const enterStudentPortal = () => {
    localStorage.setItem("edulens_student_id", String(selectedStudentId));
    router.push("/student");
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-xs">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-slate-900">
                EduLens AI
              </h1>
              <p className="text-xs text-slate-500">
                Education Loan Monitoring & Student Employability Platform
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Localhost ML Demo
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-slate-900">
            Aligning Education Financing with Career Success
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Select a demo portal below. Lenders gain explainable 3-, 6-, and
            12-month placement risk visibility powered by LightGBM, XGBoost, and
            SHAP. Students receive supportive, actionable career roadmaps without
            seeing risk scores.
          </p>
        </div>

        {error && (
          <div className="mx-auto mt-6 max-w-2xl rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            Backend connection error: {error}. Make sure FastAPI is running on{" "}
            <code className="font-mono">http://127.0.0.1:8000</code>.
          </div>
        )}

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {/* Lender Demo Login */}
          <Card className="flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Landmark className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">
                    Lender Portal
                  </h3>
                  <p className="text-xs text-slate-500">
                    Portfolio risk, SHAP explainability, model benchmarks & What-If
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  Select Financed Lender Account
                </label>
                <select
                  value={selectedLenderId}
                  onChange={(e) => setSelectedLenderId(Number(e.target.value))}
                  disabled={loading || lenders.length === 0}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-500 focus:outline-none"
                >
                  {lenders.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.borrower_count} borrowers • \$
                      {Math.round(l.portfolio_exposure_usd / 1000)}k exposure)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <Button
              onClick={enterLenderPortal}
              disabled={loading || lenders.length === 0}
              className="mt-6 w-full py-2.5"
            >
              Enter Lender Dashboard
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Card>

          {/* Student Demo Login */}
          <Card className="flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">
                    Student Portal
                  </h3>
                  <p className="text-xs text-slate-500">
                    Profile management, career recommendations & milestone roadmap
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  Select Student Profile
                </label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(Number(e.target.value))}
                  disabled={loading || students.length === 0}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-500 focus:outline-none"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.student_id}) — {s.degree_level}{" "}
                      {s.field_of_study} ({s.destination_country})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <Button
              onClick={enterStudentPortal}
              disabled={loading || students.length === 0}
              className="mt-6 w-full py-2.5"
            >
              Enter Student Career Hub
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Card>
        </div>
      </main>
    </div>
  );
}
