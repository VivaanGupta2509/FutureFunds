"use client";

import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { PortalShell } from "@/components/layout/PortalShell";
import { Button, Card, CardHeader } from "@/components/ui/primitives";
import { api } from "@/lib/api";

export default function StudentProfilePage() {
  const [studentId, setStudentId] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    cgpa: 7.5,
    backlogs: 0,
    internships_count: 1,
    internship_performance_score: 7.5,
    certifications_count: 2,
    projects_count: 3,
    skills_match_score: 0.72,
    prior_work_exp_months: 12,
    applications_submitted: 35,
    interviews_scheduled: 3,
    job_portal_activity_score: 0.65,
    skillsText: "",
  });

  useEffect(() => {
    const id = Number(localStorage.getItem("edulens_student_id") || "1");
    setStudentId(id);
    api
      .getStudentPortal(id)
      .then((res) => {
        setForm({
          cgpa: res.profile.cgpa,
          backlogs: res.profile.backlogs,
          internships_count: res.profile.internships_count,
          internship_performance_score: res.profile.internship_performance_score,
          certifications_count: res.profile.certifications_count,
          projects_count: res.profile.projects_count,
          skills_match_score: res.profile.skills_match_score,
          prior_work_exp_months: res.profile.prior_work_exp_months,
          applications_submitted: res.profile.applications_submitted,
          interviews_scheduled: res.profile.interviews_scheduled,
          job_portal_activity_score: res.profile.job_portal_activity_score,
          skillsText: res.profile.skills.join(", "),
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const skills = form.skillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      await api.updateStudentProfile(studentId, {
        cgpa: form.cgpa,
        backlogs: form.backlogs,
        internships_count: form.internships_count,
        internship_performance_score: form.internship_performance_score,
        certifications_count: form.certifications_count,
        projects_count: form.projects_count,
        skills_match_score: form.skills_match_score,
        prior_work_exp_months: form.prior_work_exp_months,
        applications_submitted: form.applications_submitted,
        interviews_scheduled: form.interviews_scheduled,
        job_portal_activity_score: form.job_portal_activity_score,
        skills,
      });
      setSavedMsg(
        "Profile updated! Your personalized career recommendations have been refreshed."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalShell
      portal="student"
      subtitle="My Academic & Career Profile"
    >
      {savedMsg && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">
          {savedMsg}
        </div>
      )}

      <Card>
        <CardHeader
          title="Edit Profile & Job Search Activity"
          subtitle="Keep your achievements up to date to receive tailored career recommendations"
        />
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Loading profile...</div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6 p-6 text-xs">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="font-medium text-slate-700">CGPA (0–10)</label>
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  max="10"
                  value={form.cgpa}
                  onChange={(e) =>
                    setForm({ ...form, cgpa: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700">
                  Pending Backlogs
                </label>
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={form.backlogs}
                  onChange={(e) =>
                    setForm({ ...form, backlogs: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700">
                  Completed Internships
                </label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={form.internships_count}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      internships_count: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700">
                  Internship Performance (0–10)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  value={form.internship_performance_score}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      internship_performance_score: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700">
                  Certifications Count
                </label>
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={form.certifications_count}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      certifications_count: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700">
                  Applied Projects Count
                </label>
                <input
                  type="number"
                  min="0"
                  max="30"
                  value={form.projects_count}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      projects_count: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700">
                  Prior Work Experience (Months)
                </label>
                <input
                  type="number"
                  min="0"
                  max="120"
                  value={form.prior_work_exp_months}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      prior_work_exp_months: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700">
                  Applications Submitted
                </label>
                <input
                  type="number"
                  min="0"
                  max="500"
                  value={form.applications_submitted}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      applications_submitted: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700">
                  Interviews Scheduled
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={form.interviews_scheduled}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      interviews_scheduled: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="font-medium text-slate-700">
                Technical & Domain Skills (comma-separated)
              </label>
              <input
                type="text"
                value={form.skillsText}
                onChange={(e) =>
                  setForm({ ...form, skillsText: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Profile Changes"}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </PortalShell>
  );
}
