# HoloLab 团队协作指南

用同一份私有仓库协作。每个人用自己的 GitHub 账号和本地工作目录，按任务开分支，完成后向 `main` 提交合并请求（Pull Request，简称 PR）。

## 第一次加入

1. 私下把 GitHub 用户名或邮箱发给仓库负责人。收到邀请后，用自己的账号接受。普通仓库链接不授予权限，邀请邮件也请勿转发。
2. 登录 GitHub 后，确认可以打开 [HoloLab](https://github.com/HaoYuanxinn/HoloLab)。已有仓库副本的同学直接进入自己的仓库根目录。
3. 首次下载源码时执行下面的命令。下载 Release 的单页适合体验程序，参与开发请使用 Git 克隆。

```sh
git clone https://github.com/HaoYuanxinn/HoloLab.git
cd HoloLab
```

## 一项任务，一个分支

从 [Issues](https://github.com/HaoYuanxinn/HoloLab/issues) 认领工作，写清准备修改的模块和验证方法。当前三项任务分别是 [测绘实物光路](https://github.com/HaoYuanxinn/HoloLab/issues/1)、[校准光路和材料](https://github.com/HaoYuanxinn/HoloLab/issues/2)、[独立验证预测](https://github.com/HaoYuanxinn/HoloLab/issues/3)。

开始前运行 `git status`，确认上一个任务的改动已妥善保存。下面用补充实测坐标说明举例，分支名按实际任务替换。

```sh
git switch main
git pull --ff-only origin main
git switch -c docs/1-pose-guide
```

编辑后只暂存本次修改的文件。以下示例假设改动了 v3 使用说明。

```sh
git add -- HoloLab_v3/README.md
git diff --cached
git commit -m "补充实测坐标的单位与光心换算说明"
git push -u origin HEAD
```

打开 [新建 PR](https://github.com/HaoYuanxinn/HoloLab/compare)，目标选 `main`，来源选刚推送的分支。填写关联任务、变更内容和验证结果。后续修改继续在同一分支提交和推送。建议由另一名队友复核后合并，合并后所有人按上面的同步步骤获取最新版本。

## 两个人同时改了代码

- 在各自的任务分支提交好当前工作后，运行 `git fetch origin`，再运行 `git merge origin/main` 同步主分支。若多人共用一个任务分支，先协调并同步该远端分支，避免覆盖队友提交。
- 如果源码有冲突，先逐项核对两边改动并解决。离线单页 `HoloLab_v3/HoloLab.html` 由源码生成，合并时先处理 JS、CSS 和 `index.html`，再运行 `python HoloLab_v3/build.py` 重建。无需手工拼接单页。
- 用 `git status` 查看剩余冲突，逐个暂存已解决的文件，重新测试，确认差异后完成合并并推送。遇到分支分叉时保留双方提交，避免强制推送。

## 提交前检查

- 当前开发目录为 `HoloLab_v3/`，调试入口为 `index.html`。改动打包源码时请同时提交重建的单页。v1、v2 保留作历史基线。
- 按 [验证说明](../README.md#开发与验证) 运行相关测试。涉及 v3 或工作流的 PR 会触发核心检查。浏览器交互另做本地验证，纯文档 PR 可记录链接检查结果。
- 原始测量数据、个人 `.hololab.json`、商业计划书和凭据留在本机。共享复现步骤时使用合成数据或已确认可共享的样例。仓库采用文件白名单，新文件缺失时用 `git check-ignore -v 文件路径` 检查。
- 影响实验能力的修改同步更新[开发进度](../开发进度.md)，写清变化、当前能力、验证范围和下一步计划。仅在重要能力通过验证后由团队统一打标签、发版本。
