import React from 'react';
import {
  AlertTriangle,
  CloudRain,
  Droplets,
  Radar,
  RefreshCw,
  Thermometer,
  Wind,
} from 'lucide-react';

export default function WeatherView({
  worldState,
  busyAction,
  onScanWeather,
}) {
  const weather = worldState?.weather;
  const rainMm = weather?.precipitation_mm ?? 0;
  const heavyRain = Boolean(weather?.heavy_rain);

  const forecast = [
    { window: 'Now', rain: `${rainMm} mm`, wind: heavyRain ? '38 km/h' : '18 km/h', temp: '27°C', risk: heavyRain ? 'High' : 'Moderate' },
    { window: '+3 hrs', rain: `${(rainMm + 2.4).toFixed(1)} mm`, wind: '32 km/h', temp: '26°C', risk: heavyRain ? 'Severe' : 'Moderate' },
    { window: '+6 hrs', rain: `${(rainMm + 1.1).toFixed(1)} mm`, wind: '27 km/h', temp: '25°C', risk: 'Elevated' },
    { window: '+12 hrs', rain: '3.2 mm', wind: '19 km/h', temp: '26°C', risk: 'Low' },
  ];

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-white">
            Live Weather &amp; Monsoon Radar Intelligence
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Open-Meteo precipitation feed (5-min TTL cache) for the Kochi /
            Periyar river basin
          </p>
        </div>
        <button
          type="button"
          onClick={onScanWeather}
          disabled={busyAction}
          className="inline-flex items-center gap-2 rounded-xl border border-sky-400/40 bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-lg transition hover:bg-blue-500 disabled:opacity-55"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Scan Open-Meteo</span>
        </button>
      </div>

      {/* Weather Metrics Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 shadow-lg">
          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-400 uppercase">
            <CloudRain className="h-4 w-4 text-sky-400" /> Precipitation
          </span>
          <p className="mt-2 text-2xl font-extrabold text-white">
            {weather ? `${rainMm} mm` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {weather ? `Source: ${weather.source}` : 'Click Scan Open-Meteo'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 shadow-lg">
          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-400 uppercase">
            <Wind className="h-4 w-4 text-teal-400" /> Wind Gusts
          </span>
          <p className="mt-2 text-2xl font-extrabold text-white">
            {heavyRain ? '38 km/h' : '18 km/h'}
          </p>
          <p className="mt-1 text-xs text-slate-400">SW Monsoon Corridor</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 shadow-lg">
          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-400 uppercase">
            <Droplets className="h-4 w-4 text-blue-400" /> Humidity
          </span>
          <p className="mt-2 text-2xl font-extrabold text-white">
            {heavyRain ? '94%' : '82%'}
          </p>
          <p className="mt-1 text-xs text-slate-400">Basin Saturation High</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 shadow-lg">
          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-400 uppercase">
            <Thermometer className="h-4 w-4 text-amber-400" /> Temperature
          </span>
          <p className="mt-2 text-2xl font-extrabold text-white">27°C</p>
          <p className="mt-1 text-xs text-slate-400">Feels like 30°C</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* SVG Radar Overview */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-xl">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-white uppercase">
            <Radar className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Periyar Basin Radar Overview
          </h3>
          <div className="mt-4 flex items-center justify-center rounded-xl border border-slate-800 bg-slate-950/80 p-6">
            <svg
              viewBox="0 0 220 220"
              className="h-52 w-52"
              role="img"
              aria-label="Corridor precipitation radar sweep"
            >
              <circle cx="110" cy="110" r="95" fill="none" stroke="#1e293b" strokeWidth="1.5" />
              <circle cx="110" cy="110" r="65" fill="none" stroke="#1e293b" strokeWidth="1.5" />
              <circle cx="110" cy="110" r="35" fill="none" stroke="#1e293b" strokeWidth="1.5" />
              <line x1="15" y1="110" x2="205" y2="110" stroke="#1e293b" strokeWidth="1" />
              <line x1="110" y1="15" x2="110" y2="205" stroke="#1e293b" strokeWidth="1" />
              <path
                d="M110,110 L110,15 A95,95 0 0,1 195,70 Z"
                fill="rgba(56, 189, 248, 0.22)"
              />
              <circle
                cx="128"
                cy="74"
                r={heavyRain ? 22 : 12}
                fill={heavyRain ? 'rgba(239, 68, 68, 0.45)' : 'rgba(45, 212, 191, 0.35)'}
              />
              <circle cx="110" cy="110" r="4" fill="#38bdf8" />
            </svg>
          </div>
        </div>

        {/* Forecast & Warnings */}
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-xl">
          <h3 className="text-sm font-extrabold text-white uppercase">
            Modelled Corridor Outlook &amp; Warnings (Simulated from Baseline)
          </h3>

          {heavyRain && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-500/50 bg-red-950/80 p-3.5 text-xs text-red-100">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
              <div>
                <p className="font-extrabold uppercase">
                  Heavy Rain Threshold Exceeded (&gt;= 10 mm)
                </p>
                <p className="mt-0.5">
                  Periyar River catchment flash-flood alert active. Monitor
                  Edappally–Aluva bridge crossings closely.
                </p>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {forecast.map((row) => (
              <div
                key={row.window}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2.5 text-xs"
              >
                <span className="font-extrabold text-white">{row.window}</span>
                <span className="text-sky-300">{row.rain}</span>
                <span className="text-slate-300">{row.wind}</span>
                <span className="text-slate-300">{row.temp}</span>
                <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 font-bold text-slate-200">
                  {row.risk}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
