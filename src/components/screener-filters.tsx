"use client";

import { useState } from "react";
import { BookmarkPlus, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useMarketStore, useUserDataStore, newCondition } from "@/store/market-store";
import type { FilterCondition, FilterOperator, StockField } from "@/types/stock";

const fields: Array<{ value: StockField; label: string; numeric: boolean }> = [
  { value: "symbol", label: "Symbol", numeric: false },
  { value: "name", label: "Company", numeric: false },
  { value: "exchange", label: "Exchange", numeric: false },
  { value: "market", label: "Market", numeric: false },
  { value: "country", label: "Country", numeric: false },
  { value: "currency", label: "Currency", numeric: false },
  { value: "sector", label: "Sector", numeric: false },
  { value: "marketCap", label: "Market cap", numeric: true },
  { value: "price", label: "Price", numeric: true },
  { value: "changePercent", label: "Change %", numeric: true },
  { value: "volume", label: "Volume", numeric: true },
  { value: "peRatio", label: "P/E ratio", numeric: true },
  { value: "eps", label: "EPS", numeric: true },
  { value: "dividendYield", label: "Dividend yield", numeric: true },
  { value: "rsi", label: "RSI", numeric: true },
  { value: "movingAverage", label: "Moving average", numeric: true },
];

const operators: Array<{ value: FilterOperator; label: string }> = [
  { value: "contains", label: "Contains" },
  { value: "equals", label: "Equals" },
  { value: "gt", label: "Greater than" },
  { value: "lt", label: "Less than" },
  { value: "between", label: "Between" },
];

function updateCondition(list: FilterCondition[], id: string, patch: Partial<FilterCondition>) {
  return list.map((condition) => condition.id === id ? { ...condition, ...patch } : condition);
}

export function ScreenerFilters() {
  const filters = useMarketStore((state) => state.filters);
  const setFilters = useMarketStore((state) => state.setFilters);
  const presets = useUserDataStore((state) => state.presets);
  const savePreset = useUserDataStore((state) => state.savePreset);
  const deletePreset = useUserDataStore((state) => state.deletePreset);
  const [presetId, setPresetId] = useState("");

  const addCondition = () => setFilters({ ...filters, conditions: [...filters.conditions, newCondition()] });
  const clearAll = () => setFilters({ conjunction: "AND", conditions: [] });
  const onSave = () => {
    const name = window.prompt("Name this screener preset");
    if (name?.trim()) savePreset(name, filters);
  };
  const applyPreset = (id: string) => {
    setPresetId(id);
    const preset = presets.find((item) => item.id === id);
    if (preset) setFilters(preset.filters);
  };

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Advanced filters</h2>
          <p className="mt-1 text-[11px] text-muted">Build a multi-condition screen across the selected market universe.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={presetId} onChange={(event) => applyPreset(event.target.value)} className="h-8 rounded border border-border bg-surface px-2 text-xs text-slate-300">
            <option value="">Load preset…</option>
            {presets.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
          </select>
          {presetId && <button title="Delete selected preset" onClick={() => { deletePreset(presetId); setPresetId(""); }} className="rounded border border-border p-2 text-muted hover:text-negative"><Trash2 size={13} /></button>}
          <button onClick={onSave} className="inline-flex h-8 items-center gap-1.5 rounded border border-border px-2.5 text-xs text-slate-300 hover:bg-surface"><BookmarkPlus size={14} /> Save</button>
          <button onClick={clearAll} className="inline-flex h-8 items-center gap-1.5 rounded border border-border px-2.5 text-xs text-muted hover:text-slate-200"><RotateCcw size={13} /> Clear</button>
        </div>
      </div>
      {filters.conditions.length > 1 && (
        <div className="mt-4 flex items-center gap-2 text-[11px] text-muted">
          <span>Match</span>
          <div className="flex rounded border border-border p-0.5">
            {(["AND", "OR"] as const).map((join) => (
              <button key={join} onClick={() => setFilters({ ...filters, conjunction: join })} className={`rounded px-2 py-1 ${filters.conjunction === join ? "bg-[#1c2a39] text-accent" : "text-muted"}`}>{join}</button>
            ))}
          </div>
          <span>conditions</span>
        </div>
      )}
      <div className="mt-3 space-y-2">
        {filters.conditions.map((condition) => {
          const definition = fields.find((field) => field.value === condition.field) ?? fields[0];
          return (
            <div key={condition.id} className="grid grid-cols-[auto_minmax(110px,1fr)_minmax(120px,1fr)_minmax(120px,1fr)_minmax(100px,1fr)_auto] items-center gap-2">
              <input type="checkbox" aria-label="Enable condition" checked={condition.enabled} onChange={(event) => setFilters({ ...filters, conditions: updateCondition(filters.conditions, condition.id, { enabled: event.target.checked }) })} className="accent-accent" />
              <select value={condition.field} onChange={(event) => {
                const field = event.target.value as StockField;
                setFilters({ ...filters, conditions: updateCondition(filters.conditions, condition.id, {
                  field,
                  operator: fields.find((item) => item.value === field)?.numeric ? "gt" : "contains",
                  value: fields.find((item) => item.value === field)?.numeric ? 0 : "",
                  secondValue: undefined,
                }) });
              }} className="h-9 min-w-0 rounded border border-border bg-surface px-2 text-xs text-slate-200">
                {fields.map((field) => <option key={field.value} value={field.value}>{field.label}</option>)}
              </select>
              <select value={condition.operator} onChange={(event) => setFilters({ ...filters, conditions: updateCondition(filters.conditions, condition.id, { operator: event.target.value as FilterOperator }) })} className="h-9 min-w-0 rounded border border-border bg-surface px-2 text-xs text-slate-200">
                {operators.filter((operator) => definition.numeric || ["contains", "equals"].includes(operator.value)).map((operator) => <option key={operator.value} value={operator.value}>{operator.label}</option>)}
              </select>
              <input
                type={definition.numeric ? "number" : "search"}
                value={condition.value}
                placeholder={definition.numeric ? "Value" : "Search value"}
                onChange={(event) => setFilters({ ...filters, conditions: updateCondition(filters.conditions, condition.id, { value: definition.numeric ? Number(event.target.value) : event.target.value }) })}
                className="h-9 min-w-0 rounded border border-border bg-surface px-2 text-xs text-slate-200 placeholder:text-slate-600"
              />
              {condition.operator === "between" ? (
                <input type="number" value={condition.secondValue ?? ""} placeholder="To" onChange={(event) => setFilters({ ...filters, conditions: updateCondition(filters.conditions, condition.id, { secondValue: Number(event.target.value) }) })} className="h-9 min-w-0 rounded border border-border bg-surface px-2 text-xs text-slate-200 placeholder:text-slate-600" />
              ) : <span className="text-[10px] text-slate-600">{definition.numeric ? "numeric" : "text match"}</span>}
              <button aria-label="Remove condition" onClick={() => setFilters({ ...filters, conditions: filters.conditions.filter((item) => item.id !== condition.id) })} className="rounded p-2 text-slate-600 hover:text-negative"><Trash2 size={14} /></button>
            </div>
          );
        })}
      </div>
      <button onClick={addCondition} className="mt-3 inline-flex items-center gap-1.5 rounded px-2 py-1.5 text-xs font-medium text-accent hover:bg-accent/10"><Plus size={14} /> Add condition</button>
    </section>
  );
}
