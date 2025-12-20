/**
 * 项目选择器组件 - 用于切换不同的归档项目
 */
import { useState, useEffect } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { FolderOpen, Trash2, RefreshCw, Clock } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ArchiveMeta {
  id: string;
  name: string;
  note?: string;
  createdAt: string;
  thumbnailUrl?: string;
}

interface ProjectSelectorProps {
  onProjectLoad: (id: string) => Promise<void>;
  onRefresh?: () => void;
  refreshTrigger?: number;
}

export function ProjectSelector({
  onProjectLoad,
  onRefresh,
  refreshTrigger,
}: ProjectSelectorProps) {
  const [archives, setArchives] = useState<ArchiveMeta[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // 加载归档列表
  const loadArchives = async () => {
    try {
      const res = await fetch("/api/archives");
      if (res.ok) {
        const data = await res.json();
        setArchives(data);
      }
    } catch (e) {
      console.error("Failed to load archives:", e);
    }
  };

  useEffect(() => {
    loadArchives();
  }, [refreshTrigger]);

  // 加载选中的项目
  const handleLoadProject = async (id: string) => {
    if (!id || id === "current") {
      setSelectedId("");
      return;
    }

    setIsLoading(true);
    try {
      await onProjectLoad(id);
      setSelectedId(id);
    } catch (e) {
      console.error("Failed to load project:", e);
    } finally {
      setIsLoading(false);
    }
  };

  // 删除项目
  const handleDeleteProject = async (id: string) => {
    try {
      const res = await fetch(`/api/archive/${id}`, { method: "DELETE" });
      if (res.ok) {
        await loadArchives();
        if (selectedId === id) {
          setSelectedId("");
        }
        onRefresh?.();
      }
    } catch (e) {
      console.error("Failed to delete project:", e);
    }
    setDeleteConfirmId(null);
  };

  // 格式化时间
  const formatDate = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleDateString("zh-CN", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const selectedArchive = archives.find((a) => a.id === selectedId);

  return (
    <div className="project-selector flex items-center gap-1.5">
      <Select
        value={selectedId || "current"}
        onValueChange={handleLoadProject}
        disabled={isLoading}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <SelectTrigger className="project-selector-trigger w-[220px] h-8 text-xs flex items-center min-w-0 px-3">
              <FolderOpen className="h-3.5 w-3.5 mr-1.5 shrink-0" />
              <div className="truncate flex-1 text-left">
                <SelectValue placeholder="当前工作区" />
              </div>
            </SelectTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom" align="start" className="max-w-[300px] break-all">
            {selectedArchive?.name || "当前工作区"}
          </TooltipContent>
        </Tooltip>
        <SelectContent className="project-selector-content">
          <SelectItem value="current" className="text-xs">
            <div className="flex items-center gap-2">
              <span className="font-medium">当前工作区</span>
              <span className="text-muted-foreground">(未归档)</span>
            </div>
          </SelectItem>
          
          {archives.length > 0 && (
            <div className="project-selector-divider border-t my-1" />
          )}
          
          {archives.map((archive) => (
            <SelectItem
              key={archive.id}
              value={archive.id}
              className="project-selector-item text-xs"
            >
              <div className="flex flex-col gap-0.5">
                <span className="font-medium">{archive.name}</span>
                <span className="text-muted-foreground flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatDate(archive.createdAt)}
                </span>
              </div>
            </SelectItem>
          ))}
          
          {archives.length === 0 && (
            <div className="project-selector-empty px-2 py-3 text-xs text-muted-foreground text-center">
              暂无归档项目
            </div>
          )}
        </SelectContent>
      </Select>

      {/* 删除当前选中的归档 */}
      {selectedId && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="project-selector-delete h-7 w-7 text-destructive hover:text-destructive"
              onClick={() => setDeleteConfirmId(selectedId)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>删除此归档</TooltipContent>
        </Tooltip>
      )}

      {/* 删除确认对话框 */}
      <AlertDialog
        open={!!deleteConfirmId}
        onOpenChange={(open) => !open && setDeleteConfirmId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除归档？</AlertDialogTitle>
            <AlertDialogDescription>
              此操作将永久删除归档 "{selectedArchive?.name}"，包括其所有代码文件。此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteConfirmId && handleDeleteProject(deleteConfirmId)}
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
