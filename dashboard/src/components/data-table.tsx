"use client";

import * as React from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  FlexRender,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type Row,
  type SortingState,
} from "@tanstack/react-table";
import { toast } from "sonner";

import { EducationalContent, ContentStatus } from "@/types";
import { useContentStore } from "@/features/content/store";
import { useAuthStore } from "@/features/authentication/store";
import { ContentDetailDrawer } from "@/features/content/content-detail-drawer";
import {
  requestUnpublishLessonAction,
  resolveUnpublishLessonAction,
  setLessonHiddenAction,
} from "@/actions/content";
import {
  deleteQuizAction,
  requestUnpublishQuizAction,
  resolveUnpublishQuizAction,
  setQuizHiddenAction,
} from "@/actions/quizzes";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  GripVerticalIcon,
  CheckCircle2Icon,
  ClockIcon,
  AlertCircleIcon,
  EllipsisVerticalIcon,
  Columns3Icon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  SearchIcon,
  GlobeIcon,
  SendIcon,
  Trash2Icon,
  BookOpenIcon,
} from "lucide-react";

const features = tableFeatures({
  columnFilteringFeature,
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
});

const columnHelper = createColumnHelper<
  typeof features,
  EducationalContent
>();

function DragHandle({ id }: { id: number }) {
  const { attributes, listeners } = useSortable({ id });
  return (
    <Button
      {...attributes}
      {...listeners}
      variant="ghost"
      size="icon"
      className="size-7 text-muted-foreground hover:bg-transparent cursor-grab active:cursor-grabbing"
    >
      <GripVerticalIcon className="size-3.5 text-muted-foreground" />
      <span className="sr-only">Drag to reorder</span>
    </Button>
  );
}

function StatusBadge({ status }: { status: ContentStatus }) {
  switch (status) {
    case "Published":
      return (
        <Badge className="bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-xs font-medium">
          <CheckCircle2Icon className="size-3 mr-1 text-emerald-600" />
          Published
        </Badge>
      );
    case "Approved":
      return (
        <Badge className="bg-blue-600/15 text-blue-700 dark:text-blue-400 border-blue-500/30 text-xs font-medium">
          <CheckCircle2Icon className="size-3 mr-1 text-blue-600" />
          Approved
        </Badge>
      );
    case "Pending Review":
      return (
        <Badge className="bg-amber-600/15 text-amber-700 dark:text-amber-400 border-amber-500/30 text-xs font-medium">
          <ClockIcon className="size-3 mr-1 text-amber-600" />
          Pending Review
        </Badge>
      );
    case "Needs Revision":
      return (
        <Badge className="bg-rose-600/15 text-rose-700 dark:text-rose-400 border-rose-500/30 text-xs font-medium">
          <AlertCircleIcon className="size-3 mr-1 text-rose-600" />
          Needs Revision
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="text-xs font-medium text-muted-foreground">
          Draft
        </Badge>
      );
  }
}

function ActionsCell({ row }: { row: Row<typeof features, EducationalContent> }) {
  const { deleteContent, submitForReview, approveContent, publishContent, loadContentFromDb } =
    useContentStore();
  const { currentUser } = useAuthStore();
  const item = row.original;
  const isQuiz = item.resourceType === "quiz";
  const isSuperAdmin = currentUser?.role === "Super Administrator";

  const isApprover =
    currentUser?.role === "Content Approver" ||
    currentUser?.role === "Administrator" ||
    currentUser?.role === "Developer" ||
    currentUser?.role === "Super Administrator";

  const canApproveUnpublish =
    currentUser?.role === "Administrator" ||
    currentUser?.role === "Developer" ||
    currentUser?.role === "Super Administrator";

  return (
    <div className="flex items-center justify-end gap-1">
      <ContentDetailDrawer
        item={item}
        trigger={
          <Button variant="ghost" size="sm" className="h-8 text-xs font-medium">
            View
          </Button>
        }
      />

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              className="size-8 p-0 text-muted-foreground"
              size="icon"
            >
              <EllipsisVerticalIcon className="size-4" />
              <span className="sr-only">Open menu</span>
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuLabel className="text-xs">
            Resource #{item.id} Actions
          </DropdownMenuLabel>
          <DropdownMenuSeparator />

          {item.status === "Draft" || item.status === "Needs Revision" ? (
            <DropdownMenuItem
              onClick={() => {
                submitForReview(item.id);
                toast.success(`"${item.title}" submitted for review!`);
              }}
            >
              <SendIcon className="size-3.5 mr-2 text-primary" />
              Submit for Review
            </DropdownMenuItem>
          ) : null}

          {isApprover && item.status === "Pending Review" && (
            <DropdownMenuItem
              onClick={() => {
                approveContent(item.id, currentUser?.name || "Approver");
                toast.success(`"${item.title}" approved and published live!`);
              }}
            >
              <CheckCircle2Icon className="size-3.5 mr-2 text-emerald-600" />
              Approve & Publish Live
            </DropdownMenuItem>
          )}

          {isApprover && item.status === "Approved" && (
            <DropdownMenuItem
              onClick={() => {
                publishContent(item.id);
                toast.success(`"${item.title}" published to LearnSteer 2.0!`);
              }}
            >
              <GlobeIcon className="size-3.5 mr-2 text-blue-600" />
              Publish Live
            </DropdownMenuItem>
          )}

          {item.status === "Published" && (
            <>
              <DropdownMenuSeparator />
              {canApproveUnpublish ? (
                item.unpublishRequested ? (
                  <>
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={async () => {
                        const r = isQuiz
                          ? await resolveUnpublishQuizAction(item.quizId ?? item.id, true)
                          : await resolveUnpublishLessonAction(item.id, true);
                        if (r.success) {
                          toast.success(`Unpublished "${item.title}"`);
                          loadContentFromDb(true);
                        } else {
                          toast.error(r.error || "Failed to unpublish");
                        }
                      }}
                    >
                      Approve Unpublish
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={async () => {
                        const r = isQuiz
                          ? await resolveUnpublishQuizAction(item.quizId ?? item.id, false)
                          : await resolveUnpublishLessonAction(item.id, false);
                        if (r.success) {
                          toast.info(`Kept "${item.title}" live`);
                          loadContentFromDb(true);
                        } else {
                          toast.error(r.error || "Failed to dismiss request");
                        }
                      }}
                    >
                      Dismiss Unpublish Request
                    </DropdownMenuItem>
                  </>
                ) : (
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={async () => {
                      const r = isQuiz
                        ? await resolveUnpublishQuizAction(item.quizId ?? item.id, true)
                        : await resolveUnpublishLessonAction(item.id, true);
                      if (r.success) {
                        toast.success(`Unpublished "${item.title}"`);
                        loadContentFromDb(true);
                      } else {
                        toast.error(r.error || "Failed to unpublish");
                      }
                    }}
                  >
                    Unpublish Resource
                  </DropdownMenuItem>
                )
              ) : item.unpublishRequested ? (
                <DropdownMenuItem disabled>
                  Unpublish Pending Approval
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  onClick={async () => {
                    const r = isQuiz
                      ? await requestUnpublishQuizAction(item.quizId ?? item.id)
                      : await requestUnpublishLessonAction(item.id);
                    if (r.success) {
                      toast.success("Unpublish request sent for Admin / Developer / Super Admin approval.");
                      loadContentFromDb(true);
                    } else {
                      toast.error(r.error || "Failed to request unpublish");
                    }
                  }}
                >
                  Request Unpublish
                </DropdownMenuItem>
              )}
            </>
          )}
          {canApproveUnpublish && item.status !== "Published" && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={async () => {
                  const nextHidden = !item.isHidden;
                  const r = isQuiz
                    ? await setQuizHiddenAction(item.quizId ?? item.id, nextHidden)
                    : await setLessonHiddenAction(item.id, nextHidden);
                  if (r.success) {
                    toast.success(
                      nextHidden ? `Hidden "${item.title}"` : `Unhidden "${item.title}"`
                    );
                    loadContentFromDb(true);
                  } else {
                    toast.error(r.error || "Failed to update hidden status");
                  }
                }}
              >
                {item.isHidden ? "Unhide Resource" : "Hide Resource"}
              </DropdownMenuItem>
            </>
          )}

          {(isQuiz
            ? canApproveUnpublish
            : isSuperAdmin ||
              ((currentUser?.role === "Administrator" || currentUser?.role === "Developer") &&
                item.status !== "Published")) && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={async () => {
                  if (!window.confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
                  if (isQuiz) {
                    const r = await deleteQuizAction(item.quizId ?? item.id);
                    if (r.success) {
                      toast.info(`Deleted "${item.title}"`);
                      loadContentFromDb(true);
                    } else {
                      toast.error(r.error || "Failed to delete quiz");
                    }
                  } else {
                    deleteContent(item.id);
                    toast.info(`Deleted "${item.title}"`);
                  }
                }}
              >
                <Trash2Icon className="size-3.5 mr-2" />
                Delete Resource
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

const columns = columnHelper.columns([
  columnHelper.display({
    id: "drag",
    header: () => null,
    cell: ({ row }) => <DragHandle id={row.original.id} />,
  }),
  columnHelper.display({
    id: "select",
    header: ({ table }) => (
      <div className="flex items-center justify-center">
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          indeterminate={
            table.getIsSomePageRowsSelected() &&
            !table.getIsAllPageRowsSelected()
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
        />
      </div>
    ),
    cell: ({ row }) => (
      <div className="flex items-center justify-center">
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
        />
      </div>
    ),
    enableSorting: false,
    enableHiding: false,
  }),
  columnHelper.accessor("title", {
    header: "Educational Resource Title",
    cell: ({ row }) => {
      const item = row.original;
      return (
        <div className="flex flex-col gap-0.5 max-w-[320px] sm:max-w-[420px]">
          <ContentDetailDrawer
            item={item}
            trigger={
              <button className="text-left font-semibold text-sm text-foreground hover:text-primary transition-colors line-clamp-1">
                {item.title}
              </button>
            }
          />
          <span className="text-xs text-muted-foreground line-clamp-1">
            {item.summary}
          </span>
        </div>
      );
    },
    enableHiding: false,
  }),
  columnHelper.accessor("category", {
    header: "Curriculum Category",
    cell: ({ row }) => (
      <Badge variant="outline" className="text-xs font-normal whitespace-nowrap">
        {row.original.category}
      </Badge>
    ),
  }),
  columnHelper.accessor("type", {
    header: "Format",
    cell: ({ row }) => {
      const isQuiz = row.original.resourceType === "quiz";
      const dbId = isQuiz ? (row.original.quizId ?? row.original.id) : row.original.id;
      return (
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <Badge
            variant="outline"
            title={`${isQuiz ? "Quiz" : "Lesson"} DB ID: #${dbId}${row.original.legacyId ? ` • Synced Student DB ID: #${row.original.legacyId}` : ""}`}
            className={
              isQuiz
                ? "text-[10px] font-semibold font-mono border-violet-500/40 text-violet-600 dark:text-violet-400 bg-violet-500/10"
                : "text-[10px] font-semibold font-mono border-sky-500/40 text-sky-600 dark:text-sky-400 bg-sky-500/10"
            }
          >
            {isQuiz ? `Quiz #${dbId}` : `Lesson #${dbId}`}
          </Badge>
          <span className="text-xs text-muted-foreground">
            {row.original.type}
          </span>
        </div>
      );
    },
  }),
  columnHelper.accessor("status", {
    header: "Status",
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  }),
  columnHelper.accessor("targetLevel", {
    header: "Level",
    cell: ({ row }) => (
      <span className="text-xs font-medium text-muted-foreground">
        {row.original.targetLevel}
      </span>
    ),
  }),
  columnHelper.accessor("author", {
    header: "Creator",
    cell: ({ row }) => (
      <span className="text-xs font-medium">{row.original.author}</span>
    ),
  }),
  columnHelper.accessor("reviewer", {
    header: "Reviewer",
    cell: ({ row }) => (
      <span className="text-xs text-muted-foreground">
        {row.original.reviewer}
      </span>
    ),
  }),
  columnHelper.accessor("createdAt", {
    header: "Created",
    cell: ({ row }) => (
      <span className="text-xs text-muted-foreground whitespace-nowrap">
        {row.original.createdAt
          ? new Date(row.original.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })
          : "—"}
      </span>
    ),
  }),
  columnHelper.accessor("updatedAt", {
    header: "Updated",
    cell: ({ row }) => (
      <span className="text-xs text-muted-foreground whitespace-nowrap">
        {row.original.updatedAt
          ? new Date(row.original.updatedAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })
          : "—"}
      </span>
    ),
  }),
  columnHelper.display({
    id: "actions",
    cell: ({ row }) => <ActionsCell row={row} />,
  }),
]);

function DraggableRow({
  row,
}: {
  row: Row<typeof features, EducationalContent>;
}) {
  const { transform, transition, setNodeRef, isDragging } = useSortable({
    id: row.original.id,
  });
  return (
    <TableRow
      data-state={row.getIsSelected() && "selected"}
      data-dragging={isDragging}
      ref={setNodeRef}
      className="relative z-0 data-[dragging=true]:z-10 data-[dragging=true]:opacity-80 transition-colors"
      style={{
        transform: CSS.Transform.toString(transform),
        transition: transition,
      }}
    >
      {row.getVisibleCells().map((cell) => (
        <TableCell key={cell.id}>
          <FlexRender cell={cell} />
        </TableCell>
      ))}
    </TableRow>
  );
}

export function DataTable() {
  const { contents } = useContentStore();
  const [activeTab, setActiveTab] = React.useState("all");
  const [searchFilter, setSearchFilter] = React.useState("");

  const filteredData = React.useMemo(() => {
    return contents.filter((item) => {
      // Tab filter
      if (activeTab === "pending" && item.status !== "Pending Review")
        return false;
      if (activeTab === "published" && item.status !== "Published")
        return false;
      if (activeTab === "approved" && item.status !== "Approved")
        return false;
      if (activeTab === "drafts" && item.status !== "Draft") return false;
      if (activeTab === "revisions" && item.status !== "Needs Revision")
        return false;

      // Search query
      if (searchFilter) {
        const query = searchFilter.toLowerCase();
        return (
          item.title.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query) ||
          item.author.toLowerCase().includes(query) ||
          item.reviewer.toLowerCase().includes(query) ||
          item.tags.some((t) => t.toLowerCase().includes(query))
        );
      }

      return true;
    });
  }, [contents, activeTab, searchFilter]);

  const [rowSelection, setRowSelection] = React.useState({});
  const [columnVisibility, setColumnVisibility] =
    React.useState<ColumnVisibilityState>({});
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    []
  );
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  });

  const sortableId = React.useId();
  const sensors = useSensors(
    useSensor(MouseSensor, {}),
    useSensor(TouchSensor, {}),
    useSensor(KeyboardSensor, {})
  );

  const dataIds = React.useMemo<UniqueIdentifier[]>(
    () => filteredData.map(({ id }) => id),
    [filteredData]
  );

  const table = useTable({
    features,
    data: filteredData,
    columns,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      columnFilters,
      pagination,
    },
    getRowId: (row) => row.id.toString(),
    enableRowSelection: true,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
  });

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (active && over && active.id !== over.id) {
      toast.info("Reordered educational content item priority");
    }
  }

  const pendingCount = contents.filter((c) => c.status === "Pending Review").length;
  const publishedCount = contents.filter((c) => c.status === "Published").length;
  const revisionsCount = contents.filter((c) => c.status === "Needs Revision").length;

  return (
    <Tabs
      value={activeTab}
      onValueChange={setActiveTab}
      className="w-full flex-col justify-start gap-4"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4 lg:px-6">
        {/* Search Input */}
        <div className="relative w-full md:w-72">
          <SearchIcon className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Search resources, topics, authors..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="pl-8 h-9 text-xs"
          />
        </div>

        {/* Tab triggers */}
        <TabsList className="hidden sm:flex self-start md:self-auto">
          <TabsTrigger value="all" className="text-xs">
            All Resources ({contents.length})
          </TabsTrigger>
          <TabsTrigger value="pending" className="text-xs">
            Pending Review
            {pendingCount > 0 && (
              <Badge variant="destructive" className="ml-1.5 px-1 py-0 text-[10px]">
                {pendingCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="published" className="text-xs">
            Published ({publishedCount})
          </TabsTrigger>
          <TabsTrigger value="drafts" className="text-xs">
            Drafts
          </TabsTrigger>
          {revisionsCount > 0 && (
            <TabsTrigger value="revisions" className="text-xs">
              Revisions ({revisionsCount})
            </TabsTrigger>
          )}
        </TabsList>

        {/* Action Controls */}
        <div className="flex items-center gap-2 self-end md:self-auto">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="outline" size="sm">
                  <Columns3Icon className="size-3.5 mr-1" />
                  Columns
                  <ChevronDownIcon className="size-3.5 ml-1" />
                </Button>
              }
            />
            <DropdownMenuContent align="end" className="w-40">
              {table
                .getAllColumns()
                .filter(
                  (column) =>
                    typeof column.accessorFn !== "undefined" &&
                    column.getCanHide()
                )
                .map((column) => {
                  return (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      className="capitalize text-xs"
                      checked={column.getIsVisible()}
                      onCheckedChange={(value) =>
                        column.toggleVisibility(!!value)
                      }
                    >
                      {column.id}
                    </DropdownMenuCheckboxItem>
                  );
                })}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <TabsContent
        value={activeTab}
        className="relative flex flex-col gap-4 overflow-auto px-4 lg:px-6 m-0"
      >
        <div className="overflow-hidden rounded-lg border border-border/80 bg-card shadow-xs">
          <DndContext
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis]}
            onDragEnd={handleDragEnd}
            sensors={sensors}
            id={sortableId}
          >
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-muted/60">
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => {
                      return (
                        <TableHead key={header.id} colSpan={header.colSpan} className="text-xs font-semibold">
                          {header.isPlaceholder ? null : (
                            <FlexRender header={header} />
                          )}
                        </TableHead>
                      );
                    })}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody className="**:data-[slot=table-cell]:first:w-8">
                {table.getRowModel().rows?.length ? (
                  <SortableContext
                    items={dataIds}
                    strategy={verticalListSortingStrategy}
                  >
                    {table.getRowModel().rows.map((row) => (
                      <DraggableRow key={row.id} row={row} />
                    ))}
                  </SortableContext>
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="h-32 text-center text-muted-foreground text-sm"
                    >
                      <BookOpenIcon className="size-8 mx-auto mb-2 text-muted-foreground/50" />
                      No educational resources found matching the criteria.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </DndContext>
        </div>

        {/* Table Pagination & Selection footer */}
        <div className="flex items-center justify-between px-2 py-1">
          <div className="hidden sm:flex text-xs text-muted-foreground">
            {table.getFilteredSelectedRowModel().rows.length} of{" "}
            {table.getFilteredRowModel().rows.length} resource(s) selected
          </div>

          <div className="flex items-center gap-4 ml-auto">
            <div className="text-xs text-muted-foreground">
              Page {table.state.pagination.pageIndex + 1} of{" "}
              {Math.max(table.getPageCount(), 1)}
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-8"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                <ChevronLeftIcon className="size-4" />
                <span className="sr-only">Previous page</span>
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="size-8"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                <ChevronRightIcon className="size-4" />
                <span className="sr-only">Next page</span>
              </Button>
            </div>
          </div>
        </div>
      </TabsContent>
    </Tabs>
  );
}
