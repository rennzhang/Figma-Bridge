import { useState, useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import { PreviewProvider, usePreview } from "@/context/PreviewContext";
import { MainLayout } from "@/components/layout/MainLayout";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { PropertiesPanel } from "@/components/layout/PropertiesPanel";
import { PreviewArea } from "@/components/features/PreviewArea";
import { LayerTree } from "@/components/features/LayerTree";
import { FileExplorer } from "@/components/features/FileExplorer";
import { SettingsView } from "@/components/features/SettingsView";
import { FilesView } from "@/components/features/FilesView";
import { VerificationWorkbench } from "@/components/features/VerificationWorkbench";
import { FullscreenPreview } from "@/components/features/FullscreenPreview";
import { SettingsSidebar } from "@/components/features/SettingsSidebar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ProjectSelector } from "@/components/features/ProjectSelector";
import { Archive } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ArchiveDialog } from "@/components/features/ArchiveDialog";
import { GlobalTaskBlocker } from "@/components/features/GlobalTaskBlocker";

import { useLocation, useNavigate, Outlet } from "react-router-dom";

function AppContent() {
  const { state, connected, selectedLayerId, setSelectedLayerId, refresh } =
    usePreview();
  const location = useLocation();
  const navigate = useNavigate();
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [files, setFiles] = useState<any[]>([]);

  // Determine current view from path
  const currentView = location.pathname.substring(1) || "layers";

  // Load files when switching views
  const [projectFiles, setProjectFiles] = useState<any[]>([]);
  const [selectedProjectFile, setSelectedProjectFile] = useState<string | null>(
    null
  );

  // Load files when switching views
  useEffect(() => {
    if (currentView === "html-preview") {
      fetch("/api/files")
        .then((res) => res.json())
        .then((data) => {
          setFiles(data);
          if (data.length > 0 && !selectedFile) {
            setSelectedFile(data[0].path);
          }
        })
        .catch((err) => console.error("Failed to load files", err));
    } else if (currentView === "react-preview") {
      fetch("/api/project-files")
        .then((res) => res.json())
        .then((data) => {
          const filtered = data.filter((f: any) =>
            f.path.includes("src/generated")
          );
          setProjectFiles(filtered);
          if (filtered.length > 0 && !selectedProjectFile) {
            // Try to select Page.tsx or PageRaw.tsx or the first one
            const preferred =
              filtered.find((f: any) => f.path.includes("Page.tsx"))?.path ||
              filtered.find((f: any) => f.path.includes("PageRaw.tsx"))?.path ||
              filtered[0].path;
            setSelectedProjectFile(preferred);
          }
        })
        .catch((err) => console.error("Failed to load project files", err));
    }
  }, [currentView]);

  // Search State
  const [searchQuery, setSearchQuery] = useState("");

  // Filtered Data
  const filteredNodes =
    state.ir?.nodes?.filter((node: any) =>
      node.name.toLowerCase().includes(searchQuery.toLowerCase())
    ) || [];

  const filteredFiles = files.filter((file: any) =>
    file.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredProjectFiles = projectFiles.filter((file) =>
    file.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const renderSidebar = (onCollapse: () => void) => {
    switch (currentView) {
      case "layers":
        return (
          <Sidebar
            title="图层"
            onCollapse={onCollapse}
            hideHeader
            headerContent={
              <Input
                placeholder="筛选..."
                className="h-8"
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            }
          >
            <LayerTree
              nodes={searchQuery ? filteredNodes : state.ir?.nodes || []}
              selectedId={selectedLayerId}
              onSelect={setSelectedLayerId}
            />
          </Sidebar>
        );
      case "react-compare":
        return (
          <Sidebar title="验证" onCollapse={onCollapse} hideHeader>
            <div className="p-4 text-sm text-col-muted-foreground bg-muted/20 m-2 rounded">
              <p>对比模式已激活</p>
              <p className="text-xs mt-1 text-muted-foreground">
                使用工具栏切换视图。
              </p>
            </div>
          </Sidebar>
        );
      case "settings":
        return (
          <Sidebar
            title="设置"
            onCollapse={onCollapse}
            hideHeader
          >
            <SettingsSidebar />
          </Sidebar>
        );
      default:
        return (
          <Sidebar title={currentView} onCollapse={onCollapse}>
            <div className="p-4">功能未实现</div>
          </Sidebar>
        );
    }
  };

  const renderContent = () => {
    if (currentView === "settings") {
      return <SettingsView />;
    }

    if (currentView === "react-compare") {
      return <VerificationWorkbench />;
    }

    if (currentView === "fullscreen") {
      return <FullscreenPreview />;
    }

    if (!connected) {
      return (
        <div className="flex h-full items-center justify-center bg-muted/20">
          <div className="text-center">
            <h2 className="text-lg font-semibold">
              正在连接...
            </h2>
            <p className="text-muted-foreground">
              请确保 Figma Bridge 服务器正在运行
            </p>
          </div>
        </div>
      );
    }

    return (
      <PreviewArea
        html={state.html}
        debugHtml={state.debugHtml}
        debugCss={state.debugCss}
        baseWidth={state.baseWidth}
        baseHeight={state.baseHeight}
        onRefresh={refresh}
        selectedLayerId={selectedLayerId}
      />
    );
  };

  const renderProperties = () => {
    if (currentView === "layers") {
      return <PropertiesPanel />;
    }
    return null;
  };

  const renderHeader = () => {
    const { archiveRefreshTrigger, setArchiveDialogOpen, refresh } = usePreview();

    if (currentView === "react-compare") {
      const actions = (
        <div className="flex items-center gap-2">
          {/* Project Selector - Portable */}
          <ProjectSelector
            refreshTrigger={archiveRefreshTrigger}
            onProjectLoad={async (id) => {
              const res = await fetch(`/api/archive/${id}/load`, {
                method: "POST",
              });
              if (res.ok) {
                refresh(); // This will trigger a global refresh via EventSource
              }
            }}
            onRefresh={refresh}
          />

          <div className="w-[1px] h-4 bg-border mx-1" />

          {/* Archive Button */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 px-3"
                onClick={() => setArchiveDialogOpen(true)}
              >
                <Archive className="h-4 w-4" />
                <span className="text-xs">归档项目</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>将当前工作区的优化结果归档到本地</TooltipContent>
          </Tooltip>
        </div>
      );
      return <Header title="统一验证工作台" actions={actions} />;
    }
    if (currentView === "layers") {
      return <Header title="原始图层预览" />;
    }
    if (currentView === "settings") {
      return <Header title="设置" />;
    }
    if (currentView === "fullscreen") {
      return <Header title="全屏预览控制台" />;
    }
    return <Header title={currentView} />;
  };

  const { archiveDialogOpen, setArchiveDialogOpen, triggerArchiveRefresh } = usePreview();

  return (
    <>
      <MainLayout
        renderSidebar={renderSidebar}
        content={renderContent()}
        properties={renderProperties()}
        header={renderHeader()}
        hideSidebar={currentView === "react-compare" || currentView === "fullscreen"}
      />
      <ArchiveDialog
        open={archiveDialogOpen}
        onOpenChange={setArchiveDialogOpen}
        onArchive={async (name, note) => {
          const res = await fetch("/api/archive", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, note }),
          });
          if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || "归档失败");
          }
          triggerArchiveRefresh();
        }}
      />
      <GlobalTaskBlocker />
    </>
  );
}

import { ThemeProvider } from "@/context/ThemeContext";
import { TooltipProvider } from "@/components/ui/tooltip";

export default function App() {
  return (
    <ThemeProvider>
      <PreviewProvider>
        <TooltipProvider>
          <Router>
            <Routes>
              <Route path="/" element={<Navigate to="/react-compare" replace />} />
              <Route path="/layers" element={<AppContent />} />
              <Route path="/react-compare" element={<AppContent />} />
              <Route path="/settings" element={<AppContent />} />
              <Route path="/fullscreen" element={<AppContent />} />
              <Route path="*" element={<Navigate to="/react-compare" replace />} />
            </Routes>
          </Router>
        </TooltipProvider>
      </PreviewProvider>
    </ThemeProvider>
  );
}
