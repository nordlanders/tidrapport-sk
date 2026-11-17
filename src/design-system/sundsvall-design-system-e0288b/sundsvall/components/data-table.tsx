import { AutoTable, type AutoTableHeader } from "@sk-web-gui/react";
import React from "react";
import { EmptyState } from "./empty-state";
import { LoadingState } from "./loading-state";

/** Column definition for DataTable. */
export interface DataTableColumn<T> {
  /** Property on the row to display and sort by. */
  key: keyof T & string;
  /** Column header text. */
  label: string;
  /** Allow sorting on this column. @default true */
  sortable?: boolean;
  /** Text alignment; use "right" for numbers. @default "left" */
  align?: "left" | "center" | "right";
  /** Custom cell renderer. */
  render?: (row: T) => React.JSX.Element;
}

export interface DataTableProps<T extends Record<string, unknown>> {
  /** Column definitions. */
  columns: Array<DataTableColumn<T>>;
  /** Rows to show. */
  rows: T[];
  /** Table caption (required for accessibility). */
  caption: string;
  /** Rows per page. @default 10 */
  pageSize?: number;
  /** Shows the loading state instead of rows. @default false */
  loading?: boolean;
  /** Title of the empty state. @default "Inga resultat" */
  emptyTitle?: string;
  /** Description of the empty state. */
  emptyDescription?: string;
  /** Compact rows. @default false */
  dense?: boolean;
}

/** Egen komponent: typad administrativ tabell byggd på officiella `AutoTable` (sortering och paginering), med tomt läge och laddningsläge. */
export function DataTable<T extends Record<string, unknown>>({
  columns,
  rows,
  caption,
  pageSize = 10,
  loading = false,
  emptyTitle = "Inga resultat",
  emptyDescription = "Prova att ändra eller rensa dina filter.",
  dense = false,
}: DataTableProps<T>) {
  if (loading) return <LoadingState label={`Laddar ${caption.toLowerCase()}`} />;
  if (rows.length === 0) return <EmptyState title={emptyTitle} description={emptyDescription} />;
  const headers: AutoTableHeader[] = columns.map((c) => ({
    property: c.key,
    label: c.label,
    isColumnSortable: c.sortable ?? true,
    columnPosition: c.align ?? "left",
    renderColumn: c.render ? (_value: unknown, item: Record<string | number, unknown>) => c.render!(item as T) : undefined,
  }));
  return (
    <AutoTable
      autoheaders={headers}
      autodata={rows}
      pageSize={pageSize}
      // captionTitle is not used: the official AutoTable renders <caption> inside a <div>,
      // which is invalid HTML and breaks hydration. aria-label gives the table its name instead.
      aria-label={caption}
      dense={dense}
      background
      scrollable="x"
      wrappingBorder
      footer={rows.length > pageSize}
    />
  );
}
