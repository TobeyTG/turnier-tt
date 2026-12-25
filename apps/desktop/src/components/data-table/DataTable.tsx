import { type ReactNode, useMemo } from "react";
import { flexRender, type RowData, useTable } from "@tanstack/react-table";
import { matchesSearch } from "@/utils/search";
import { type DataColumn, type Features, features } from "./columns";
import { ArrowDown, ArrowUp, ArrowUpDown, Columns3, Search } from "lucide-react";
import { type Actions, ContextActions } from "@/components/ActionMenu";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useStored } from "@/hooks/useStored";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/utils/cn";

interface DataTableProps<T extends RowData> {
  /** Names the table for the columns this computer shows. */
  id: string;
  columns: DataColumn<T>[];
  data: T[];
  /** Search text; pass it from a search param so it survives navigation. */
  search?: string;
  /** What a row is found by: every word of the search must appear in it. */
  searchText?: (row: T) => string;
  searchPlaceholder?: string;
  onSearchChange?: (search: string) => void;
  toolbar?: ReactNode;
  emptyText?: string;
  onRowClick?: (row: T) => void;
  rowActions?: (row: T) => Actions;
  isRowSelected?: (row: T) => boolean;
  getRowId?: (row: T) => string;
}

export function DataTable<T extends RowData>({
  id,
  columns,
  data,
  search,
  searchText,
  searchPlaceholder = "Suchen…",
  onSearchChange,
  toolbar,
  emptyText = "Keine Einträge",
  onRowClick,
  rowActions,
  isRowSelected,
  getRowId,
}: DataTableProps<T>) {
  const query = search?.trim();
  const [stored, setStored] = useStored(`columns-${id}`);
  const columnVisibility = useMemo(() => (stored ? (JSON.parse(stored) as Record<string, boolean>) : {}), [stored]);
  const table = useTable<Features, T>({
    features,
    state: { columnVisibility },
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === "function" ? updater(columnVisibility) : updater;
      setStored(Object.values(next).some((visible) => !visible) ? JSON.stringify(next) : null);
    },
    data: query && searchText ? data.filter((row) => matchesSearch(searchText(row), query)) : data,
    columns,
    getRowId: getRowId && ((row) => getRowId(row)),
  });
  const rows = table.getRowModel().rows;
  const hideable = table
    .getAllLeafColumns()
    .filter((column) => column.getCanHide() && typeof column.columnDef.header === "string" && column.columnDef.header);

  return (
    <div className="flex min-h-0 flex-col gap-3">
      {(onSearchChange || toolbar || hideable.length > 1) && (
        <div className="flex flex-wrap items-center gap-2">
          {onSearchChange && (
            <InputGroup className="w-64">
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
              <InputGroupInput
                placeholder={searchPlaceholder}
                value={search ?? ""}
                onChange={(event) => onSearchChange(event.target.value)}
              />
            </InputGroup>
          )}
          {toolbar}
          {hideable.length > 1 && (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" className={cn(!toolbar && "ml-auto")} />}>
                <Columns3 />
                Spalten
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {hideable.map((column) => (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    checked={column.getIsVisible()}
                    onCheckedChange={(checked) => column.toggleVisibility(!!checked)}
                  >
                    {column.columnDef.header as string}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}
      <div className="min-h-0 overflow-auto rounded-xl border">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-background">
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const SortIcon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown;
                  return (
                    <TableHead key={header.id} className={header.column.columnDef.meta?.className}>
                      {header.isPlaceholder ? null : header.column.getCanSort() ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 hover:text-foreground"
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <SortIcon className={cn("size-3.5", !sorted && "opacity-40")} />
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const props = {
                "data-state": isRowSelected?.(row.original) ? "selected" : undefined,
                className: cn(onRowClick && "cursor-pointer"),
                onClick: onRowClick && (() => onRowClick(row.original)),
              };
              const cells = row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id} className={cell.column.columnDef.meta?.className}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              ));
              return rowActions ? (
                <ContextActions key={row.id} actions={rowActions(row.original)} render={<TableRow {...props} />}>
                  {cells}
                </ContextActions>
              ) : (
                <TableRow key={row.id} {...props}>
                  {cells}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {rows.length === 0 && (
          <Empty className="py-10">
            <EmptyHeader>
              <EmptyTitle>{emptyText}</EmptyTitle>
              {search && <EmptyDescription>Kein Treffer für „{search}“.</EmptyDescription>}
            </EmptyHeader>
          </Empty>
        )}
      </div>
    </div>
  );
}
