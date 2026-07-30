"use client";

import { useMemo, useState } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import {
  Plus,
  Search,
  Download,
  Pencil,
  Trash2,
  Copy,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Trophy,
  Target,
  BarChart3,
} from "lucide-react";
import { PageHeader, KpiCard, Modal, StatusBadge, Spinner } from "@/components/ui";
import { useTable, useSettings, useRefresh } from "@/lib/useData";
import { createClient } from "@/lib/supabase/client";
import { salesTotals } from "@/lib/calc";
import { fmtCurrency, fmtDate } from "@/lib/format";
import { exportCsv } from "@/lib/csv";
import SaleForm from "@/components/SaleForm";
import type { Sale } from "@/lib/types";

export default function SalesPage() {
  const [refreshKey, refresh] = useRefresh();
  const { data: sales, loading } = useTable<Sale>("sales", "date", refreshKey);
  const settings = useSettings();
  const currency = settings?.currency ?? "AUD";
  const dateFormat = settings?.date_format ?? "DD/MM/YYYY";

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Sale | null>(null);
  const [duplicating, setDuplicating] = useState<Sale | null>(null);
  const [globalFilter, setGlobalFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sorting, setSorting] = useState<SortingState>([{ id: "date", desc: true }]);

  const stats = useMemo(() => salesTotals(sales), [sales]);

  const filtered = useMemo(
    () => (statusFilter === "all" ? sales : sales.filter((s) => s.status === statusFilter)),
    [sales, statusFilter]
  );

  const remove = async (id: string) => {
    if (!confirm("Delete this sale?")) return;
    await createClient().from("sales").delete().eq("id", id);
    refresh();
  };

  const columns = useMemo<ColumnDef<Sale>[]>(
    () => [
      {
        accessorKey: "date",
        header: "Date",
        cell: (c) => <span className="whitespace-nowrap">{fmtDate(c.getValue<string>(), dateFormat)}</span>,
      },
      { accessorKey: "client_name", header: "Client" },
      { accessorKey: "company", header: "Company", cell: (c) => c.getValue() ?? "—" },
      {
        accessorKey: "amount",
        header: "Amount",
        cell: (c) => <span className="font-medium tabular-nums">{fmtCurrency(c.getValue<number>(), currency)}</span>,
      },
      {
        accessorKey: "commission_earned",
        header: "Commission",
        cell: (c) => (
          <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
            {fmtCurrency(c.getValue<number>(), currency)}
          </span>
        ),
      },
      { accessorKey: "product", header: "Product", cell: (c) => c.getValue() ?? "—" },
      { accessorKey: "lead_source", header: "Source", cell: (c) => c.getValue() ?? "—" },
      { accessorKey: "status", header: "Status", cell: (c) => <StatusBadge status={c.getValue<string>()} /> },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <div className="flex justify-end gap-1">
            <IconBtn title="Edit" onClick={() => { setEditing(row.original); setDuplicating(null); setModalOpen(true); }}>
              <Pencil size={14} />
            </IconBtn>
            <IconBtn title="Duplicate" onClick={() => { setDuplicating(row.original); setEditing(null); setModalOpen(true); }}>
              <Copy size={14} />
            </IconBtn>
            <IconBtn title="Delete" danger onClick={() => remove(row.original.id)}>
              <Trash2 size={14} />
            </IconBtn>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currency, dateFormat]
  );

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  });

  const doExport = () =>
    exportCsv(
      "sales.csv",
      sales.map((s) => ({
        Date: s.date,
        Client: s.client_name,
        Company: s.company ?? "",
        Amount: s.amount,
        "Commission %": s.commission_pct,
        "Commission Earned": s.commission_earned,
        Product: s.product ?? "",
        "Lead Source": s.lead_source ?? "",
        Status: s.status,
        Notes: s.notes ?? "",
      }))
    );

  if (loading) return <Spinner />;

  return (
    <div>
      <PageHeader
        title="Sales"
        subtitle={`${sales.length} sales recorded`}
        action={
          <div className="flex gap-2">
            <button onClick={doExport} className="btn-ghost">
              <Download size={16} /> CSV
            </button>
            <button onClick={() => { setEditing(null); setDuplicating(null); setModalOpen(true); }} className="btn-primary">
              <Plus size={16} /> New sale
            </button>
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        <KpiCard label="Revenue (won)" value={fmtCurrency(stats.totalRevenue, currency)} icon={DollarSign} tone="blue" />
        <KpiCard label="Commission" value={fmtCurrency(stats.totalCommission, currency)} icon={Target} tone="emerald" />
        <KpiCard label="Average Sale" value={fmtCurrency(stats.averageSale, currency)} icon={BarChart3} tone="violet" />
        <KpiCard label="Win Rate" value={`${stats.winRate.toFixed(0)}%`} icon={Trophy} tone="orange" />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="input !pl-9"
              placeholder="Search client, company, product…"
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
            />
          </div>
          <select className="input !w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="won">Won</option>
            <option value="pending">Pending</option>
            <option value="lost">Lost</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id} className="border-b border-slate-200 text-left dark:border-slate-800">
                  {hg.headers.map((h) => (
                    <th key={h.id} className="whitespace-nowrap px-4 py-3 font-medium text-slate-500 dark:text-slate-400">
                      {h.isPlaceholder ? null : h.column.getCanSort() ? (
                        <button
                          className="flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                          onClick={h.column.getToggleSortingHandler()}
                        >
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          <ArrowUpDown size={12} className="opacity-50" />
                        </button>
                      ) : (
                        flexRender(h.column.columnDef.header, h.getContext())
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="border-b border-slate-100 transition hover:bg-slate-50 dark:border-slate-800/50 dark:hover:bg-slate-800/40">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
              {!table.getRowModel().rows.length && (
                <tr>
                  <td colSpan={columns.length} className="p-8 text-center text-slate-500">
                    No sales match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 p-4 text-sm dark:border-slate-800">
          <span className="text-slate-500">
            Page {table.getState().pagination.pageIndex + 1} of {Math.max(table.getPageCount(), 1)}
          </span>
          <div className="flex gap-2">
            <button className="btn-ghost !px-2 !py-1.5" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
              <ChevronLeft size={16} />
            </button>
            <button className="btn-ghost !px-2 !py-1.5" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit sale" : duplicating ? "Duplicate sale" : "New sale"}
        wide
      >
        <SaleForm
          key={`${editing?.id ?? "new"}-${duplicating?.id ?? ""}-${modalOpen}`}
          editing={editing}
          template={duplicating}
          defaultCommission={settings?.default_commission_pct ?? 10}
          onSaved={() => {
            setModalOpen(false);
            refresh();
          }}
        />
      </Modal>
    </div>
  );
}

function IconBtn({
  children,
  onClick,
  title,
  danger,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  danger?: boolean;
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`rounded-lg p-1.5 transition ${
        danger
          ? "text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/50"
          : "text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
      }`}
    >
      {children}
    </button>
  );
}
