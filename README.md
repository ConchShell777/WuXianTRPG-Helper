# 无限 TRPG 助手

完整解压后，在 Windows 下双击根目录的 TRPG典籍检索.exe。也可以在根目录运行 python launcher.py。请保留 books、htm 和网页资源的相对位置。

GitHub 仓库提供运行版。下列 tools 和 android 目录及开发命令仅适用于本地完整工程。

## 目录

- 根目录保留五个网页入口、桌面启动器、Python 启动与索引脚本，以及 RM2.8 的 index.json。
- favorites.json 是启动器保存的个人收藏，升级前建议备份。它不随仓库分发。
- assets/shared 存放共享收藏、移动端、规则书切换、术语和图标。
- assets/atlas 存放图鉴查询、解析和样式文件。
- assets/character 存放人物卡功能模块。
- assets/data 存放人物示例、能量池、本源图鉴数据和旧版 data.js。
- dist 存放本地打包产物，dist/checks 存放检查截图。
- books 和 htm 存放规则书与索引。
- tools 存放数据整理、索引生成、图鉴构建、测试、批次资料与桌面打包配置。
- android 存放 Android 应用源码及专用构建脚本。

## 开发

以下命令在项目根目录执行。浏览器测试需要 Playwright 和 Edge。

- 检查技法索引：node tools/build-abilities.cjs --check
- 测试图鉴：node --test tools/atlas.test.cjs tools/enhancement-preview.test.cjs
- 构建桌面启动器：pyinstaller tools/TRPG典籍检索.spec
- 构建安卓应用：python android/build.py

## 网页更新

首次请解压完整项目并运行新版 TRPG典籍检索.exe。在网页右上角点击 ↑ 即可从 GitHub main 分支检查并安装网页和内置资料更新。无需安装 Git。完成后保存当前编辑并刷新页面。

更新需要能访问 GitHub 且项目目录可写。本地改过的内置文件会被覆盖，请提前备份。收藏文件、自行导入的规则书和浏览器数据不参与更新。启动器本身需关闭后手动替换。
