import React, { useState } from 'react';
import { Check, Copy, Download, FileText } from 'lucide-react';
import {
  downloadJsonReport,
  downloadMarkdownReport,
  generateReportPayload,
} from '../utils/reportGenerator.js';

const REPORT_TYPES = [
  { id: 'mission', title: 'Mission Report', desc: 'All dispatched, active, stalled, and delivered supply orders with routes and ETAs.' },
  { id: 'vehicle', title: 'Vehicle Report', desc: 'Fleet unit locations, assigned drivers, capacity, fuel, and maintenance telemetry.' },
  { id: 'supply', title: 'Supply Report', desc: 'Regional supplier inventory balances, reliability scores, and restock predictions.' },
  { id: 'incident', title: 'Incident Report', desc: 'Active hazards, blocked road segments, and simulated disaster timeline.' },
  { id: 'analytics', title: 'Analytics Report', desc: 'Mission success rate, average ETA, population served, and re-route totals.' },
];

export default function ReportsView({ worldState, incidents = [] }) {
  const [selectedId, setSelectedId] = useState('mission');
  const [copied, setCopied] = useState(false);
  const preview = generateReportPayload(selectedId, worldState, incidents);
  const serialized = JSON.stringify(preview, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(serialized);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h2 className="text-xl font-extrabold text-white">
          Downloadable EOC Operational Reports
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Export structured audit reports for emergency command briefings and
          compliance review
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
        {REPORT_TYPES.map((rep) => {
          const active = selectedId === rep.id;
          return (
            <div
              key={rep.id}
              className={`flex flex-col justify-between rounded-2xl border p-4 shadow-lg transition ${
                active
                  ? 'border-sky-400/60 bg-slate-900'
                  : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
              }`}
            >
              <div>
                <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                  <FileText className="h-4 w-4 text-sky-400" aria-hidden="true" />
                  <span>{rep.title}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  {rep.desc}
                </p>
              </div>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedId(rep.id)}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
                >
                  Preview
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadJsonReport(
                      `reliefgrid-${rep.id}-report.json`,
                      generateReportPayload(rep.id, worldState, incidents)
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-400/40 bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-500"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>JSON</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <h3 className="text-sm font-extrabold text-white uppercase">
            Report Preview — {preview.title}
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy JSON'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadMarkdownReport(
                  `reliefgrid-${selectedId}-briefing.md`,
                  preview
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-400/40 bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-500"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Markdown (.md)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadJsonReport(`reliefgrid-${selectedId}-report.json`, preview)
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-600"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download JSON</span>
            </button>
          </div>
        </div>
        <pre className="mt-4 max-h-96 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs text-sky-200">
          {serialized}
        </pre>
      </div>
    </div>
  );
}
