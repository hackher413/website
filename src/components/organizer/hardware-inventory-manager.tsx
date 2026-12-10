"use client";

import * as React from "react";
import Link from "next/link";

import {
  createHardwareItem,
  deleteHardwareItem,
  importHardwareSpreadsheet,
  updateHardwareItem,
  type HardwareActionResult,
} from "@/app/(site)/organizer/hardware/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { HardwareItem } from "@/db/schema";
import {
  DEFAULT_HARDWARE_CATEGORY,
  HARDWARE_CATEGORIES,
} from "@/lib/hardware/categories";
import { cn } from "@/lib/utils";

type HardwareInventoryManagerProps = {
  items: HardwareItem[];
  categories: string[];
  bins: number[];
  initialQuery: string;
  initialCategory: string;
  initialBin: number | null;
  isAdmin: boolean;
};

export function HardwareInventoryManager({
  items,
  categories,
  bins,
  initialQuery,
  initialCategory,
  initialBin,
  isAdmin,
}: HardwareInventoryManagerProps) {
  const [showAdd, setShowAdd] = React.useState(false);
  const [showImport, setShowImport] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<HardwareActionResult | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const categoryOptions = React.useMemo(() => {
    const merged = new Set<string>([...HARDWARE_CATEGORIES, ...categories]);
    return [...merged].sort();
  }, [categories]);

  const hasFilters = Boolean(initialQuery || initialCategory || initialBin != null);

  function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fd = new FormData(form);
    startTransition(async () => {
      const res = await createHardwareItem({
        name: String(fd.get("name") ?? ""),
        category: String(fd.get("category") ?? DEFAULT_HARDWARE_CATEGORY),
        count: Number(fd.get("count") ?? 0),
        binNumber: String(fd.get("binNumber") ?? ""),
        notes: String(fd.get("notes") ?? ""),
        link: String(fd.get("link") ?? ""),
      });
      setFeedback(res);
      if (res.ok) {
        form.reset();
        setShowAdd(false);
      }
    });
  }

  function handleUpdate(id: string, event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    startTransition(async () => {
      const res = await updateHardwareItem(id, {
        name: String(fd.get("name") ?? ""),
        category: String(fd.get("category") ?? DEFAULT_HARDWARE_CATEGORY),
        count: Number(fd.get("count") ?? 0),
        binNumber: String(fd.get("binNumber") ?? ""),
        notes: String(fd.get("notes") ?? ""),
        link: String(fd.get("link") ?? ""),
      });
      setFeedback(res);
      if (res.ok) {
        setEditingId(null);
      }
    });
  }

  function handleDelete(item: HardwareItem) {
    if (!window.confirm(`Delete "${item.name}"? This also removes its checkout history.`)) {
      return;
    }
    startTransition(async () => {
      const res = await deleteHardwareItem(item.id);
      setFeedback(res);
    });
  }

  function handleImport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fd = new FormData(form);
    startTransition(async () => {
      const res = await importHardwareSpreadsheet(fd);
      setFeedback(res);
      if (res.ok) {
        form.reset();
        setShowImport(false);
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {feedback ? (
        <div
          role={feedback.ok ? "status" : "alert"}
          className={cn(
            "rounded-lg border p-3 text-sm",
            feedback.ok
              ? "border-emerald-700/30 bg-emerald-50 text-emerald-900"
              : "border-destructive/30 bg-destructive/5 text-destructive",
          )}
        >
          {feedback.ok ? feedback.message : feedback.error}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground tabular-nums">
          {items.length} item{items.length === 1 ? "" : "s"}
          {hasFilters ? " matching filters" : " in inventory"}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setShowImport((v) => !v);
              setShowAdd(false);
            }}
          >
            {showImport ? "Close import" : "Import spreadsheet"}
          </Button>
          <Button
            type="button"
            onClick={() => {
              setShowAdd((v) => !v);
              setShowImport(false);
            }}
          >
            {showAdd ? "Close form" : "Add item"}
          </Button>
        </div>
      </div>

      {showImport ? (
        <form
          onSubmit={handleImport}
          className="flex flex-col gap-4 rounded-lg border border-border bg-muted/30 p-4"
        >
          <div>
            <p className="font-medium text-foreground">Import inventory spreadsheet</p>
            <p className="text-sm text-muted-foreground">
              Upload an <code>.xlsx</code> or <code>.csv</code> with columns{" "}
              <code>Name</code>, <code>Quantity</code>, <code>Category</code>,{" "}
              <code>Bin Number</code>, and <code>Missing/Comments</code>.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="hardware-import-file">Spreadsheet file</Label>
            <Input
              id="hardware-import-file"
              name="file"
              type="file"
              accept=".xlsx,.xls,.csv"
              required
              className="h-10 max-w-md"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input type="checkbox" name="replace" className="size-4" />
            Replace existing inventory before importing
          </label>
          <div className="flex gap-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? "Importing..." : "Import"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setShowImport(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {showAdd ? (
        <form
          onSubmit={handleAdd}
          className="grid gap-4 rounded-lg border border-border bg-muted/30 p-4 sm:grid-cols-2"
        >
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="add-name">Name</Label>
            <Input id="add-name" name="name" required placeholder="Arduino Uno" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="add-category">Category</Label>
            <select
              id="add-category"
              name="category"
              defaultValue={DEFAULT_HARDWARE_CATEGORY}
              className="h-8 rounded-lg border border-input bg-background px-2.5 text-sm"
            >
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="add-count">Quantity</Label>
              <Input id="add-count" name="count" type="number" min={0} defaultValue={1} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="add-bin">Bin number</Label>
              <Input id="add-bin" name="binNumber" type="number" min={0} placeholder="Optional" />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="add-notes">Notes / Missing</Label>
            <Input id="add-notes" name="notes" placeholder="Optional" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="add-link">Link</Label>
            <Input id="add-link" name="link" type="url" placeholder="https://..." />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Add item"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      <form
        action="/organizer/hardware"
        method="get"
        className="flex flex-wrap items-end gap-3"
      >
        <div className="flex min-w-48 flex-1 flex-col gap-1.5">
          <Label htmlFor="hw-search">Search name</Label>
          <Input
            id="hw-search"
            name="q"
            type="search"
            defaultValue={initialQuery}
            placeholder="Arduino, Raspberry Pi..."
            className="h-9"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="hw-category">Category</Label>
          <select
            id="hw-category"
            name="category"
            defaultValue={initialCategory}
            className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm"
          >
            <option value="">All categories</option>
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="hw-bin">Bin</Label>
          <select
            id="hw-bin"
            name="bin"
            defaultValue={initialBin != null ? String(initialBin) : ""}
            className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm"
          >
            <option value="">All bins</option>
            {bins.map((b) => (
              <option key={b} value={String(b)}>
                Bin {b}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" size="lg">
          Filter
        </Button>
        {hasFilters ? (
          <Button asChild variant="outline" size="lg">
            <Link href="/organizer/hardware">Clear</Link>
          </Button>
        ) : null}
      </form>

      {items.length === 0 ? (
        <p className="border-y border-border py-8 text-sm text-muted-foreground">
          {hasFilters
            ? "No hardware items match those filters."
            : "No hardware items yet. Import the spreadsheet or add an item above."}
        </p>
      ) : (
        <div className="overflow-x-auto border-y border-border">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2.5 pr-4 font-medium">Name</th>
                <th className="py-2.5 pr-4 font-medium">Category</th>
                <th className="py-2.5 pr-4 font-medium">Bin</th>
                <th className="py-2.5 pr-4 font-medium">Available</th>
                <th className="py-2.5 pr-4 font-medium">Notes</th>
                <th className="py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((item) =>
                editingId === item.id ? (
                  <tr key={item.id} className="bg-muted/30">
                    <td colSpan={6} className="py-3">
                      <form
                        onSubmit={(e) => handleUpdate(item.id, e)}
                        className="grid gap-3 sm:grid-cols-6"
                      >
                        <Input
                          name="name"
                          defaultValue={item.name}
                          required
                          className="sm:col-span-2"
                          aria-label="Name"
                        />
                        <select
                          name="category"
                          defaultValue={item.category}
                          aria-label="Category"
                          className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
                        >
                          {categoryOptions.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                        <Input
                          name="binNumber"
                          type="number"
                          min={0}
                          defaultValue={item.binNumber ?? ""}
                          placeholder="Bin"
                          aria-label="Bin number"
                        />
                        <Input
                          name="count"
                          type="number"
                          min={0}
                          defaultValue={item.count}
                          required
                          aria-label="Quantity"
                        />
                        <Input
                          name="notes"
                          defaultValue={item.notes ?? ""}
                          placeholder="Notes"
                          aria-label="Notes"
                        />
                        <div className="flex gap-2 sm:col-span-6">
                          <Button type="submit" size="sm" disabled={isPending}>
                            Save
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    </td>
                  </tr>
                ) : (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-4 font-medium text-foreground">
                      {item.link ? (
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline decoration-border underline-offset-4 hover:decoration-foreground"
                        >
                          {item.name}
                        </a>
                      ) : (
                        item.name
                      )}
                    </td>
                    <td className="py-2.5 pr-4 text-muted-foreground">{item.category}</td>
                    <td className="py-2.5 pr-4 tabular-nums text-muted-foreground">
                      {item.binNumber != null ? `Bin ${item.binNumber}` : "—"}
                    </td>
                    <td
                      className={cn(
                        "py-2.5 pr-4 tabular-nums font-medium",
                        item.count > 0 ? "text-emerald-800" : "text-muted-foreground",
                      )}
                    >
                      {item.count}
                    </td>
                    <td className="py-2.5 pr-4 text-muted-foreground">
                      {item.notes ?? "—"}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex gap-2">
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => setEditingId(item.id)}
                        >
                          Edit
                        </Button>
                        {isAdmin ? (
                          <Button
                            type="button"
                            size="xs"
                            variant="destructive"
                            disabled={isPending}
                            onClick={() => handleDelete(item)}
                          >
                            Delete
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
