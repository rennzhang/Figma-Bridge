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
import { DslSidebar, DslContent } from "@/components/features/DslView";
import { useTranslation } from "react-i18next";
import { FilesView } from "@/components/features/FilesView";
import { VerificationWorkbench } from "@/components/features/VerificationWorkbench";
import { SettingsSidebar } from "@/components/features/SettingsSidebar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

import { useLocation, useNavigate, Outlet } from "react-router-dom";

function AppContent() {
  const { state, connected, selectedLayerId, setSelectedLayerId } =
    usePreview();
  const location = useLocation();
  const navigate = useNavigate();
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [files, setFiles] = useState<any[]>([]);
  const { t } = useTranslation();

  // DSL State
  const [dslFiles, setDslFiles] = useState<string[]>([]);
  const [selectedDslFile, setSelectedDslFile] = useState<string | null>(null);
  const [loadingDsl, setLoadingDsl] = useState(false);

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
    } else if (currentView === "dsl") {
      setLoadingDsl(true);
      fetch("/api/dsl/files")
        .then((res) => res.json())
        .then((data: { name: string }[]) =>
          setDslFiles(data.map((d) => d.name))
        )
        .catch((err) => console.error("Failed to load DSL files", err))
        .finally(() => setLoadingDsl(false));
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

  const filteredDslFiles = dslFiles.filter((file) =>
    file.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredProjectFiles = projectFiles.filter((file) =>
    file.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const renderSidebar = (onCollapse: () => void) => {
    switch (currentView) {
      case "layers":
        return (
          <Sidebar
            title={t("translations.sidebar.layers")}
            onCollapse={onCollapse}
            hideHeader
            headerContent={
              <Input
                placeholder={t("translations.properties.filter")}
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
          <Sidebar title="Verification" onCollapse={onCollapse} hideHeader>
            <div className="p-4 text-sm text-col-muted-foreground bg-muted/20 m-2 rounded">
              <p>Compare Mode Active</p>
              <p className="text-xs mt-1 text-muted-foreground">
                Use the toolbar to switch views.
              </p>
            </div>
          </Sidebar>
        );
      case "dsl":
        return (
          <Sidebar
            title={t("translations.sidebar.dslFiles")}
            onCollapse={onCollapse}
            hideHeader
          >
            <DslSidebar
              files={searchQuery ? filteredDslFiles : dslFiles}
              selectedFile={selectedDslFile}
              onSelect={setSelectedDslFile}
              loading={loadingDsl}
            />
          </Sidebar>
        );
      case "settings":
        return (
          <Sidebar
            title={t("translations.sidebar.settings")}
            onCollapse={onCollapse}
            hideHeader
          >
            <SettingsSidebar />
          </Sidebar>
        );
      default:
        return (
          <Sidebar title={currentView} onCollapse={onCollapse}>
            <div className="p-4">{t("translations.app.notImplemented")}</div>
          </Sidebar>
        );
    }
  };

  const renderContent = () => {
    if (currentView === "settings") {
      return <SettingsView />;
    }

    if (currentView === "dsl") {
      return <DslContent selectedFile={selectedDslFile} />;
    }

    if (currentView === "react-compare") {
      return <VerificationWorkbench />;
    }

    if (!connected) {
      return (
        <div className="flex h-full items-center justify-center bg-muted/20">
          <div className="text-center">
            <h2 className="text-lg font-semibold">
              {t("translations.app.connecting")}
            </h2>
            <p className="text-muted-foreground">
              {t("translations.app.ensureServer")}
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
    if (currentView === "react-compare") {
      return <Header title="Unified Verification Workbench" />;
    }
    if (currentView === "layers") {
      return <Header title="原始图层预览" />;
    }
    if (currentView === "settings") {
      return <Header title="设置" />;
    }
    if (currentView === "dsl") {
      return <Header title="DSL 对比" />;
    }
    return <Header title={t(`translations.sidebar.${currentView}`)} />;
  };

  return (
    <MainLayout
      renderSidebar={renderSidebar}
      content={renderContent()}
      properties={renderProperties()}
      header={renderHeader()}
      hideSidebar={currentView === "react-compare"}
    />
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
              <Route path="/" element={<Navigate to="/layers" replace />} />
              <Route path="/layers" element={<AppContent />} />
              <Route path="/react-compare" element={<AppContent />} />
              <Route path="/dsl" element={<AppContent />} />
              <Route path="/settings" element={<AppContent />} />
              <Route path="*" element={<Navigate to="/layers" replace />} />
            </Routes>
          </Router>
        </TooltipProvider>
      </PreviewProvider>
    </ThemeProvider>
  );
}
