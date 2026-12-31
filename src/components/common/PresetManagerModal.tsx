import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Bookmark,
  Copy,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { getModuleIdentity } from "@/data/moduleIdentity";
import {
  BUILT_IN_WORKFLOW_PRESETS,
  loadCustomPresets,
  saveCustomPresets,
  validateWorkflowPreset,
  type WorkflowPreset,
} from "@/services/presetService";
import { useAppState } from "@/stores/appStore";
import { useNotifications } from "@/stores/notificationStore";
import type { ToolkitId } from "@/types/navigation";
import { SPRING_PANEL } from "@/utils/motion";

const PRESET_TOOLKITS: ToolkitId[] = ["pdf", "images", "archives", "documents", "media", "ocr"];

export function PresetManagerModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { navigate } = useAppState();
  const { notify } = useNotifications();
  const [customPresets, setCustomPresets] = useState<WorkflowPreset[]>([]);
  const [filterToolkit, setFilterToolkit] = useState<ToolkitId | "all">("all");
  const [editing, setEditing] = useState<WorkflowPreset | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftDesc, setDraftDesc] = useState("");
  const [draftToolkit, setDraftToolkit] = useState<ToolkitId>("images");
  const [draftParamKey, setDraftParamKey] = useState("quality");
  const [draftParamVal, setDraftParamVal] = useState("85");
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WorkflowPreset | null>(null);

  useEffect(() => {
    if (!open) return;
    void loadCustomPresets().then(setCustomPresets);
  }, [open]);

  useEffect(() => {
    if (!open || deleteTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, deleteTarget, onClose]);

  const allPresets = [...BUILT_IN_WORKFLOW_PRESETS, ...customPresets].filter((p) =>
    filterToolkit === "all" ? true : p.toolkitId === filterToolkit
  );

  const persist = async (next: WorkflowPreset[]) => {
    setCustomPresets(next);
    await saveCustomPresets(next);
  };

  const resetForm = () => {
    setEditing(null);
    setDraftName("");
    setDraftDesc("");
    setDraftToolkit("images");
    setDraftParamKey("quality");
    setDraftParamVal("85");
    setFormError(null);
  };

  const startEdit = (preset: WorkflowPreset) => {
    const firstEntry = Object.entries(preset.params)[0];
    setEditing(preset);
    setDraftName(preset.name);
    setDraftDesc(preset.description);
    setDraftToolkit(preset.toolkitId);
    setDraftParamKey(firstEntry?.[0] ?? "quality");
    setDraftParamVal(firstEntry ? String(firstEntry[1]) : "");
    setFormError(null);
  };

  const handleSave = async () => {
    const parsedVal: string | number =
      draftParamVal.trim() !== "" && !Number.isNaN(Number(draftParamVal))
        ? Number(draftParamVal)
        : draftParamVal.trim();

    const candidate: WorkflowPreset = {
      id: editing && !editing.builtIn ? editing.id : `preset-${Date.now()}`,
      name: draftName.trim(),
      description: draftDesc.trim() || "Custom local workflow preset.",
      toolkitId: draftToolkit,
      params: draftParamKey.trim() ? { [draftParamKey.trim()]: parsedVal } : {},
      createdAtUnixMs: Date.now(),
    };

    const check = validateWorkflowPreset(candidate);
    if (!check.valid) {
      setFormError(check.warnings.join(" "));
      return;
    }

    const next =
      editing && !editing.builtIn
        ? customPresets.map((p) => (p.id === editing.id ? candidate : p))
        : [candidate, ...customPresets];
    await persist(next);
    notify({ tone: "success", title: "Preset saved", detail: candidate.name });
    resetForm();
  };

  const handleDuplicate = async (preset: WorkflowPreset) => {
    const copy: WorkflowPreset = {
      ...preset,
      id: `preset-${Date.now()}`,
      name: `${preset.name} (Copy)`,
      builtIn: false,
      createdAtUnixMs: Date.now(),
    };
    await persist([copy, ...customPresets]);
    notify({ tone: "info", title: "Preset duplicated", detail: copy.name });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const next = customPresets.filter((p) => p.id !== deleteTarget.id);
    await persist(next);
    notify({ tone: "info", title: "Preset deleted", detail: deleteTarget.name });
    setDeleteTarget(null);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Workflow Presets Manager"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={SPRING_PANEL}
            className="fk-glass-elevated flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border"
          >
            <div className="flex items-center justify-between border-b border-border-subtle px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-accent" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-text-primary">Workflow Presets</h2>
                <Badge variant="neutral" className="text-[10px]">
                  Local only
                </Badge>
              </div>
              <Button size="icon" variant="ghost" aria-label="Close presets" onClick={onClose}>
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            <div className="fk-scroll flex-1 space-y-5 p-5 text-xs">
              {/* Create / Edit form */}
              <div className="space-y-3 rounded-xl border border-border-default bg-surface/90 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-text-primary">
                    {editing && !editing.builtIn ? `Edit "${editing.name}"` : "Save new custom preset"}
                  </h3>
                  {editing && (
                    <Button size="sm" variant="ghost" onClick={resetForm}>
                      Cancel edit
                    </Button>
                  )}
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <Input
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Preset name (e.g. Blog WebP 82)"
                    aria-label="Preset name"
                  />
                  <Select
                    value={draftToolkit}
                    onChange={(e) => setDraftToolkit(e.target.value as ToolkitId)}
                    aria-label="Target toolkit"
                  >
                    {PRESET_TOOLKITS.map((tk) => (
                      <option key={tk} value={tk}>
                        {getModuleIdentity(tk)?.name ?? tk}
                      </option>
                    ))}
                  </Select>
                  <Input
                    value={draftDesc}
                    onChange={(e) => setDraftDesc(e.target.value)}
                    placeholder="Short description"
                    aria-label="Preset description"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      value={draftParamKey}
                      onChange={(e) => setDraftParamKey(e.target.value)}
                      placeholder="Setting (e.g. quality)"
                      aria-label="Setting name"
                    />
                    <Input
                      value={draftParamVal}
                      onChange={(e) => setDraftParamVal(e.target.value)}
                      placeholder="Value (e.g. 85)"
                      aria-label="Setting value"
                    />
                  </div>
                </div>
                {formError && (
                  <p role="alert" className="flex items-center gap-1.5 text-[11px] text-danger">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {formError}
                  </p>
                )}
                <div className="flex justify-end">
                  <Button size="sm" variant="primary" onClick={() => void handleSave()}>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    {editing && !editing.builtIn ? "Update preset" : "Save preset"}
                  </Button>
                </div>
              </div>

              {/* Filter by toolkit */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilterToolkit("all")}
                  className={
                    filterToolkit === "all"
                      ? "rounded-lg border border-accent bg-accent-soft px-2.5 py-1 font-medium text-accent"
                      : "rounded-lg border border-border-subtle bg-inset px-2.5 py-1 text-text-secondary hover:text-text-primary"
                  }
                >
                  All ({BUILT_IN_WORKFLOW_PRESETS.length + customPresets.length})
                </button>
                {PRESET_TOOLKITS.map((tk) => (
                  <button
                    key={tk}
                    type="button"
                    onClick={() => setFilterToolkit(tk)}
                    className={
                      filterToolkit === tk
                        ? "rounded-lg border border-accent bg-accent-soft px-2.5 py-1 font-medium text-accent"
                        : "rounded-lg border border-border-subtle bg-inset px-2.5 py-1 text-text-secondary hover:text-text-primary"
                    }
                  >
                    {getModuleIdentity(tk)?.shortName ?? tk}
                  </button>
                ))}
              </div>

              {/* Presets list */}
              <ul className="space-y-2">
                {allPresets.map((preset) => {
                  const validation = validateWorkflowPreset(preset);
                  const mod = getModuleIdentity(preset.toolkitId);
                  return (
                    <li
                      key={preset.id}
                      className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border-default bg-surface/85 p-3"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-text-primary">{preset.name}</span>
                          <Badge variant="neutral" className="text-[10px]">
                            {mod?.shortName ?? preset.toolkitId}
                          </Badge>
                          {preset.builtIn && (
                            <Badge variant="info" className="text-[10px]">
                              Built-in
                            </Badge>
                          )}
                          {!validation.valid && (
                            <Badge variant="warning" className="text-[10px]">
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                              Needs review
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-text-secondary">{preset.description}</p>
                        <p className="font-mono text-[10px] text-text-muted">
                          {Object.entries(preset.params)
                            .map(([k, v]) => `${k}: ${String(v)}`)
                            .join(" · ")}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-1">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            navigate(preset.toolkitId);
                            onClose();
                          }}
                        >
                          Open
                          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Duplicate ${preset.name}`}
                          onClick={() => void handleDuplicate(preset)}
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        {!preset.builtIn && (
                          <>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={`Edit ${preset.name}`}
                              onClick={() => startEdit(preset)}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={`Delete ${preset.name}`}
                              onClick={() => setDeleteTarget(preset)}
                              className="hover:text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <ConfirmDialog
              open={deleteTarget !== null}
              title={`Delete preset "${deleteTarget?.name ?? ""}"?`}
              description="This permanently removes the saved custom preset from local storage."
              consequence="None of your processed or original files on disk will be affected."
              confirmLabel="Delete preset"
              cancelLabel="Keep preset"
              destructive
              onCancel={() => setDeleteTarget(null)}
              onConfirm={() => void confirmDelete()}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
