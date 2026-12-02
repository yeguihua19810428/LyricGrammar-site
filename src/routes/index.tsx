import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { previewPathPrefix } from "@/lib/preview-path-prefix";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "English is Fun" },
      {
        name: "description",
        content: "English is Fun 把用歌词学语法和词泡放在同一个网站里，两件工具分开使用。",
      },
    ],
  }),
  component: Hub,
});

function Hub() {
  const [cipaoHref, setCipaoHref] = useState("/cipao/index.html");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const prefix = previewPathPrefix(window.location.hostname, window.location.pathname) ?? "";
    if (params.get("editExplain") === "1") {
      window.location.replace(`${prefix}/grammar?editExplain=1`);
      return;
    }
    setCipaoHref(`${prefix}/cipao/index.html`);
  }, []);

  return (
    <main className="min-h-dvh bg-hub-bg text-hub-ink">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-5 py-10 sm:px-8 sm:py-16">
        <header className="max-w-xl">
          <p className="text-xs font-semibold tracking-widest text-hub-muted">ENGLISH IS FUN</p>
          <h1 className="mt-3 text-4xl font-semibold leading-tight sm:text-5xl">英语，分开学，也放在一起。</h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-hub-muted">
            一个网站，两件各自维护的工具。歌词语法还是原来的学生页。词泡是六级打飞机，进度记在这台浏览器里，不用登录。
          </p>
        </header>

        <div className="grid gap-4 md:grid-cols-2">
          <article className="flex flex-col justify-between gap-8 border border-hub-line bg-hub-card p-6 sm:p-8">
            <div>
              <p className="text-xs font-semibold tracking-widest text-hub-muted">01</p>
              <h2 className="mt-3 text-2xl font-semibold">用歌词学语法</h2>
              <p className="mt-3 max-w-sm text-base leading-relaxed text-hub-muted">
                听一句歌，看它为什么这么写。学生页、课件和登录都还在这条线上。
              </p>
              <p className="mt-6 text-lg leading-snug">
                <span className="italic">Count on me, like one, two, three</span>
              </p>
            </div>
            <Link
              to="/grammar"
              className="inline-flex min-h-11 items-center self-start text-base font-semibold text-hub-accent"
            >
              进入用歌词学语法
            </Link>
          </article>

          <article className="flex flex-col justify-between gap-8 border border-hub-line bg-cipao-bg p-6 text-hub-card sm:p-8">
            <div>
              <p className="text-xs font-semibold tracking-widest text-hub-line">02 · 词泡</p>
              <h2 className="mt-3 text-2xl font-semibold">打飞机记六级词</h2>
              <p className="mt-3 max-w-sm text-base leading-relaxed text-hub-line">
                底下是一种语言，飞过来的是另一种。对齐后再开火。名字和记忆都留在这台浏览器。
              </p>
              <p className="mt-6 text-3xl font-semibold leading-none tracking-tight">abandon</p>
              <p className="mt-2 text-base text-hub-line">放弃</p>
            </div>
            <a
              href={cipaoHref}
              className="inline-flex min-h-11 items-center self-start text-base font-semibold text-hub-card"
            >
              进入词泡
            </a>
          </article>
        </div>
      </div>
    </main>
  );
}
