"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Circle, Clock, Plus } from "lucide-react";
import { PortalShell } from "@/components/layout/PortalShell";
import { Button, Card, CardHeader } from "@/components/ui/primitives";
import { api, RoadmapItem } from "@/lib/api";

export default function StudentRoadmapPage() {
  const [studentId, setStudentId] = useState<number>(1);
  const [items, setItems] = useState<RoadmapItem[]>([]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Skills");

  const load = (id: number) => {
    api.getStudentPortal(id).then((res) => setItems(res.roadmap));
  };

  useEffect(() => {
    const id = Number(localStorage.getItem("edulens_student_id") || "1");
    setStudentId(id);
    load(id);
  }, []);

  const cycleStatus = async (item: RoadmapItem) => {
    const next =
      item.status === "pending"
        ? "in_progress"
        : item.status === "in_progress"
        ? "completed"
        : "pending";
    const updated = await api.updateRoadmapItem(studentId, item.id, next);
    setItems((prev) => prev.map((it) => (it.id === item.id ? updated : it)));
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const created = await api.addRoadmapItem(studentId, {
      title: title.trim(),
      category,
      impact_area: "Career Readiness",
    });
    setItems((prev) => [created, ...prev]);
    setTitle("");
  };

  const completed = items.filter((i) => i.status === "completed").length;

  return (
    <PortalShell
      portal="student"
      subtitle="Interactive Career Roadmap & Milestone Tracker"
    >
      <Card>
        <CardHeader
          title="Add Personal Career Goal"
          subtitle={`${completed} of ${items.length} milestones completed`}
        />
        <form
          onSubmit={handleAdd}
          className="flex flex-wrap items-center gap-3 p-5"
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Complete AWS Solutions Architect practice exam"
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            {["Skills", "Experience", "Portfolio", "Credentials", "Interview Prep"].map(
              (c) => (
                <option key={c}>{c}</option>
              )
            )}
          </select>
          <Button type="submit">
            <Plus className="h-4 w-4" />
            Add Milestone
          </Button>
        </form>
      </Card>

      <Card>
        <CardHeader
          title="Your Action Plan"
          subtitle="Click any milestone status pill to cycle Pending → In Progress → Completed"
        />
        <div className="divide-y divide-slate-100">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-4 px-5 py-4"
            >
              <div className="flex items-start gap-3">
                <button
                  onClick={() => cycleStatus(item)}
                  className="mt-0.5 cursor-pointer text-teal-600"
                  title="Toggle status"
                >
                  {item.status === "completed" ? (
                    <CheckCircle2 className="h-5 w-5 text-teal-600" />
                  ) : item.status === "in_progress" ? (
                    <Clock className="h-5 w-5 text-amber-500" />
                  ) : (
                    <Circle className="h-5 w-5 text-slate-300" />
                  )}
                </button>
                <div>
                  <p
                    className={`text-sm font-medium ${
                      item.status === "completed"
                        ? "text-slate-400 line-through"
                        : "text-slate-900"
                    }`}
                  >
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {item.category} •{" "}
                    {item.source === "shap_auto"
                      ? "AI Recommended"
                      : "Personal Goal"}
                  </p>
                </div>
              </div>

              <button
                onClick={() => cycleStatus(item)}
                className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium ${
                  item.status === "completed"
                    ? "border-teal-200 bg-teal-50 text-teal-700"
                    : item.status === "in_progress"
                    ? "border-amber-200 bg-amber-50 text-amber-700"
                    : "border-slate-200 bg-slate-50 text-slate-600"
                }`}
              >
                {item.status === "completed"
                  ? "Completed"
                  : item.status === "in_progress"
                  ? "In Progress"
                  : "Pending"}
              </button>
            </div>
          ))}
        </div>
      </Card>
    </PortalShell>
  );
}
