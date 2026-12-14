"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Compass,
  FolderGit2,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { PortalShell } from "@/components/layout/PortalShell";
import { Card, CardHeader, StatCard } from "@/components/ui/primitives";
import { api, StudentLoginItem, StudentPortalResponse } from "@/lib/api";

export default function StudentHomePage() {
  const [students, setStudents] = useState<StudentLoginItem[]>([]);
  const [studentId, setStudentId] = useState<number>(1);
  const [data, setData] = useState<StudentPortalResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const saved = Number(localStorage.getItem("edulens_student_id") || "1");
    setStudentId(saved);
    api.listStudentsForLogin().then(setStudents).catch(console.error);
  }, []);

  useEffect(() => {
    setLoading(true);
    api
      .getStudentPortal(studentId)
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [studentId]);

  const completedCount =
    data?.roadmap.filter((r) => r.status === "completed").length || 0;
  const totalRoadmap = data?.roadmap.length || 0;
  const progressPct =
    totalRoadmap > 0 ? Math.round((completedCount / totalRoadmap) * 100) : 0;

  return (
    <PortalShell
      portal="student"
      subtitle={
        data
          ? `Welcome back, ${data.full_name} — Your Career Readiness Hub`
          : "Student Career Hub"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-slate-600">
            Demo Student:
          </label>
          <select
            value={studentId}
            onChange={(e) => {
              const id = Number(e.target.value);
              setStudentId(id);
              localStorage.setItem("edulens_student_id", String(id));
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-teal-500 focus:outline-none"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name} ({s.student_id})
              </option>
            ))}
          </select>
        </div>

        <Link
          href="/student/profile"
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-700"
        >
          <UserCheck className="h-3.5 w-3.5" />
          Update My Profile
        </Link>
      </div>

      {loading || !data ? (
        <Card className="p-10 text-center text-sm text-slate-500">
          Loading your career profile...
        </Card>
      ) : (
        <>
          {/* Supportive KPI Bento Grid (No scores or risk labels) */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Academic CGPA"
              value={data.profile.cgpa.toFixed(2)}
              subtext={`${data.profile.degree_level} • ${data.profile.field_of_study}`}
              icon={<BookOpen className="h-5 w-5" />}
            />
            <StatCard
              label="Internships & Experience"
              value={`${data.profile.internships_count} Internships`}
              subtext={`${data.profile.prior_work_exp_months} mos prior experience`}
              icon={<Briefcase className="h-5 w-5" />}
            />
            <StatCard
              label="Portfolio & Credentials"
              value={`${data.profile.projects_count} Projects`}
              subtext={`${data.profile.certifications_count} industry certifications`}
              icon={<FolderGit2 className="h-5 w-5" />}
            />
            <StatCard
              label="Application Activity"
              value={`${data.profile.applications_submitted} Applied`}
              subtext={`${data.profile.interviews_scheduled} interviews scheduled`}
              icon={<Award className="h-5 w-5" />}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Personalized Recommendations */}
            <Card className="lg:col-span-7">
              <CardHeader
                title="Personalized Career Recommendations"
                subtitle="Tailored next steps based on your current profile & industry demand"
                action={
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-medium text-teal-700">
                    <Sparkles className="h-3 w-3" />
                    AI Guided
                  </span>
                }
              />
              <div className="divide-y divide-slate-100">
                {data.recommendations.map((rec, i) => (
                  <div key={i} className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {rec.category}
                      </span>
                      <span className="text-[11px] font-medium text-teal-700">
                        {rec.priority} Focus
                      </span>
                    </div>
                    <h4 className="mt-2 text-sm font-semibold text-slate-900">
                      {rec.title}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {rec.action}
                    </p>
                  </div>
                ))}
              </div>
            </Card>

            {/* Skills, Projects & Roadmap Progress */}
            <div className="space-y-6 lg:col-span-5">
              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Compass className="h-4 w-4 text-teal-600" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Roadmap Progress
                    </h3>
                  </div>
                  <span className="text-xs font-semibold text-teal-700">
                    {progressPct}% Complete
                  </span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-teal-600 transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {completedCount} of {totalRoadmap} career milestones completed
                </p>
                <Link
                  href="/student/roadmap"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:underline"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Manage Career Roadmap →
                </Link>
              </Card>

              <Card className="p-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Skills & Certifications
                </h3>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {data.profile.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
                {data.profile.certifications.length > 0 && (
                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <p className="text-[11px] font-semibold uppercase text-slate-500">
                      Certifications
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                      {data.profile.certifications.map((c) => (
                        <li key={c}>• {c}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>
            </div>
          </div>
        </>
      )}
    </PortalShell>
  );
}
