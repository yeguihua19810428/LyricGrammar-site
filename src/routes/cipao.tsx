import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { previewPathPrefix } from "@/lib/preview-path-prefix";

export const Route = createFileRoute("/cipao")({
  head: () => ({
    meta: [
      { title: "词泡 · English is Fun" },
      {
        name: "description",
        content: "词泡：用六级核心词打飞机。进度按名字记在这台浏览器里，不经过网站登录。",
      },
    ],
  }),
  component: CipaoEntry,
});

function CipaoEntry() {
  useEffect(() => {
    const prefix = previewPathPrefix(window.location.hostname, window.location.pathname) ?? "";
    window.location.replace(`${prefix}/cipao/index.html`);
  }, []);

  return (
    <main className="grid min-h-dvh place-items-center bg-cipao-bg px-6 text-hub-card">
      <p className="text-sm">正在打开词泡</p>
    </main>
  );
}
