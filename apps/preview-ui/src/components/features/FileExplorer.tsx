import { FileCode, FileJson, FileType } from "lucide-react";
import { cn } from "@/lib/utils";

interface FileEntry {
  name: string;
  path: string;
  type: string;
}

interface FileExplorerProps {
  files: FileEntry[];
  selectedFile: string | null;
  onSelect: (path: string) => void;
}

function getFileIcon(name: string) {
  if (name.endsWith(".html"))
    return <FileCode className="h-4 w-4 text-orange-500" />;
  if (name.endsWith(".css"))
    return <FileType className="h-4 w-4 text-blue-500" />;
  if (name.endsWith(".json"))
    return <FileJson className="h-4 w-4 text-yellow-500" />;
  return <FileCode className="h-4 w-4" />;
}

import { useTranslation } from "react-i18next";

export function FileExplorer({
  files,
  selectedFile,
  onSelect,
}: FileExplorerProps) {
  const { t } = useTranslation();

  if (!files || files.length === 0) {
    return (
      <div className="p-4 text-sm text-muted-foreground text-center">
        {t("translations.files.noFiles")}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      {files.map((file) => (
        <div
          key={file.path}
          className={cn(
            "flex items-center gap-2 px-3 py-2 text-sm rounded-md cursor-pointer hover:bg-accent/50",
            selectedFile === file.path && "bg-accent text-accent-foreground"
          )}
          onClick={() => onSelect(file.path)}
        >
          {getFileIcon(file.name)}
          <span className="truncate">{file.name}</span>
        </div>
      ))}
    </div>
  );
}
