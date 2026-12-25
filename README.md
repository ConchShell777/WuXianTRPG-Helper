# 无限 TRPG 助手

完整解压后，在 Windows 下双击根目录的 TRPG典籍检索.exe。也可以在根目录运行 python launcher.py。请保留 books、htm 和网页资源的相对位置。

GitHub 仓库提供运行版。下列 tools 和 android 目录及开发命令仅适用于本地完整工程。

## 目录

- 根目录存放网页、运行数据、桌面启动器及其依赖 bookshelf.py、generate_index.py。
- books 和 htm 存放规则书与索引。
- tools 存放数据整理、索引生成、图鉴构建、测试、批次资料与桌面打包配置。
- android 存放 Android 应用源码及专用构建脚本。

## 开发

以下命令在项目根目录执行。浏览器测试需要 Playwright 和 Edge。

- 检查技法索引：node tools/build-abilities.cjs --check
- 测试图鉴：node --test tools/atlas.test.cjs tools/enhancement-preview.test.cjs
- 构建桌面启动器：pyinstaller tools/TRPG典籍检索.spec
- 构建安卓应用：python android/build.py
