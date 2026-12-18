"use client";

import type { ReactNode } from "react";
import {
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "./empty-state";
import { ErrorState } from "./error-state";
import { cn } from "@/lib/utils";

export const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns,
});

export type DataTableFeatures = typeof dataTableFeatures;
export type DataTableAlign = "left" | "center" | "right";
export interface DataTableColumnMeta {
  align?: DataTableAlign;
}
export type DataTableColumnDef<TData extends RowData> = ColumnDef<
  DataTableFeatures,
  TData
> & {
  meta?: DataTableColumnMeta;
};

function getAlignClass(meta: unknown): string {
  if (
    meta &&
    typeof meta === "object" &&
    "align" in meta &&
    meta.align === "center"
  ) {
    return "text-center";
  }
  if (
    meta &&
    typeof meta === "object" &&
    "align" in meta &&
    meta.align === "right"
  ) {
    return "text-right";
  }
  return "text-left";
}

interface DataTableProps<TData extends RowData> {
  columns: DataTableColumnDef<TData>[];
  data: TData[];
  isLoading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  pageSize?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyIcon?: ReactNode;
  emptyAction?: ReactNode;
  skeletonRows?: number;
}

const SKELETON_COL_WIDTHS = [
  "max-w-44",
  "max-w-28",
  "max-w-24",
  "max-w-20",
  "max-w-32",
  "max-w-16",
] as const;

export function DataTable<TData extends RowData>({
  columns,
  data,
  isLoading = false,
  errorMessage = null,
  onRetry,
  pageSize = 10,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your filters or create a new record.",
  emptyIcon,
  emptyAction,
  skeletonRows = 6,
}: DataTableProps<TData>) {
  const table = useTable(
    {
      features: dataTableFeatures,
      columns,
      data,
      initialState: {
        pagination: {
          pageIndex: 0,
          pageSize,
        },
      },
    },
    (state) => ({
      sorting: state.sorting,
      pagination: state.pagination,
    }),
  );

  if (errorMessage) {
    return <ErrorState message={errorMessage} onRetry={onRetry} />;
  }

  const rows = table.getRowModel().rows;
  const pageCount = table.getPageCount();
  const pageIndex = table.state.pagination.pageIndex;

  return (
    <div
      aria-busy={isLoading || undefined}
      className="overflow-hidden rounded-xl border border-border bg-card"
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow
                key={headerGroup.id}
                className="border-b border-border bg-secondary/50 hover:bg-secondary/50"
              >
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();

                  return (
                    <TableHead
                      key={header.id}
                      className={cn(
                        "h-11 px-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase",
                        getAlignClass(header.column.columnDef.meta),
                      )}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex items-center gap-1.5 text-left transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <table.FlexRender header={header} />
                          {sorted === "asc" ? (
                            <ArrowUp className="size-3.5 text-primary" />
                          ) : sorted === "desc" ? (
                            <ArrowDown className="size-3.5 text-primary" />
                          ) : (
                            <ArrowUpDown className="size-3.5 opacity-50" />
                          )}
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>

          <TableBody>
            {isLoading ? (
              Array.from({ length: skeletonRows }).map((_, rowIdx) => (
                <TableRow key={`skeleton-${rowIdx}`}>
                  {columns.map((col, colIdx) => {
                    const alignClass = getAlignClass(col.meta);
                    return (
                      <TableCell
                        key={`skeleton-${rowIdx}-${colIdx}`}
                        className={cn("px-4 py-3.5", alignClass)}
                      >
                        <Skeleton
                          className={cn(
                            "h-4 w-full",
                            SKELETON_COL_WIDTHS[
                              colIdx % SKELETON_COL_WIDTHS.length
                            ],
                            alignClass === "text-center" && "mx-auto",
                            alignClass === "text-right" && "ml-auto",
                          )}
                        />
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))
            ) : rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length} className="p-0">
                  <EmptyState
                    title={emptyTitle}
                    description={emptyDescription}
                    icon={emptyIcon}
                    action={emptyAction}
                  />
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow
                  key={row.id}
                  className="border-b border-border/70 transition-colors hover:bg-secondary/35"
                >
                  {row.getAllCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        "px-4 py-3 text-sm",
                        getAlignClass(cell.column.columnDef.meta),
                      )}
                    >
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {!isLoading && data.length > pageSize ? (
        <div className="flex items-center justify-between gap-4 border-t border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground tabular-nums">
            Page {pageIndex + 1} of {Math.max(1, pageCount)} · {data.length}{" "}
            {data.length === 1 ? "item" : "items"}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-1 px-3"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-1 px-3"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              Next
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
