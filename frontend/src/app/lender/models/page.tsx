"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, RefreshCw } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PortalShell } from "@/components/layout/PortalShell";
import { Button, Card, CardHeader } from "@/components/ui/primitives";
import { api, ModelComparisonResponse, ModelMetricRun } from "@/lib/api";

function ConfusionMatrixCard({
  title,
  matrix,
}: {
  title: string;
  matrix: [[number, number], [number, number]];
}) {
  const [[tn, fp], [fn, tp]] = matrix;
  return (
    <Card>
      <CardHeader
        title={`${title} Confusion Matrix`}
        subtitle="Test split (20% stratified holdout)"
      />
      <div className="p-5">
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div />
          <div className="font-semibold text-slate-500">Pred: Delayed</div>
          <div className="font-semibold text-slate-500">Pred: Placed</div>

          <div className="flex items-center justify-end pr-2 font-semibold text-slate-500">
            Actual: Delayed
          </div>
          <div className="rounded-lg border border-teal-200 bg-teal-50 p-3">
            <p className="text-[11px] text-teal-700">True Neg</p>
            <p className="text-lg font-semibold text-teal-900">{tn}</p>
          </div>
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
            <p className="text-[11px] text-rose-700">False Pos</p>
            <p className="text-lg font-semibold text-rose-900">{fp}</p>
          </div>

          <div className="flex items-center justify-end pr-2 font-semibold text-slate-500">
            Actual: Placed
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="text-[11px] text-amber-700">False Neg</p>
            <p className="text-lg font-semibold text-amber-900">{fn}</p>
          </div>
          <div className="rounded-lg border border-teal-200 bg-teal-50 p-3">
            <p className="text-[11px] text-teal-700">True Pos</p>
            <p className="text-lg font-semibold text-teal-900">{tp}</p>
          </div>
        </div>
      </div>
    </Card>
  );
}

export default function ModelComparisonPage() {
  const [data, setData] = useState<ModelComparisonResponse | null>(null);
  const [switching, setSwitching] = useState(false);

  const load = () => {
    api.getModelComparison().then(setData).catch(console.error);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSwitch = async (modelName: "lightgbm" | "xgboost") => {
    setSwitching(true);
    try {
      await api.switchActiveModel(modelName);
      load();
    } finally {
      setSwitching(false);
    }
  };

  if (!data || !data.models.lightgbm || !data.models.xgboost) {
    return (
      <PortalShell portal="lender" subtitle="LightGBM vs XGBoost Benchmark">
        <Card className="p-10 text-center text-sm text-slate-500">
          Loading model comparison metrics...
        </Card>
      </PortalShell>
    );
  }

  const lgb: ModelMetricRun = data.models.lightgbm;
  const xgb: ModelMetricRun = data.models.xgboost;

  const metricChart = [
    { metric: "Accuracy", LightGBM: lgb.accuracy, XGBoost: xgb.accuracy },
    { metric: "Precision", LightGBM: lgb.precision_score, XGBoost: xgb.precision_score },
    { metric: "Recall", LightGBM: lgb.recall_score, XGBoost: xgb.recall_score },
    { metric: "F1-Score", LightGBM: lgb.f1_score, XGBoost: xgb.f1_score },
    { metric: "ROC-AUC", LightGBM: lgb.roc_auc, XGBoost: xgb.roc_auc },
  ];

  const rows = [
    { label: "Accuracy", l: lgb.accuracy.toFixed(4), x: xgb.accuracy.toFixed(4) },
    { label: "Precision", l: lgb.precision_score.toFixed(4), x: xgb.precision_score.toFixed(4) },
    { label: "Recall", l: lgb.recall_score.toFixed(4), x: xgb.recall_score.toFixed(4) },
    { label: "F1-Score", l: lgb.f1_score.toFixed(4), x: xgb.f1_score.toFixed(4) },
    { label: "ROC-AUC", l: lgb.roc_auc.toFixed(4), x: xgb.roc_auc.toFixed(4) },
    { label: "Brier Score (lower is better)", l: lgb.brier_score.toFixed(4), x: xgb.brier_score.toFixed(4) },
    { label: "Salary RMSE (USD)", l: `$${lgb.salary_rmse.toLocaleString()}`, x: `$${xgb.salary_rmse.toLocaleString()}` },
    { label: "Salary R²", l: lgb.salary_r2.toFixed(4), x: xgb.salary_r2.toFixed(4) },
    { label: "Training Time", l: `${lgb.train_time_ms.toFixed(1)} ms`, x: `${xgb.train_time_ms.toFixed(1)} ms` },
    { label: "Inference Latency / Sample", l: `${lgb.inference_latency_ms.toFixed(4)} ms`, x: `${xgb.inference_latency_ms.toFixed(4)} ms` },
  ];

  return (
    <PortalShell
      portal="lender"
      subtitle="LightGBM vs XGBoost — Identical Split Performance Comparison"
    >
      {/* Active Model Banner */}
      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            Active Production Inference Model:{" "}
            <span className="text-teal-700 uppercase">{data.active_model}</span>
          </p>
          <p className="text-xs text-slate-500">
            Trained on {data.dataset_rows.toLocaleString()} rows • Last trained{" "}
            {new Date(data.trained_at).toLocaleString()}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={data.active_model === "lightgbm" ? "primary" : "secondary"}
            disabled={switching || data.active_model === "lightgbm"}
            onClick={() => handleSwitch("lightgbm")}
          >
            {data.active_model === "lightgbm" ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Use LightGBM
          </Button>
          <Button
            variant={data.active_model === "xgboost" ? "primary" : "secondary"}
            disabled={switching || data.active_model === "xgboost"}
            onClick={() => handleSwitch("xgboost")}
          >
            {data.active_model === "xgboost" ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Use XGBoost
          </Button>
        </div>
      </Card>

      {/* Metrics Table + Chart */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Head-to-Head Evaluation Metrics"
            subtitle="Computed on identical 80/20 stratified holdout split"
          />
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Metric</th>
                <th className="px-4 py-3">LightGBM</th>
                <th className="px-4 py-3">XGBoost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.label}>
                  <td className="px-4 py-2.5 font-medium text-slate-700">
                    {r.label}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-900">{r.l}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-900">{r.x}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card>
          <CardHeader
            title="Classification & Calibration Comparison"
            subtitle="Higher is better across accuracy, precision, recall, F1, ROC-AUC"
          />
          <div className="h-80 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metricChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                <YAxis domain={[0.5, 1.0]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="LightGBM" fill="#0d9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="XGBoost" fill="#0284c7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Confusion Matrices */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ConfusionMatrixCard title="LightGBM" matrix={lgb.confusion_matrix} />
        <ConfusionMatrixCard title="XGBoost" matrix={xgb.confusion_matrix} />
      </div>

      {/* Feature Importance Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="LightGBM Top Feature Importances"
            subtitle="Normalized split/gain contribution"
          />
          <div className="h-80 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[...lgb.feature_importance].slice(0, 10).reverse()}
                layout="vertical"
                margin={{ left: 30, right: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis dataKey="feature" type="category" width={150} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="importance" fill="#0d9488" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="XGBoost Top Feature Importances"
            subtitle="Normalized gain contribution"
          />
          <div className="h-80 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[...xgb.feature_importance].slice(0, 10).reverse()}
                layout="vertical"
                margin={{ left: 30, right: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis dataKey="feature" type="category" width={150} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="importance" fill="#0284c7" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </PortalShell>
  );
}
