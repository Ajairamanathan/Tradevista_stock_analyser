"use client";

import { useRef, useState } from "react";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowDown, ArrowUp, ArrowUpDown, Star } from "lucide-react";
import { formatMarketCap } from "@/lib/format";
import { formatStockPrice } from "@/lib/markets";
import { useMarketStore, useUserDataStore } from "@/store/market-store";
import type { Stock } from "@/types/stock";

const number = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

const column = createColumnHelper<Stock>();

const columns = [
  column.display({
    id: "watch",
    header: "",
    size: 38,
    cell: ({ row }) => <WatchButton stock={row.original} />,
  }),
  column.accessor("symbol", {
    header: "SYMBOL",
    size: 105,
    cell: ({ row }) => (
      <button
        onClick={(event) => {
          event.stopPropagation();
          useMarketStore.getState().setSelectedStock(row.original.id);
        }}
        className="text-left font-semibold tracking-wide text-slate-100 hover:text-accent"
      >
        {row.original.symbol}
      </button>
    ),
  }),
  column.accessor("name", { header: "COMPANY", size: 190, cell: ({ getValue }) => <span className="text-slate-400">{getValue<string>()}</span> }),
  column.accessor("sector", { header: "SECTOR", size: 125, cell: ({ getValue }) => <span className="text-slate-400">{getValue<string>()}</span> }),
  column.accessor("price", { header: "PRICE", size: 100, cell: ({ row }) => <span className="font-mono text-slate-100">{formatStockPrice(row.original.price, row.original.currency)}</span> }),
  column.accessor("changePercent", {
    header: "CHANGE",
    size: 100,
    cell: ({ row }) => (
      <span className={`font-mono ${row.original.changePercent >= 0 ? "text-positive" : "text-negative"}`}>
        {row.original.changePercent >= 0 ? "+" : ""}{row.original.changePercent.toFixed(2)}%
      </span>
    ),
  }),
  column.accessor("volume", { header: "VOLUME", size: 100, cell: ({ getValue }) => <span className="font-mono text-slate-300">{number.format(getValue<number>())}</span> }),
  column.accessor("marketCap", { header: "MARKET CAP", size: 112, cell: ({ row }) => <span className="font-mono text-slate-300">{formatMarketCap(row.original.marketCap, row.original.currency)}</span> }),
  column.accessor("peRatio", { header: "P/E", size: 74, cell: ({ getValue }) => <span className="font-mono text-slate-300">{getValue<number>().toFixed(1)}</span> }),
  column.accessor("eps", { header: "EPS", size: 74, cell: ({ row }) => <span className="font-mono text-slate-300">{formatStockPrice(row.original.eps, row.original.currency)}</span> }),
  column.accessor("rsi", { header: "RSI", size: 70, cell: ({ getValue }) => <span className={`font-mono ${getValue<number>() > 70 ? "text-negative" : getValue<number>() < 30 ? "text-accent" : "text-slate-300"}`}>{getValue<number>().toFixed(1)}</span> }),
];

function WatchButton({ stock }: { stock: Stock }) {
  const isWatched = useUserDataStore((state) =>
    state.watchlists.find((list) => list.id === state.activeWatchlistId)?.symbols.includes(stock.symbol) ?? false,
  );
  const toggle = useUserDataStore((state) => state.addToWatchlist);
  const remove = useUserDataStore((state) => state.removeFromWatchlist);
  const toggleFavorite = useUserDataStore((state) => state.toggleFavorite);
  const market = useMarketStore((state) => state.marketSelection.category);
  return (
    <button
      title={isWatched ? "Remove from active watchlist" : "Add to active watchlist"}
      aria-label={`${isWatched ? "Remove" : "Add"} ${stock.symbol} ${isWatched ? "from" : "to"} watchlist`}
      onClick={(event) => {
        event.stopPropagation();
        if (isWatched) remove(stock.symbol);
        else {
          toggle(stock.symbol, undefined, market);
          toggleFavorite(stock.symbol);
        }
      }}
      className={`rounded p-1 transition-colors ${isWatched ? "text-accent" : "text-slate-600 hover:text-accent"}`}
    >
      <Star size={14} fill={isWatched ? "currentColor" : "none"} />
    </button>
  );
}

export function StockTable({ data }: { data: Stock[] }) {
  const [sorting, setSorting] = useState<SortingState>([{ id: "marketCap", desc: true }]);
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  const [showColumns, setShowColumns] = useState(false);
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>({});
  const table = useReactTable({
    data,
    columns,
    state: { sorting, rowSelection, columnVisibility },
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    enableRowSelection: true,
  });
  const parentRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: table.getRowModel().rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 39,
    overscan: 10,
  });
  const visibleRows = virtualizer.getVirtualItems();

  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-100">Results</span>
          <span className="rounded bg-surface px-2 py-0.5 text-[11px] text-muted">{data.length.toLocaleString()} stocks</span>
          {Object.values(rowSelection).some(Boolean) && (
            <span className="text-[11px] text-accent">{Object.values(rowSelection).filter(Boolean).length} selected</span>
          )}
        </div>
        <div className="relative">
          <button
            className="rounded border border-border px-2.5 py-1.5 text-xs text-slate-300 hover:bg-surface"
            onClick={() => setShowColumns(!showColumns)}
          >
            Columns
          </button>
          {showColumns && (
            <div className="absolute right-0 top-9 z-20 min-w-40 rounded-md border border-border bg-surface p-2 shadow-xl">
              {table.getAllLeafColumns().filter((item) => item.id !== "watch").map((item) => (
                <label key={item.id} className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-xs text-slate-300">
                  <input type="checkbox" checked={item.getIsVisible()} onChange={item.getToggleVisibilityHandler()} className="accent-accent" />
                  {String(item.columnDef.header)}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
      <div ref={parentRef} className="max-h-[560px] overflow-auto">
        <table className="w-full min-w-[980px] border-collapse text-left">
          <thead className="sticky top-0 z-10 bg-surface">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id} className="border-b border-border">
                <th className="w-8 px-3 py-2">
                  <input
                    type="checkbox"
                    aria-label="Select all rows"
                    checked={table.getIsAllRowsSelected()}
                    onChange={table.getToggleAllRowsSelectedHandler()}
                    className="accent-accent"
                  />
                </th>
                {group.headers.map((header) => (
                  <th key={header.id} style={{ width: header.getSize() }} className="whitespace-nowrap px-2 py-2 text-[10px] font-semibold tracking-wider text-muted">
                    {header.isPlaceholder ? null : (
                      <button
                        disabled={!header.column.getCanSort()}
                        className={`inline-flex items-center gap-1 ${header.column.getCanSort() ? "hover:text-slate-100" : ""}`}
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {header.column.getIsSorted() === "asc" ? <ArrowUp size={11} /> : header.column.getIsSorted() === "desc" ? <ArrowDown size={11} /> : header.column.getCanSort() ? <ArrowUpDown size={11} className="opacity-40" /> : null}
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody style={{ height: `${virtualizer.getTotalSize()}px`, position: "relative" }}>
            {visibleRows.map((virtualRow) => {
              const row = table.getRowModel().rows[virtualRow.index];
              return (
                <tr
                  key={row.id}
                  data-index={virtualRow.index}
                  ref={virtualizer.measureElement}
                  onClick={() => useMarketStore.getState().setSelectedStock(row.original.id)}
                  className="absolute flex w-full cursor-pointer items-center border-b border-border/60 hover:bg-[#172233]"
                  style={{ height: `${virtualRow.size}px`, transform: `translateY(${virtualRow.start}px)` }}
                >
                  <td className="w-8 shrink-0 px-3" onClick={(event) => event.stopPropagation()}>
                    <input type="checkbox" checked={row.getIsSelected()} onChange={row.getToggleSelectedHandler()} aria-label={`Select ${row.original.symbol}`} className="accent-accent" />
                  </td>
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} style={{ width: cell.column.getSize() }} className="shrink-0 truncate px-2 py-2 text-xs">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        {data.length === 0 && <div className="p-12 text-center text-sm text-muted">No stocks match these filters.</div>}
      </div>
      <div className="flex items-center justify-between border-t border-border px-4 py-2 text-[11px] text-muted">
        <span>Virtualized view · {visibleRows.length} rows rendered</span>
        <span>Scroll to explore all matches</span>
      </div>
    </section>
  );
}
