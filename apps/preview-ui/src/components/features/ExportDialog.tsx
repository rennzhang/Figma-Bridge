import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FolderOpen, Download } from "lucide-react";

interface ExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onExport: (targetPath: string, folderName: string) => Promise<void>;
}

export function ExportDialog({ open, onOpenChange, onExport }: ExportDialogProps) {
  const [targetPath, setTargetPath] = useState("");
  const [folderName, setFolderName] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  const handleBrowse = async () => {
    try {
      const response = await fetch("/api/select-directory", { method: "POST" });
      const result = await response.json();
      if (result.success && result.path) {
        setTargetPath(result.path);
      }
    } catch (error) {
      console.error("Failed to select directory:", error);
    }
  };

  const handleExport = async () => {
    if (!targetPath.trim()) {
      alert("请输入或选择目标路径");
      return;
    }
    if (!folderName.trim()) {
      alert("请输入文件夹名称");
      return;
    }
    setIsExporting(true);
    try {
      await onExport(targetPath, folderName);
      onOpenChange(false);
    } catch (error) {
      console.error("Export failed:", error);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="h-5 w-5 text-primary" />
            导出优化版代码
          </DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="targetPath">导出目标路径</Label>
            <div className="flex gap-2">
              <Input
                id="targetPath"
                value={targetPath}
                onChange={(e) => setTargetPath(e.target.value)}
                placeholder="选择目录..."
                className="flex-1"
              />
              <Button 
                variant="outline" 
                size="icon" 
                onClick={handleBrowse}
                title="浏览文件夹"
              >
                <FolderOpen className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground">
              请选择或输入导出目录的父路径 (建议使用绝对路径)
            </p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="folderName">导出文件夹名称</Label>
            <Input
              id="folderName"
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="例如: MyStudyHome"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isExporting}>
            取消
          </Button>
          <Button onClick={handleExport} disabled={isExporting}>
            {isExporting ? "导出中..." : "确认导出"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
