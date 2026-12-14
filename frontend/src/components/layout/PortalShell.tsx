"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Compass,
  Database,
  GitCompare,
  GraduationCap,
  Landmark,
  LogOut,
  Sliders,
  UserCheck,
} from "lucide-react";
import { cn } from "@/components/ui/primitives";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

export function PortalShell({
  portal,
  subtitle,
  children,
}: {
  portal: "lender" | "student";
  subtitle: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const lenderNav: NavItem[] = [
    {
      label: "Portfolio Overview",
      href: "/lender",
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      label: "Model Comparison",
      href: "/lender/models",
      icon: <GitCompare className="h-4 w-4" />,
    },
    {
      label: "What-If Simulator",
      href: "/lender/what-if",
      icon: <Sliders className="h-4 w-4" />,
    },
    {
      label: "Dataset & Retraining",
      href: "/lender/dataset",
      icon: <Database className="h-4 w-4" />,
    },
  ];

  const studentNav: NavItem[] = [
    {
      label: "Career Hub",
      href: "/student",
      icon: <GraduationCap className="h-4 w-4" />,
    },
    {
      label: "My Profile",
      href: "/student/profile",
      icon: <UserCheck className="h-4 w-4" />,
    },
    {
      label: "Career Roadmap",
      href: "/student/roadmap",
      icon: <Compass className="h-4 w-4" />,
    },
  ];

  const nav = portal === "lender" ? lenderNav : studentNav;

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white">
            {portal === "lender" ? (
              <Landmark className="h-4 w-4" />
            ) : (
              <BookOpen className="h-4 w-4" />
            )}
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-slate-900">
              EduLens AI
            </p>
            <p className="text-[11px] font-medium text-teal-700">
              {portal === "lender" ? "Lender Analytics" : "Student Career Hub"}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {nav.map((item) => {
            const active =
              item.href === "/lender" || item.href === "/student"
                ? pathname === item.href
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-teal-50 text-teal-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                {item.icon}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="h-3.5 w-3.5" />
            Switch Demo Account
          </Link>
        </div>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
          <div>
            <p className="text-sm font-semibold text-slate-900">{subtitle}</p>
          </div>
          <div className="flex items-center gap-3 md:hidden">
            <Link
              href="/"
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              Switch Portal
            </Link>
          </div>
        </header>

        <main className="flex-1 p-6">
          <div className="mx-auto max-w-7xl space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
