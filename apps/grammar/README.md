# 用歌词学语法

English is Fun 里的语法子项目。学生页、课件和判题逻辑在这个文件夹。网站外壳（登录、`/api`）仍由仓库根的 TanStack Start 提供，因为学生页用的是同一套接口。

## 入口

- 网站：`/grammar`
- 一边试用一边改讲解：`/grammar?editExplain=1`
- 课件与玩家：`apps/grammar/`（数据在 `data/`，规则在 `utils/`）
- 学生页怎么拼出来：`src/server/offlinePackage.ts` 读这个文件夹里的课件

词泡不在这里。不要把游戏脚本或 `cet6-plane-v5` 接到语法登录上。
