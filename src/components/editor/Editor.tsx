"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import { useGenerateReport } from "@/hooks/useGenerateReport";
import { useEditor, EditorContent, type Content, type Range } from "@tiptap/react";
import { ChevronDown, RefreshCw, LinkIcon, ExternalLink, Download, Unlink } from "lucide-react";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import { Table, TableRow, TableCell, TableHeader } from "@tiptap/extension-table";
import Placeholder from "@tiptap/extension-placeholder";
import TiptapLink from "@tiptap/extension-link";
import { Extension, type JSONContent } from "@tiptap/core";
import { useDebouncedCallback } from "use-debounce";
import { toast } from "sonner";
import Link from "next/link";

import type { ChartContext } from "@/types/writing";
import { BubbleMenuBar } from "./BubbleMenuBar";
import { TableToolbar } from "./TableToolbar";
import { SaveStatus } from "./SaveStatus";
import { SlashCommandExtension, COMMANDS, buildPlanetTableContent, buildMajorAspectsProseContent, MAJOR_ASPECT_TYPES } from "./SlashCommand";
import { MacroPickerModal } from "./MacroPickerModal";
import { LinePickerModal } from "./LinePickerModal";
import { PlacePickerModal } from "./PlacePickerModal";
import { ChartContextPickerModal } from "./ChartContextPickerModal";
import { formatSrDate, formatSrLabel, SrYearPickerModal, type SrYearInfo } from "./SrYearPickerModal";
import { ChartBlock } from "./extensions/ChartBlock";
import { MacroBlock } from "./extensions/MacroBlock";
import { MapBlock } from "./extensions/MapBlock";
import { CityCallout } from "./extensions/CityCallout";
import { LineCallout } from "./extensions/LineCallout";
import { PlaceCallout } from "./extensions/PlaceCallout";
import { ProseOutputGroup } from "./extensions/ProseOutputGroup";
import { ReportNotesBlock } from "./extensions/ReportNotesBlock";
import { ImageBlock } from "./extensions/ImageBlock";
import { ImagePasteUpload } from "./extensions/ImagePasteUpload";
import { MoveBlock } from "./extensions/MoveBlock";
import { GlobalDragHandle } from "./extensions/GlobalDragHandle";
import { createMacroSurfaceStorage } from "./extensions/macros/MacroSurfaceStorage";
import { TransitsBlock } from "./extensions/macros/TransitsBlock";
import { BiwheelBlock } from "./extensions/macros/BiwheelBlock";
import { AspectsBlock } from "./extensions/macros/AspectsBlock";
import { LunationBlock } from "./extensions/macros/LunationBlock";
import { TransitsToBlock } from "./extensions/macros/TransitsToBlock";
import { MomentConfigPopover, type MomentConfigSubmit } from "./extensions/macros/MomentConfigPopover";
import { AspectSelectionDialog, type SelectableAspect } from "./extensions/macros/AspectSelectionDialog";
import type { MacroKind } from "./extensions/macros/shared";


const PLANET_LABELS: Record<string, string> = {
  sun: "Sun", moon: "Moon", mercury: "Mercury", venus: "Venus", mars: "Mars",
  jupiter: "Jupiter", saturn: "Saturn", uranus: "Uranus", neptune: "Neptune",
  pluto: "Pluto", chiron: "Chiron", north_node: "North Node",
};

const ASPECT_LABELS: Record<string, string> = {
  conjunction: "conjunct",
  opposition: "opposite",
  square: "square",
  trine: "trine",
  sextile: "sextile",
  semisextile: "semi-sextile",
  semisquare: "semi-square",
  sesquiquadrate: "sesquiquadrate",
  quincunx: "quincunx",
};

const SIGN_LABELS: Record<string, string> = {
  aries: "Aries", taurus: "Taurus", gemini: "Gemini", cancer: "Cancer",
  leo: "Leo", virgo: "Virgo", libra: "Libra", scorpio: "Scorpio",
  sagittarius: "Sagittarius", capricorn: "Capricorn", aquarius: "Aquarius", pisces: "Pisces",
};

function textNode(text: string, marks?: JSONContent["marks"]): JSONContent {
  return marks ? { type: "text", text, marks } : { type: "text", text };
}

function boldText(text: string): JSONContent {
  return textNode(text, [{ type: "bold" }]);
}

function paragraph(text: string): JSONContent {
  return { type: "paragraph", content: text ? [textNode(text)] : [] };
}

function paragraphContent(content: JSONContent[]): JSONContent {
  return { type: "paragraph", content };
}

function heading(level: 2 | 3 | 4, text: string): JSONContent {
  return { type: "heading", attrs: { level }, content: [textNode(text)] };
}

function bulletList(items: string[]): JSONContent {
  return {
    type: "bulletList",
    content: items.map((item) => ({
      type: "listItem",
      content: [paragraph(item)],
    })),
  };
}

function proseOutputGroup(kind: string, title: string, content: JSONContent[]): JSONContent {
  return {
    type: "proseOutputGroup",
    attrs: { kind, title },
    content,
  };
}

function formatWriterMoment(utc: string | null | undefined, timezone: string | null): string {
  if (!utc) return "selected moment";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: timezone ?? undefined,
      timeZoneName: "short",
    }).format(new Date(utc));
  } catch {
    return utc;
  }
}

function buildAspectsProseContent(args: {
  momentUTC: string;
  timezone: string | null;
  orb: number;
  showMinors: boolean;
  aspects: { planetA: string; planetB: string; type: string; orb: number; applying: boolean }[];
}): JSONContent[] {
  const moment = formatWriterMoment(args.momentUTC, args.timezone);
  const minorPart = args.showMinors ? " including minor aspects" : "";
  const items = args.aspects
    .slice()
    .sort((a, b) => a.orb - b.orb)
    .map((a) => {
      const pa = PLANET_LABELS[a.planetA] ?? a.planetA;
      const pb = PLANET_LABELS[a.planetB] ?? a.planetB;
      const type = ASPECT_LABELS[a.type] ?? a.type;
      return `${pa} ${type} ${pb} — ${a.orb.toFixed(2)}° ${a.applying ? "applying" : "separating"}.`;
    });

  return [
    heading(3, "Aspects"),
    paragraph(`${moment} · orb ${args.orb}°${minorPart}`),
    items.length ? bulletList(items) : paragraph("No aspects within orb at this moment."),
  ];
}

function buildLunationProseContent(args: {
  timezone: string | null;
  data: {
    previousNew?: { utc: string; sign: string; degree: number };
    nextFull?: { utc: string; sign: string; degree: number };
    nextNew?: { utc: string; sign: string; degree: number };
    currentPhase?: { name: string; glyph?: string };
  } | null;
}): JSONContent[] {
  const eventText = (event: { utc: string; sign: string; degree: number } | undefined, label: string) => {
    if (!event) return null;
    const sign = SIGN_LABELS[event.sign] ?? event.sign;
    return `${label} ${formatWriterMoment(event.utc, args.timezone)} · ${sign} ${event.degree.toFixed(1)}°`;
  };
  const events = [
    eventText(args.data?.nextFull, "Next full"),
    eventText(args.data?.nextNew, "Next new"),
  ].filter((item): item is string => Boolean(item));

  return [
    paragraphContent([boldText("LUNATION CYCLE")]),
    args.data?.currentPhase
      ? paragraphContent([
          textNode(`${args.data.currentPhase.glyph ?? "🌒"} `),
          boldText(args.data.currentPhase.name),
        ])
      : paragraph("Current lunation phase"),
    ...events.map(paragraph),
  ];
}

type Props = {
  reportId: string;
  initialContent: unknown;
  initialUpdatedAt: string;
  personName?: string;
  personId?: string;
  reportTitle?: string;
  initialReportContext?: string;
  mode?: "report" | "macro" | "writing";
  writingId?: string;
  initialChartContexts?: ChartContext[];
  initialShareToken?: string | null;
  initialGhostPostUrl?: string | null;
  defaultTransitLat?: number | null;
  defaultTransitLng?: number | null;
  defaultTransitName?: string | null;
  // SET-05: PractitionerProfile defaults forwarded by server pages so
  // MomentConfigPopover (Phase 10) sees a single source of truth instead of
  // hardcoded literals. Mirrors the existing defaultTransitLat/Lng/Name pattern.
  defaultOrb?: number | null;
  defaultMinorAspects?: boolean | null;
  reportType?: "NATAL" | "RELOCATION" | "SOLAR_RETURN";
  locationName?: string;
  locationLat?: number;
  locationLng?: number;
  birthDatetime?: string;
  birthTimezone?: string;
  birthPlace?: string;
};

export function Editor({
  reportId,
  initialContent,
  initialUpdatedAt,
  personName,
  personId,
  reportTitle,
  initialReportContext,
  mode = "report",
  writingId,
  initialChartContexts,
  initialShareToken,
  initialGhostPostUrl,
  defaultTransitLat,
  defaultTransitLng,
  defaultTransitName,
  defaultOrb,
  defaultMinorAspects,
  reportType,
  locationName,
  locationLat,
  locationLng,
  birthDatetime,
  birthTimezone,
  birthPlace,
}: Props) {
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "error">(
    "saved"
  );
  const [conflict, setConflict] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [hasUnpublishedChanges, setHasUnpublishedChanges] = useState(false);
  const [title, setTitle] = useState(reportTitle);
  const [reportContext, setReportContext] = useState(initialReportContext ?? "");
  const [showMacroPicker, setShowMacroPicker] = useState(false);
  const [showLinePicker, setShowLinePicker] = useState(false);
  const [showPlacePicker, setShowPlacePicker] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isPublishingToGhost, setIsPublishingToGhost] = useState(false);
  const [, setSelectionTick] = useState(0);
  const [shareToken, setShareToken] = useState<string | null>(initialShareToken ?? null);
  const [ghostPostUrl, setGhostPostUrl] = useState<string | null>(initialGhostPostUrl ?? null);
  const [writingChartContexts, setWritingChartContexts] = useState<ChartContext[]>(initialChartContexts ?? []);
  const [showChartContextPicker, setShowChartContextPicker] = useState(false);
  const [pendingCommand, setPendingCommand] = useState<null | { type: string; range?: Range }>(null);
  const [activePersonId, setActivePersonId] = useState<string | null>(null);
  const [showSrYearPicker, setShowSrYearPicker] = useState(false);
  const [availableSrYears, setAvailableSrYears] = useState<SrYearInfo[]>([]);
  const [pendingSrCtx, setPendingSrCtx] = useState<ChartContext | null>(null);
  const [pendingSrCommandType, setPendingSrCommandType] = useState<string | null>(null);

  // ─── Phase 10 macro popover state ────────────────────────────────────────
  const [showMomentConfig, setShowMomentConfig] = useState(false);
  const [pendingMacro, setPendingMacro] = useState<MacroKind | null>(null);
  const [pendingMacroPersonId, setPendingMacroPersonId] = useState<string | null>(null);
  const [pendingAspectSelection, setPendingAspectSelection] = useState<null | {
    aspects: SelectableAspect[];
  }>(null);

  // The timestamp of the content currently in the editor
  const loadedAt = useRef<Date>(new Date(initialUpdatedAt));
  const lastSavedTitle = useRef(reportTitle);
  const shareTokenRef = useRef<string | null>(initialShareToken ?? null);

  useEffect(() => {
    shareTokenRef.current = shareToken;
  }, [shareToken]);

  // ─── Generation ───────────────────────────────────────────────────────────

  const hasGeneratedRef = useRef(false);

  const { generate, isGenerating } = useGenerateReport({
    reportId,
    reportType: reportType ?? "NATAL",
    personId: personId ?? "",
    personName: personName ?? "",
    location: locationLat !== undefined && locationLat !== null && locationLng !== undefined && locationLng !== null && locationName
      ? { lat: locationLat, lng: locationLng, name: locationName }
      : null,
  });

  // ─── Autosave ──────────────────────────────────────────────────────────────

  const save = useDebouncedCallback(async (json: unknown) => {
    setSaveStatus("saving");
    const saveUrl =
      mode === "macro"
        ? `/api/macros/${reportId}`
        : mode === "writing"
        ? `/api/writings/${reportId}`
        : `/api/reports/${reportId}`;
    try {
      const res = await fetch(saveUrl, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentJson: json, expectedUpdatedAt: loadedAt.current.toISOString() }),
      });
      const data = await res.json();
      // Only flag conflict if the server signals one (someone else saved between our loads)
      if (data.conflict) {
        setConflict(true);
      }
      // Advance baseline after every save
      if (data.updatedAt) {
        loadedAt.current = new Date(data.updatedAt);
      }
      setSaveStatus("saved");
      setIsDirty(false);
      // Sync chart contexts to only include those actually in the document
      if (mode === "writing") {
        syncChartContexts(writingChartContexts);
      }
    } catch {
      setSaveStatus("error");
    }
  }, 2000);

  // ─── Navigation guard ─────────────────────────────────────────────────────

  useEffect(() => {
    if (!isDirty) return;

    // 1. Beforeunload guard (tab close / refresh)
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    // 2. Click capture on anchor tags
    const handleClickCapture = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest("a");
      if (target && target.href) {
        const confirmed = window.confirm(
          "You have unsaved changes. Leave anyway?"
        );
        if (!confirmed) {
          e.preventDefault();
          e.stopPropagation();
        }
      }
    };

    // 3. Popstate (browser back/forward)
    const handlePopState = () => {
      const confirmed = window.confirm(
        "You have unsaved changes. Leave anyway?"
      );
      if (!confirmed) {
        history.pushState(null, "", window.location.href);
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("click", handleClickCapture, true);
    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("click", handleClickCapture, true);
      window.removeEventListener("popstate", handlePopState);
    };
  }, [isDirty]);

  // ─── Title handlers ───────────────────────────────────────────────────────

  const handleTitleBlur = useCallback(
    async (e: React.FocusEvent<HTMLSpanElement>) => {
      const newTitle = e.currentTarget.textContent?.trim() ?? "";
      if (!newTitle || newTitle === title) return;
      setTitle(newTitle);
      try {
        const titleSaveUrl =
          mode === "macro"
            ? `/api/macros/${reportId}`
            : mode === "writing"
            ? `/api/writings/${reportId}`
            : `/api/reports/${reportId}`;
        const titleRes = await fetch(titleSaveUrl, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: newTitle }),
        });
        const titleData = await titleRes.json();
        if (titleData.updatedAt) {
          loadedAt.current = new Date(titleData.updatedAt);
        }
        lastSavedTitle.current = newTitle;
      } catch {
        // silently fail title save — not critical
      }
    },
    [reportId, title, mode]
  );

  const handleTitleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLSpanElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        e.currentTarget.blur();
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.currentTarget.textContent = lastSavedTitle.current ?? "";
        e.currentTarget.blur();
      }
    },
    []
  );

  const saveReportContext = useCallback(async (nextReportContext: string) => {
    if (mode !== "report") return;
    setSaveStatus("saving");
    try {
      const res = await fetch(`/api/reports/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportContext: nextReportContext }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to save private notes");
      if (data.updatedAt) {
        loadedAt.current = new Date(data.updatedAt);
      }
      setReportContext(nextReportContext);
      setSaveStatus("saved");
      toast.success("Private report notes saved");
    } catch {
      setSaveStatus("error");
      toast.error("Private report notes could not be saved");
    }
  }, [mode, reportId]);


  // ─── TipTap editor ───────────────────────────────────────────────────────

  // WritingModeStorage extension — exposes writingMode to SlashCommand so commands
  // can check whether they're running inside writing mode.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const WritingModeStorage = Extension.create({
    name: "writingMode",
    addStorage() {
      return { enabled: mode === "writing" };
    },
  });

  // MacroSurfaceStorage exposes editorSurface ('report' | 'writing') and
  // reportSubjectPersonId to Phase 10 macro slash-command handlers and TransitsToBlock NodeView.
  // See src/components/editor/extensions/macros/MacroSurfaceStorage.ts.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const MacroSurfaceStorage = createMacroSurfaceStorage({ mode, personId });

  const editor = useEditor({
    autofocus: "start",
    extensions: [
      StarterKit,
      Highlight,
      TiptapLink.configure({
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
      }),
      Table.configure({ resizable: true }),
      TableRow,
      TableCell,
      TableHeader,
      Placeholder.configure({
        placeholder: mode === "macro"
          ? "Write macro content..."
          : mode === "writing"
          ? "Begin writing..."
          : "Begin writing this report...",
      }),
      MoveBlock,
      GlobalDragHandle,
      WritingModeStorage,
      MacroSurfaceStorage,
      SlashCommandExtension,
      CityCallout,
      LineCallout,
      PlaceCallout,
      ProseOutputGroup,
      ReportNotesBlock,
      ImageBlock,
      ImagePasteUpload,
      ...(mode !== "macro"
        ? [MacroBlock]
        : []),
      ...(mode !== "macro"
        ? [
            ChartBlock.extend({
              addStorage() {
                return { personId: personId ?? null };
              },
            }),
            MapBlock.extend({
              addStorage() {
                return {
                  personId: personId ?? null,
                  docId: reportId ?? null,
                  docType: mode === "writing" ? "writing" : "report",
                };
              },
            }),
            TransitsBlock,
            BiwheelBlock,
            AspectsBlock,
            LunationBlock,
            TransitsToBlock.extend({
              addStorage() {
                return {
                  editorSurface: mode === "writing" ? "writing" : "report",
                  reportSubjectPersonId: mode === "writing" ? null : (personId ?? null),
                };
              },
            }),
          ]
        : []),
    ],
    content: initialContent as Content,
    immediatelyRender: false,
    onUpdate: ({ editor }) => {
      setIsDirty(true);
      if (shareTokenRef.current) setHasUnpublishedChanges(true);
      setSaveStatus("saving");
      save(editor.getJSON());
    },
    onSelectionUpdate: () => {
      // Force re-render so TableToolbar visibility updates
      setSelectionTick((t) => t + 1);
    },
  });

  useEffect(() => {
    if (mode !== "report") return;

    const insertHandler = () => {
      editor?.chain().focus().insertContent({
        type: "reportNotesBlock",
        attrs: { text: reportContext },
      }).run();
    };

    const saveHandler = (event: Event) => {
      const detail = (event as CustomEvent).detail as { text?: string } | undefined;
      void saveReportContext(detail?.text ?? "");
    };

    window.addEventListener("tiptap:insert-report-notes", insertHandler);
    window.addEventListener("tiptap:save-report-notes", saveHandler);
    return () => {
      window.removeEventListener("tiptap:insert-report-notes", insertHandler);
      window.removeEventListener("tiptap:save-report-notes", saveHandler);
    };
  }, [editor, mode, reportContext, saveReportContext]);

  const handleRetry = useCallback(() => {
    if (editor) save(editor.getJSON());
  }, [editor, save]);

  const handlePublish = useCallback(async () => {
    if (!editor) return null;
    setIsPublishing(true);
    try {
      // Send current editor JSON so publish never reads a stale DB copy
      const publishUrl = mode === "writing"
        ? `/api/writings/${reportId}/publish`
        : `/api/reports/${reportId}/publish`;
      // Sync chart contexts before publishing so only in-doc contexts are included
      if (mode === "writing") {
        syncChartContexts(writingChartContexts);
      }
      const res = await fetch(publishUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentJson: editor.getJSON() }),
      });
      const data = await res.json();
      if (res.ok && data.shareToken) {
        setShareToken(data.shareToken);
        setIsDirty(false);
        setHasUnpublishedChanges(false);
        // Advance baseline so the next autosave doesn't fire a false conflict
        if (data.updatedAt) {
          loadedAt.current = new Date(data.updatedAt);
        }
        return data.shareToken as string;
      }
      if (!res.ok) {
        toast.error(data.error ?? "Publish failed");
      }
      return null;
    } finally {
      setIsPublishing(false);
    }
  }, [reportId, editor, mode, writingChartContexts]);

  const handleUnpublish = useCallback(async () => {
    const unpublishUrl = mode === "writing"
      ? `/api/writings/${reportId}/unpublish`
      : `/api/reports/${reportId}/unpublish`;
    const res = await fetch(unpublishUrl, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setShareToken(null);
      setHasUnpublishedChanges(false);
      toast.success(mode === "writing" ? "Writing unpublished" : "Report unpublished");
    } else {
      toast.error(data.error ?? "Unpublish failed");
    }
  }, [mode, reportId]);

  const handlePublishToGhost = useCallback(async () => {
    if (!editor || mode !== "writing") return;
    setIsPublishingToGhost(true);
    try {
      const res = await fetch(`/api/writings/${reportId}/ghost`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentJson: editor.getJSON() }),
      });
      const data = await res.json();
      if (res.ok) {
        setGhostPostUrl(data.ghostPostUrl ?? null);
        toast.success("Sent current draft to Ghost");
      } else {
        toast.error(data.error ?? "Ghost sync failed");
      }
    } finally {
      setIsPublishingToGhost(false);
    }
  }, [editor, mode, reportId]);

  // ─── Picker events ──────────────────────────────────────────────────────

  useEffect(() => {
    const macroHandler = () => {
      // Interpretations aren't chart-aware — skip chart context picker
      setShowMacroPicker(true);
    };
    const lineHandler = () => {
      if (mode === "writing") {
        setPendingCommand({ type: "lineCallout" });
        setShowChartContextPicker(true);
      } else {
        setShowLinePicker(true);
      }
    };
    const placeHandler = () => {
      if (mode === "writing") {
        setPendingCommand({ type: "placeCallout" });
        setShowChartContextPicker(true);
      } else {
        setShowPlacePicker(true);
      }
    };
    window.addEventListener("tiptap:open-macro-picker", macroHandler);
    window.addEventListener("tiptap:open-line-picker", lineHandler);
    window.addEventListener("tiptap:open-place-picker", placeHandler);
    return () => {
      window.removeEventListener("tiptap:open-macro-picker", macroHandler);
      window.removeEventListener("tiptap:open-line-picker", lineHandler);
      window.removeEventListener("tiptap:open-place-picker", placeHandler);
    };
  }, [mode]);

  // ─── tiptap:chart-command (writing mode direct commands) ──────────────────
  useEffect(() => {
    if (mode !== "writing") return;
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { type: string };
      setPendingCommand({ type: detail.type });
      setShowChartContextPicker(true);
    };
    window.addEventListener("tiptap:chart-command", handler);
    return () => window.removeEventListener("tiptap:chart-command", handler);
  }, [mode]);

  // ─── tiptap:open-moment-config (Phase 10 macro picker) ──────────────────
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as {
        macro: MacroKind;
        personId?: string | null;
      };
      setPendingMacro(detail.macro);
      setPendingMacroPersonId(detail.personId ?? null);
      setShowMomentConfig(true);
    };
    window.addEventListener("tiptap:open-moment-config", handler);
    return () => window.removeEventListener("tiptap:open-moment-config", handler);
  }, []);

  // ─── handleChartContextConfirm ──────────────────────────────────────────
  // Derive in-use chart context IDs from the current document
  const getDocContextIds = useCallback((): Set<string> => {
    if (!editor) return new Set();
    const ids = new Set<string>();
    editor.state.doc.descendants(node => {
      const ctxId = node.attrs?.chartContextId;
      if (ctxId) ids.add(ctxId as string);
    });
    return ids;
  }, [editor]);

  // Sync chartContextsJson to only include contexts actually referenced in the document
  const syncChartContexts = useCallback((contexts: ChartContext[]) => {
    if (!editor || mode !== "writing") return;
    const inUseIds = getDocContextIds();
    const inUse = contexts.filter(c => inUseIds.has(c.id));
    fetch(`/api/writings/${writingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chartContextsJson: inUse }),
    });
  }, [editor, mode, writingId, getDocContextIds]);

  const handleChartContextConfirm = useCallback(async (rawCtx: ChartContext) => {
    // 1. Dedup: reuse existing context ID if same person already used
    let ctx = rawCtx;
    const existing = rawCtx.source === "person"
      ? writingChartContexts.find(c => c.source === "person" && c.personId === rawCtx.personId)
      : null;
    if (existing) {
      ctx = { ...rawCtx, id: existing.id };
    } else {
      // Add new context to registry
      setWritingChartContexts(prev => [...prev, rawCtx]);
    }

    // 3. Resume the pending command with resolved context
    if (pendingCommand && editor) {
      const resolvedPersonId = ctx.source === "person" ? ctx.personId : null;

      // Temporarily set personId in storage so the command can read it
      const storage = editor.storage as unknown as Record<string, Record<string, unknown>>;
      if (storage["chartBlock"]) {
        storage["chartBlock"].personId = resolvedPersonId;
      }
      if (storage["mapBlock"]) {
        storage["mapBlock"].personId = resolvedPersonId;
      }
      // Temporarily disable writing mode interception for this command
      if (storage["writingMode"]) {
        storage["writingMode"].enabled = false;
      }

      // Store resolved personId so line/place pickers can use it in writing mode
      setActivePersonId(resolvedPersonId);

      switch (pendingCommand.type) {
        case "macro":
          setShowMacroPicker(true);
          break;
        case "lineCallout":
          setShowLinePicker(true);
          break;
        case "placeCallout":
          setShowPlacePicker(true);
          break;
        case "chart": {
          const chartLabel = ctx.source === "person" ? ctx.personName
            : ctx.source === "current_transits" ? `Current Transits — ${ctx.locationName}`
            : ctx.source === "new_chart" ? ctx.label : "";
          const chartAttrs: Record<string, unknown> = {
            personId: resolvedPersonId, caption: "", chartContextId: ctx.id,
            chartLabel,
          };
          if (ctx.source === "person") chartAttrs.chartDataAt = ctx.chartDataAt ?? null;
          // For non-Person contexts, pass birth params so ChartBlockView can render standalone
          if (ctx.source === "current_transits") {
            chartAttrs.chartBirthUTC = ctx.snapshotDatetime;
            chartAttrs.chartLat = ctx.locationLat;
            chartAttrs.chartLng = ctx.locationLng;
          } else if (ctx.source === "new_chart") {
            chartAttrs.chartBirthUTC = ctx.birthDatetime;
            chartAttrs.chartLat = ctx.birthLat;
            chartAttrs.chartLng = ctx.birthLng;
          }
          editor.chain().focus().insertContent({
            type: "chartBlock", attrs: chartAttrs,
          }).run();
          break;
        }
        case "sr_chart":
        case "sr_biwheel":
        case "sr_planet_positions": {
          if (!resolvedPersonId) {
            editor.chain().focus().insertContent({
              type: "paragraph",
              content: [{ type: "text", text: "Solar Return charts require a person context." }],
            }).run();
            break;
          }
          // Fetch the person's SR records (include chartData for planet positions)
          const srRes = await fetch(`/api/people/${resolvedPersonId}/solar-returns?include=chartData`);
          if (!srRes.ok) {
            editor.chain().focus().insertContent({
              type: "paragraph",
              content: [{ type: "text", text: "Could not fetch Solar Return charts for this person." }],
            }).run();
            break;
          }
          const srCharts: SrYearInfo[] = await srRes.json();
          if (!srCharts || srCharts.length === 0) {
            editor.chain().focus().insertContent({
              type: "paragraph",
              content: [{ type: "text", text: "No Solar Return chart found for this person. Create a Solar Return report first." }],
            }).run();
            break;
          }
          // If only one SR, use it directly; otherwise show year picker
          if (srCharts.length === 1) {
            insertSrContent(pendingCommand.type, srCharts[0], ctx, resolvedPersonId);
          } else {
            setAvailableSrYears(srCharts);
            setPendingSrCtx(ctx);
            setPendingSrCommandType(pendingCommand.type);
            setShowSrYearPicker(true);
          }
          break;
        }
        case "map": {
          const mapLabel = ctx.source === "person" ? ctx.personName
            : ctx.source === "current_transits" ? `Current Transits — ${ctx.locationName}`
            : ctx.source === "new_chart" ? ctx.label : "";
          editor.chain().focus().insertContent({
            type: "mapBlock",
            attrs: {
              variant: "regional", caption: "", personId: resolvedPersonId,
              chartContextId: ctx.id, chartLabel: mapLabel,
              mapState: { variant: "regional", viewport: { center: [0, 30], zoom: 6, bearing: 0, pitch: 0 }, lines: [], style: { baseStyle: "dataviz-dark", lineOpacity: 0.8 }, staticImage: null },
            },
          }).run();
          break;
        }
        // case "worldmap" deprecated 2026-05-18 alongside the slash command.
        case "planetPositions":
        case "majorAspects":
        case "dignities":
        case "place": {
          // Re-run the original command using COMMANDS export from SlashCommand
          const cmd = COMMANDS.find(c => c.id === pendingCommand.type);
          if (cmd && editor) {
            const pos = editor.state.selection.from;
            cmd.command({ editor, range: { from: pos, to: pos } });
          }
          break;
        }
        case "transitsTo": {
          // Writing surface flow (MAC-05): ChartContextPickerModal resolved a
          // person → open MomentConfigPopover for the moment+orb+aspect
          // configuration. Report surface skips this case entirely (the slash
          // command fires tiptap:open-moment-config directly with the implicit
          // subject person).
          setPendingMacro("transitsTo");
          setPendingMacroPersonId(resolvedPersonId);
          setShowMomentConfig(true);
          break;
        }
        case "biwheelTransit": {
          // Person-only — only person contexts are valid here.
          if (ctx.source !== "person") {
            editor.chain().focus().insertContent({
              type: "paragraph",
              content: [{ type: "text", text: "Biwheel requires a saved person chart." }],
            }).run();
            break;
          }
          setPendingMacro("biwheelTransit");
          setPendingMacroPersonId(resolvedPersonId);
          setShowMomentConfig(true);
          break;
        }
      }

      // Re-enable writing mode interception after command executes
      setTimeout(() => {
        const s = editor.storage as unknown as Record<string, Record<string, unknown>>;
        if (s["writingMode"]) {
          s["writingMode"].enabled = true;
        }
      }, 500);
    }

    setShowChartContextPicker(false);
    setPendingCommand(null);
  }, [pendingCommand, editor, writingId]);

  // ─── handleMomentConfigSubmit (Phase 10 macro insertion) ────────────────
  const handleMomentConfigSubmit = useCallback(
    async (config: MomentConfigSubmit) => {
      setShowMomentConfig(false);
      if (!editor || !pendingMacro) return;

      // Browser tz at insertion — anchors moments to the writer's local
      // zone so published readers see EDT (etc.), not UTC. Frozen on the
      // node attrs and consumed by both NodeViews and renderNodes.
      const timezone =
        typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : null;

      try {
        if (pendingMacro === "transits") {
          // Use practitioner's default location (or 0,0 if absent) so the
          // chart can compute angles + house cusps. The popover's location
          // checkbox feeds config.location; defaultLocation is the practice
          // location at the page level.
          const lat = config.location?.lat ?? 0;
          const lng = config.location?.lng ?? 0;
          const [svgRes, chartRes] = await Promise.all([
            fetch("/api/charts/svg", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ birthUTC: config.momentUTC, lat, lng }),
            }),
            fetch("/api/charts/calculate", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ birthUTC: config.momentUTC, lat, lng }),
            }),
          ]);
          if (!svgRes.ok) throw new Error(`charts/svg ${svgRes.status}`);
          const svg = await svgRes.text();
          const chain = editor
            .chain()
            .focus()
            .insertContent({
              type: "transitsBlock",
              attrs: {
                momentUTC: config.momentUTC,
                timezone,
                location: config.location ?? null,
                svg,
              },
            });
          if (chartRes.ok) {
            const { chartData } = (await chartRes.json()) as {
              chartData: { positions: { name: string; longitude: number; speed: number; retrograde: boolean }[]; houses: { cusps: number[]; asc: number; mc: number } };
            };
            if (chartData?.positions && chartData?.houses) {
              chain.insertContent(buildPlanetTableContent(chartData));
            }
          }
          chain.run();
        } else if (pendingMacro === "aspects") {
          const orb = config.orb ?? 1.0;
          const showMinors = config.showMinors ?? false;
          const selectedPlanets = config.planets ?? [];
          const selectedAspectTypes = config.aspectTypes ?? [];
          const params = new URLSearchParams({
            cursor: config.momentUTC,
            orb: String(orb),
            minors: String(showMinors),
          });
          const res = await fetch(`/api/now/aspects-at-moment?${params}`);
          if (!res.ok) throw new Error(`aspects-at-moment ${res.status}`);
          const proxyData = (await res.json()) as {
            aspects?: { planetA: string; planetB: string; aspect: string; orb: number; direction: 'applying' | 'separating' }[]
          };
          const aspects = (proxyData.aspects ?? [])
            .map((a) => ({
              planetA: a.planetA,
              planetB: a.planetB,
              type: a.aspect,
              orb: a.orb,
              applying: a.direction === 'applying',
            }))
            .filter((a) => selectedAspectTypes.length === 0 || selectedAspectTypes.includes(a.type))
            .filter((a) => selectedPlanets.length === 0 || selectedPlanets.includes(a.planetA) || selectedPlanets.includes(a.planetB))
            .sort((a, b) => a.orb - b.orb);

          editor
            .chain()
            .focus()
            .insertContent(proseOutputGroup("aspects", "Aspects", buildAspectsProseContent({
              momentUTC: config.momentUTC,
              timezone,
              orb,
              showMinors,
              aspects,
            })))
            .run();
        } else if (pendingMacro === "lunation") {
          const params = new URLSearchParams({ cursor: config.momentUTC });
          const res = await fetch(`/api/now/lunation?${params}`);
          if (!res.ok) throw new Error(`lunation ${res.status}`);
          const data = await res.json();
          editor
            .chain()
            .focus()
            .insertContent(proseOutputGroup("lunation", "Lunation cycle", buildLunationProseContent({ timezone, data })))
            .run();
        } else if (pendingMacro === "transitsTo") {
          const targetPersonId = pendingMacroPersonId;
          if (!targetPersonId) {
            // Defensive guard — popover should already block submit via
            // showNullPersonError. Reached only if a caller bypassed the UI.
            console.warn(
              "[Editor] transitsTo submit without personId — popover should have blocked Insert"
            );
            setPendingMacro(null);
            setPendingMacroPersonId(null);
            return;
          }
          const orb = config.orb ?? 1.0;
          const includeMinors = config.showMinors ?? false;
          const res = await fetch("/api/now/transits-to-natal", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              personId: targetPersonId,
              momentUTC: config.momentUTC,
              orb,
              includeMinors,
            }),
          });
          if (!res.ok) throw new Error(`transits-to-natal ${res.status}`);
          const cachedData = await res.json();
          // Pre-fetch person to capture updatedAt as chartDataAt — establishes
          // a stale-detection baseline at insertion time so the NodeView can
          // compare against future Person.updatedAt drift.
          let chartDataAt: string | null = null;
          let resolvedPersonName = "";
          try {
            const personRes = await fetch(`/api/people/${targetPersonId}`);
            if (personRes.ok) {
              const person = (await personRes.json()) as {
                updatedAt?: string;
                name?: string;
              };
              chartDataAt = person.updatedAt ?? null;
              resolvedPersonName = person.name ?? "";
            }
          } catch {
            // non-fatal — chartDataAt stays null, stale-detection deactivated
            // until the first refetch lands.
          }
          const nowIso = new Date().toISOString();
          editor
            .chain()
            .focus()
            .insertContent({
              type: "transitsToBlock",
              attrs: {
                personId: targetPersonId,
                personName: resolvedPersonName,
                momentUTC: config.momentUTC,
                timezone,
                orb,
                includeMinors,
                cachedData,
                cachedAt: nowIso,
                chartDataAt: chartDataAt ?? nowIso,
              },
            })
            .run();
        } else if (pendingMacro === "biwheelTransit") {
          const targetPersonId = pendingMacroPersonId;
          if (!targetPersonId) {
            console.warn(
              "[Editor] biwheelTransit submit without personId — popover should have blocked Insert"
            );
            setPendingMacro(null);
            setPendingMacroPersonId(null);
            return;
          }
          const lat = config.location?.lat ?? 0;
          const lng = config.location?.lng ?? 0;
          const [svgRes, personRes] = await Promise.all([
            fetch("/api/charts/svg-biwheel", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                personId: targetPersonId,
                transit: { momentUTC: config.momentUTC, lat, lng },
              }),
            }),
            fetch(`/api/people/${targetPersonId}`),
          ]);
          if (!svgRes.ok) throw new Error(`svg-biwheel ${svgRes.status}`);
          const svg = await svgRes.text();
          let personName = "";
          if (personRes.ok) {
            const person = (await personRes.json()) as { name?: string };
            personName = person.name ?? "";
          }
          editor
            .chain()
            .focus()
            .insertContent({
              type: "biwheelBlock",
              attrs: {
                personId: targetPersonId,
                personName,
                momentUTC: config.momentUTC,
                timezone,
                location: config.location ?? null,
                svg,
              },
            })
            .run();
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.warn("[Editor] macro insert failed:", e);
        toast.error(`Couldn't insert ${pendingMacro} block: ${msg}`);
      } finally {
        setPendingMacro(null);
        setPendingMacroPersonId(null);
      }
    },
    [editor, pendingMacro, pendingMacroPersonId]
  );

  const handleMomentConfigCancel = useCallback(() => {
    setShowMomentConfig(false);
    setPendingMacro(null);
    setPendingMacroPersonId(null);
  }, []);

  const handleAspectSelectionInsert = useCallback((selectedAspects: SelectableAspect[]) => {
    if (!editor || !pendingAspectSelection) return;
    editor
      .chain()
      .focus()
      .insertContent(buildMajorAspectsProseContent(
        selectedAspects.map((a) => ({
          planet1: a.planetA,
          planet2: a.planetB,
          type: a.type,
          orb: a.orb,
          applying: a.applying,
        }))
      ))
      .run();
    setPendingAspectSelection(null);
  }, [editor, pendingAspectSelection]);

  const handleAspectSelectionCancel = useCallback(() => {
    setPendingAspectSelection(null);
  }, []);

  // ─── tiptap:open-major-aspect-selection (dialog for /majorAspects) ───────
  useEffect(() => {
    if (!editor) return;
    const handler = async (e: Event) => {
      const detail = (e as CustomEvent).detail as { personId: string };
      try {
        const res = await fetch(`/api/people/${detail.personId}/chart-data`);
        if (!res.ok) {
          toast.error(`Chart data fetch failed: ${res.status}`);
          return;
        }
        const data = (await res.json()) as {
          aspects?: Array<{
            planet1?: string; planet2?: string;
            planetA?: string; planetB?: string;
            type: string; orb: number; applying?: boolean;
          }>;
        };
        const majorTypes = new Set(MAJOR_ASPECT_TYPES);
        const aspects: SelectableAspect[] = (data.aspects ?? [])
          .filter((a) => majorTypes.has(a.type))
          .map((a) => ({
            planetA: a.planet1 ?? a.planetA ?? "Planet",
            planetB: a.planet2 ?? a.planetB ?? "Planet",
            type: a.type,
            orb: a.orb,
            applying: a.applying ?? false,
          }));
        setPendingAspectSelection({ aspects });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        toast.error(`Couldn't load major aspects: ${msg}`);
      }
    };
    window.addEventListener("tiptap:open-major-aspect-selection", handler);
    return () => window.removeEventListener("tiptap:open-major-aspect-selection", handler);
  }, [editor]);

  // ─── SR content insertion (shared by direct pick and year picker) ────────
  const insertSrContent = useCallback(async (
    commandType: string,
    sr: SrYearInfo,
    ctx: ChartContext,
    resolvedPersonId: string,
  ) => {
    if (!editor) return;
    const srChartLabel = formatSrLabel(sr, ctx.source === "person" ? ctx.personName : null);
    if (commandType === "sr_chart") {
      editor.chain().focus().insertContent({
        type: "chartBlock",
        attrs: {
          personId: resolvedPersonId,
          chartContextId: ctx.id,
          chartBirthUTC: sr.returnDatetime,
          chartLat: sr.locationLat,
          chartLng: sr.locationLng,
          chartLabel: srChartLabel,
          caption: "",
        },
      }).run();
    } else if (commandType === "sr_biwheel") {
      try {
        const svgRes = await fetch("/api/charts/svg-biwheel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            personId: resolvedPersonId,
            transit: { momentUTC: sr.returnDatetime, lat: sr.locationLat, lng: sr.locationLng },
          }),
        });
        if (!svgRes.ok) throw new Error(`svg-biwheel ${svgRes.status}`);
        const svg = await svgRes.text();
        editor.chain().focus().insertContent({
          type: "biwheelBlock",
          attrs: {
            personId: resolvedPersonId,
            personName: ctx.source === "person" ? ctx.personName : null,
            label: `${srChartLabel} Biwheel`,
            momentUTC: sr.returnDatetime,
            timezone: null,
            location: { lat: sr.locationLat, lng: sr.locationLng, name: sr.locationLabel },
            svg,
          },
        }).run();
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        toast.error(`Couldn't insert SR biwheel: ${msg}`);
      }
    } else if (commandType === "sr_planet_positions") {
      const data = sr.chartData as { positions: unknown[]; houses: unknown } | null;
      if (data?.positions) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        editor.commands.insertContent([
          heading(3, `${srChartLabel} Planet Positions`),
          paragraph(`Return date: ${formatSrDate(sr.returnDatetime)}`),
          buildPlanetTableContent(data as any),
        ]);
      } else {
        editor.chain().focus().insertContent({
          type: "paragraph",
          content: [{ type: "text", text: "SR chart data missing positions." }],
        }).run();
      }
    }
  }, [editor]);

  const handleSrYearSelect = useCallback((sr: SrYearInfo) => {
    if (pendingSrCtx && pendingSrCommandType) {
      const resolvedPersonId = pendingSrCtx.source === "person" ? pendingSrCtx.personId : null;
      if (resolvedPersonId) {
        insertSrContent(pendingSrCommandType, sr, pendingSrCtx, resolvedPersonId);
      }
    }
    setShowSrYearPicker(false);
    setPendingSrCtx(null);
    setPendingSrCommandType(null);
    setAvailableSrYears([]);
  }, [pendingSrCtx, pendingSrCommandType, insertSrContent]);

  useEffect(() => {
    const handler = async (e: Event) => {
      const detail = (e as CustomEvent).detail as { type: string };
      if (detail.type !== "sr_chart" && detail.type !== "sr_biwheel" && detail.type !== "sr_planet_positions") return;

      if (mode === "writing") {
        setPendingCommand({ type: detail.type });
        setShowChartContextPicker(true);
        return;
      }

      if (!personId) {
        editor?.chain().focus().insertContent({
          type: "paragraph",
          content: [{ type: "text", text: "Solar Return charts require a person context." }],
        }).run();
        return;
      }

      const ctx: ChartContext = {
        id: `report-person:${personId}`,
        source: "person",
        personId,
        personName: personName ?? "Person",
      };

      try {
        const srRes = await fetch(`/api/people/${personId}/solar-returns?include=chartData`);
        if (!srRes.ok) {
          editor?.chain().focus().insertContent({
            type: "paragraph",
            content: [{ type: "text", text: "Could not fetch Solar Return charts for this person." }],
          }).run();
          return;
        }

        const srCharts: SrYearInfo[] = await srRes.json();
        if (!srCharts || srCharts.length === 0) {
          editor?.chain().focus().insertContent({
            type: "paragraph",
            content: [{ type: "text", text: "No Solar Return chart found for this person. Create a Solar Return report first." }],
          }).run();
          return;
        }

        if (srCharts.length === 1) {
          insertSrContent(detail.type, srCharts[0], ctx, personId);
        } else {
          setAvailableSrYears(srCharts);
          setPendingSrCtx(ctx);
          setPendingSrCommandType(detail.type);
          setShowSrYearPicker(true);
        }
      } catch {
        editor?.chain().focus().insertContent({
          type: "paragraph",
          content: [{ type: "text", text: "Failed to fetch Solar Return charts." }],
        }).run();
      }
    };

    window.addEventListener("tiptap:sr-command", handler);
    return () => window.removeEventListener("tiptap:sr-command", handler);
  }, [editor, insertSrContent, mode, personId, personName]);

  // ─── Auto-generation ──────────────────────────────────────────────────────

  // Auto-generate on first mount for empty reports
  useEffect(() => {
    if (!editor || hasGeneratedRef.current) return;
    if (mode !== "report" || !personId || !reportId) return;
    const content = initialContent as { content?: unknown[] } | null;
    const isEmpty = !content?.content || content.content.length === 0;
    if (!isEmpty) return;
    hasGeneratedRef.current = true;

    generate().then((result) => {
      if (result?.doc) {
        editor.commands.setContent(result.doc as unknown as Content);
      }
      if (result?.title) {
        setTitle(result.title);
      }
    });
  }, [editor, mode, personId, reportId, initialContent, generate]);

  const handleRegenerate = useCallback(async () => {
    if (!editor || isGenerating) return;
    const result = await generate();
    if (result?.doc) {
      editor.commands.setContent(result.doc as unknown as Content);
    }
    if (result?.title) {
      setTitle(result.title);
    }
  }, [editor, generate, isGenerating]);

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full">
      {/* Page header */}
      <header className="flex items-center justify-between px-3 sm:px-6 py-2 sm:py-3 border-b-4 border-border-black bg-background-primary">
        <div className="hidden sm:flex items-center gap-2 text-sm text-text-secondary">
          {mode === "writing" && (
            <Link href="/admin/writings" className="text-text-secondary hover:text-text-primary font-medium">
              Writings
            </Link>
          )}
          {mode === "report" && (
            <>
              <Link href="/admin/people" className="text-text-secondary hover:text-text-primary font-medium">
                People
              </Link>
              <span className="text-text-secondary">/</span>
              <Link
                href={`/admin/people/${personId}`}
                className="text-text-secondary hover:text-text-primary font-medium"
              >
                {personName}
              </Link>
            </>
          )}
        </div>
        <div className="flex items-center gap-3">
          <SaveStatus status={saveStatus} onRetry={handleRetry} />
          {mode !== "macro" && <PublishComboButton
            shareToken={shareToken}
            mode={mode}
            isPublishing={isPublishing}
            isPublishingToGhost={isPublishingToGhost}
            isGenerating={isGenerating}
            showRegenerate={mode === "report" && !!personId}
            hasUnpublishedChanges={hasUnpublishedChanges}
            ghostPostUrl={ghostPostUrl}
            onPublish={handlePublish}
            onUnpublish={handleUnpublish}
            onPublishToGhost={handlePublishToGhost}
            onRegenerate={handleRegenerate}
          />}
        </div>
      </header>

      {/* Conflict banner */}
      {conflict && (
        <div className="bg-accent-yellow border-b-4 border-border-black px-6 py-2 text-sm text-text-primary">
          {mode === "writing" ? "This writing" : "This report"} was updated on another device.{" "}
          <button
            onClick={() => window.location.reload()}
            className="font-bold underline"
          >
            Reload to see latest.
          </button>
        </div>
      )}

      {/* Editor canvas */}
      <main className="flex-1 overflow-y-auto relative">
        <div className="max-w-[1000px] mx-auto px-4 sm:px-8 md:px-12 py-8 sm:py-16 relative">
          {/* Title on the editor surface — Ghost-style */}
          {mode !== "macro" && (<>
            <h1
              contentEditable
              suppressContentEditableWarning
              onBlur={handleTitleBlur}
              onKeyDown={(e) => {
                handleTitleKeyDown(e);
                if (e.key === "Enter" || e.key === "ArrowDown") {
                  e.preventDefault();
                  editor?.commands.focus("start");
                }
              }}
              data-placeholder="Untitled"
              className="text-2xl sm:text-4xl font-bold text-text-primary outline-none mb-8 empty:before:content-[attr(data-placeholder)] empty:before:text-text-secondary/40 empty:before:pointer-events-none"
              style={{ fontFamily: "var(--font-space-grotesk)" }}
            >
              {title === "Untitled" || title === "Untitled Writing" ? "" : title}
            </h1>
            {birthDatetime && (
              <p className="text-xs text-text-secondary/60 -mt-6 mb-8">
                {new Intl.DateTimeFormat('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                  timeZoneName: 'short',
                  timeZone: birthTimezone ?? 'UTC',
                }).format(new Date(birthDatetime))}
                {birthPlace ? ` — ${birthPlace}` : ''}
              </p>
            )}
          </>)}
          <BubbleMenuBar editor={editor} />
          <TableToolbar editor={editor} />
          <div className="relative">
            {/* Slash command affordance button */}
            {editor && editor.isEmpty && (
              <button
                onClick={() => {
                  editor.commands.focus("start");
                  editor.commands.insertContent("/");
                }}
                className="absolute -left-7 sm:-left-10 top-0.5 w-7 h-7 flex items-center justify-center rounded-full border-2 border-text-secondary/30 text-text-secondary/40 hover:border-text-secondary/60 hover:text-text-secondary/60 transition-colors"
                title="Insert block (or type /)"
                aria-label="Insert block"
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <line x1="7" y1="2" x2="7" y2="12" />
                  <line x1="2" y1="7" x2="12" y2="7" />
                </svg>
              </button>
            )}
            <EditorContent
              editor={editor}
              className="prose prose-neutral max-w-none"
              data-testid="editor-content"
            />
          </div>
        </div>
      </main>
      {editor && (
        <>
          <MacroPickerModal
            isOpen={showMacroPicker}
            onClose={() => setShowMacroPicker(false)}
            editor={editor}
          />
          <LinePickerModal
            isOpen={showLinePicker}
            onClose={() => { setShowLinePicker(false); setActivePersonId(null); }}
            editor={editor}
            personId={activePersonId ?? personId ?? null}
          />
          <PlacePickerModal
            isOpen={showPlacePicker}
            onClose={() => { setShowPlacePicker(false); setActivePersonId(null); }}
            editor={editor}
            personId={activePersonId ?? personId ?? null}
          />
          {pendingMacro && (
            <MomentConfigPopover
              open={showMomentConfig}
              macro={pendingMacro}
              defaultOrb={defaultOrb ?? 1.0}
              defaultMinorAspects={defaultMinorAspects ?? false}
              defaultLocation={
                defaultTransitLat && defaultTransitLng && defaultTransitName
                  ? { lat: defaultTransitLat, lng: defaultTransitLng, name: defaultTransitName }
                  : null
              }
              showNullPersonError={
                (pendingMacro === "transitsTo" || pendingMacro === "biwheelTransit") &&
                pendingMacroPersonId === null
              }
              onSubmit={handleMomentConfigSubmit}
              onCancel={handleMomentConfigCancel}
            />
          )}
          {pendingAspectSelection && (
            <AspectSelectionDialog
              open={true}
              aspects={pendingAspectSelection.aspects}
              initialOrb={10}
              initialPlanets={[]}
              onInsert={handleAspectSelectionInsert}
              onCancel={handleAspectSelectionCancel}
            />
          )}
          {mode === "writing" && (
            <>
              <ChartContextPickerModal
                isOpen={showChartContextPicker}
                onClose={() => { setShowChartContextPicker(false); setPendingCommand(null); }}
                onConfirm={handleChartContextConfirm}
                existingContexts={writingChartContexts}
                defaultTransitLat={defaultTransitLat ?? null}
                defaultTransitLng={defaultTransitLng ?? null}
                defaultTransitName={defaultTransitName ?? null}
              />
              <SrYearPickerModal
                isOpen={showSrYearPicker}
                onClose={() => { setShowSrYearPicker(false); setPendingSrCtx(null); setPendingSrCommandType(null); setAvailableSrYears([]); }}
                onSelect={handleSrYearSelect}
                srYears={availableSrYears}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}

// ─── Combo button ─────────────────────────────────────────────────────────

function PublishComboButton({
  shareToken,
  mode,
  isPublishing,
  isPublishingToGhost,
  isGenerating,
  showRegenerate,
  hasUnpublishedChanges,
  ghostPostUrl,
  onPublish,
  onUnpublish,
  onPublishToGhost,
  onRegenerate,
}: {
  shareToken: string | null;
  mode: string;
  isPublishing: boolean;
  isPublishingToGhost: boolean;
  isGenerating: boolean;
  showRegenerate: boolean;
  hasUnpublishedChanges: boolean;
  ghostPostUrl: string | null;
  onPublish: () => void;
  onUnpublish: () => void;
  onPublishToGhost: () => void;
  onRegenerate: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const publishedUrl = shareToken
    ? `${window.location.origin}${mode === "writing" ? `/w/${shareToken}` : `/r/${shareToken}`}`
    : null;
  const isPublished = !!shareToken;
  const pdfUrl = shareToken
    ? `${window.location.origin}/api/${mode === "writing" ? "w" : "r"}/${shareToken}/pdf`
    : null;

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const handleCopyLink = () => {
    if (publishedUrl) {
      navigator.clipboard.writeText(publishedUrl);
      setOpen(false);
    }
  };

  const handleUpdatePublished = () => {
    setOpen(false);
    onPublish();
  };

  return (
    <div className="relative" ref={menuRef}>
      <div className="flex">
        {/* Main button */}
        {isPublished ? (
          <a
            href={publishedUrl!}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm border-4 border-r-0 border-border-black text-text-primary font-bold hover:bg-background-secondary"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            View published
          </a>
        ) : (
          <button
            onClick={onPublish}
            disabled={isPublishing}
            className={`px-3 py-1.5 text-sm font-bold border-4 border-r-0 border-border-black ${
              isPublishing
                ? "bg-background-secondary text-text-secondary opacity-60 cursor-not-allowed"
                : "bg-accent-yellow text-text-primary shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all"
            }`}
          >
            {isPublishing ? "Publishing…" : "Publish"}
          </button>
        )}
        {/* Caret */}
        <button
          onClick={() => setOpen(o => !o)}
          className={`px-2 py-1.5 border-4 border-border-black text-text-primary font-bold transition-colors ${
            isPublished
              ? "hover:bg-background-secondary"
              : isPublishing
                ? "bg-background-secondary opacity-60 cursor-not-allowed"
                : "bg-accent-yellow shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all"
          }`}
          aria-label="Publishing actions"
        >
          <ChevronDown className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 top-full mt-1 z-50 min-w-[220px] border-4 border-border-black bg-background-primary shadow-[4px_4px_0px_0px_#0A0A0A]">
          {showRegenerate && (
            <button
              onClick={() => { setOpen(false); onRegenerate(); }}
              disabled={isGenerating}
              className="flex items-center gap-2 w-full px-3 py-2 text-sm font-bold text-left hover:bg-background-secondary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? "animate-spin" : ""}`} />
              {isGenerating ? "Generating…" : "Regenerate"}
            </button>
          )}
          {isPublished && hasUnpublishedChanges && (
            <button
              onClick={handleUpdatePublished}
              disabled={isPublishing}
              className="flex items-center gap-2 w-full px-3 py-2 text-sm font-bold text-left hover:bg-background-secondary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isPublishing ? "animate-spin" : ""}`} />
              {isPublishing ? "Updating…" : "Update published"}
            </button>
          )}
          {isPublished && (
            <>
              <button
                onClick={handleCopyLink}
                className="flex items-center gap-2 w-full px-3 py-2 text-sm font-bold text-left hover:bg-background-secondary"
              >
                <LinkIcon className="w-3.5 h-3.5" />
                Copy link
              </button>
              {pdfUrl && (
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 w-full px-3 py-2 text-sm font-bold text-left hover:bg-background-secondary"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </a>
              )}
            </>
          )}
          {mode === "writing" && (
            <>
              <div className="my-1 border-t-2 border-border-black" />
              <button
                onClick={() => { setOpen(false); onPublishToGhost(); }}
                disabled={isPublishingToGhost || isPublishing}
                className="flex items-center gap-2 w-full px-3 py-2 text-sm font-bold text-left hover:bg-background-secondary disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {isPublishingToGhost ? "Sending…" : ghostPostUrl ? "Sync current draft to Ghost" : "Publish to Ghost draft"}
              </button>
              <p className="px-3 pb-2 text-xs text-text-secondary">
                Sends the current Starchart draft as editable Ghost draft content.
              </p>
              {ghostPostUrl && (
                <a
                  href={ghostPostUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 w-full px-3 py-2 text-sm font-bold text-left hover:bg-background-secondary"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Ghost preview
                </a>
              )}
              <a
                href="/help/ghost-publishing"
                target="_blank"
                rel="noopener noreferrer"
                className="block px-3 pb-2 pt-1 text-xs font-semibold text-text-secondary underline underline-offset-2 hover:text-text-primary"
              >
                How Ghost publishing works
              </a>
            </>
          )}
          {isPublished && (
            <>
              <div className="my-1 border-t-2 border-border-black" />
              <button
                onClick={() => { setOpen(false); onUnpublish(); }}
                className="flex items-center gap-2 w-full px-3 py-2 text-sm font-bold text-left text-[#CC0000] hover:bg-background-secondary"
              >
                <Unlink className="w-3.5 h-3.5" />
                Unpublish
              </button>
            </>
          )}
          {!showRegenerate && !isPublished && (
            <p className="px-3 py-2 text-xs text-text-secondary">Publish first to enable sharing actions</p>
          )}
        </div>
      )}
    </div>
  );
}
