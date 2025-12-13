import React, { useEffect, useMemo, useState } from "react";
import { LiveProvider, LiveError, LivePreview } from "react-live";
import { transform } from "sucrase";

const TAILWIND_CDN = "https://cdn.tailwindcss.com";

function ensurePreviewStyles() {
  if (typeof document === "undefined") return;
  const head = document.head;

  if (!head.querySelector('script[data-bridge-tailwind-config]')) {
    const configScript = document.createElement("script");
    configScript.dataset.bridgeTailwindConfig = "true";
    configScript.innerHTML =
      "window.tailwind = window.tailwind || {}; window.tailwind.config = { corePlugins: { preflight: false } };";
    head.prepend(configScript);
  }

  if (!head.querySelector('script[data-bridge-tailwind]')) {
    const script = document.createElement("script");
    script.dataset.bridgeTailwind = "true";
    script.src = TAILWIND_CDN;
    script.async = true;
    head.appendChild(script);
  }

  if (!head.querySelector('link[data-bridge-preview-style]')) {
    const link = document.createElement("link");
    link.dataset.bridgePreviewStyle = "true";
    link.rel = "stylesheet";
    link.href = "/output/styles.css";
    head.appendChild(link);
  }
}

function normalizeAssetPaths(source: string) {
  return source
    .replace(/(['"])(?:\.\/)?(images|svgs)\//g, "$1/$2/")
    .replace(/url\((['"]?)(?:\.\/)?(images|svgs)\//g, "url($1/$2/");
}

interface LiveComponentPreviewProps {
  code: string;
  name: string;
}

export function LiveComponentPreview({
  code,
  name,
}: LiveComponentPreviewProps) {
  const [error, setError] = useState<string | null>(null);

  const transformedCode = useMemo(() => {
    try {
      const normalizedCode = normalizeAssetPaths(code);

      // 1. Remove imports (react-live provides React in scope)
      const noImports = normalizedCode.replace(
        /import\s+.*?from\s+['"].*?['"];?/g,
        ""
      );

      // 2. Remove export keywords
      const noExport = noImports
        .replace(/export\s+function/g, "function")
        .replace(/export\s+default\s+function/g, "function");

      // 3. Add render call (JSX) BEFORE transformation so sucrase converts it too
      const renderCall = `\nrender(<${name} className="w-full h-full relative" />);`;
      const codeWithRender = noExport + renderCall;

      // 4. Convert TSX to JS (including the render call)
      const jsCode = transform(codeWithRender, {
        transforms: ["typescript", "jsx"],
        production: true,
        filePath: `${name}.tsx`,
      }).code;

      return jsCode;
    } catch (e: any) {
      setError(String(e));
      return "";
    }
  }, [code, name]);

  useEffect(() => {
    ensurePreviewStyles();
  }, []);

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-4 text-destructive">
        <p className="font-bold">Transformation Error</p>
        <pre className="mt-2 w-full whitespace-pre-wrap rounded bg-muted/50 p-2 text-xs">
          {error}
        </pre>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background border rounded-lg overflow-hidden">
      <LiveProvider
        code={transformedCode}
        scope={{ React, useState }}
        noInline={true} // We execute multiple statements and call render() explicitly
      >
        <div className="flex-1 overflow-auto p-8 flex justify-center items-center bg-[url('/bg-grid.svg')]">
          <div className="border border-dashed border-muted-foreground/30 p-4 min-w-[300px] min-h-[200px] flex justify-center items-center bg-background shadow-sm rounded">
            <LivePreview />
          </div>
        </div>
        <div className="border-t bg-muted/20 max-h-[100px] overflow-auto">
          <LiveError className="text-xs text-destructive p-2 font-mono" />
        </div>
      </LiveProvider>
    </div>
  );
}
