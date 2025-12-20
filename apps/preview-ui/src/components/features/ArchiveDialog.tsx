/**
 * 归档对话框组件 - 用于创建新的项目归档
 */
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Archive, Loader2 } from "lucide-react";

interface ArchiveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onArchive: (name: string, note?: string) => Promise<void>;
}

export function ArchiveDialog({
  open,
  onOpenChange,
  onArchive,
}: ArchiveDialogProps) {
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!name.trim()) {
      setError("项目名称不能为空");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      await onArchive(name.trim(), note.trim() || undefined);
      // 成功后重置表单并关闭
      setName("");
      setNote("");
      onOpenChange(false);
    } catch (err: any) {
      setError(err.message || "归档失败");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (!isLoading) {
      if (!newOpen) {
        // 关闭时重置状态
        setName("");
        setNote("");
        setError(null);
      }
      onOpenChange(newOpen);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="archive-dialog sm:max-w-[425px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="archive-dialog-title flex items-center gap-2">
              <Archive className="h-5 w-5 text-primary" />
              归档当前项目
            </DialogTitle>
            <DialogDescription className="archive-dialog-description">
              将当前优化后的图层代码归档到本地项目库，便于日后快速加载和对比。
            </DialogDescription>
          </DialogHeader>

          <div className="archive-dialog-form grid gap-4 py-4">
            <div className="archive-dialog-name-field grid gap-2">
              <Label htmlFor="archive-name">
                项目名称 <span className="text-destructive">*</span>
              </Label>
              <Input
                id="archive-name"
                placeholder="例如: 学习首页 v1.0"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isLoading}
                autoFocus
              />
            </div>

            <div className="archive-dialog-note-field grid gap-2">
              <Label htmlFor="archive-note">备注（可选）</Label>
              <Textarea
                id="archive-note"
                placeholder="添加一些描述信息..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={isLoading}
                rows={3}
              />
            </div>

            {error && (
              <div className="archive-dialog-error text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">
                {error}
              </div>
            )}
          </div>

          <DialogFooter className="archive-dialog-footer">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isLoading}
            >
              取消
            </Button>
            <Button type="submit" disabled={isLoading || !name.trim()}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  归档中...
                </>
              ) : (
                <>
                  <Archive className="mr-2 h-4 w-4" />
                  确认归档
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
