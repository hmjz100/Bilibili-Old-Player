<div align="center">
<img width="90" src="bilibiliplayer/images/ploading.gif" style="background:white" alt="logo">

# Bilibili-Old Player (Classic)
### 经典焕新生
[哔哩哔哩弹幕网](//www.bilibili.com) 于 2019 年 12 月 09 日弃用的经典播放器。  
年旧失修，残破不堪。为了便于长期维护，使用 `TypeScript` 进行了重构。
</div>

## 说明  
基于 [`video.min.js`](//static.hdslb.com/js/video.min.js)、[`bilibiliPlayer.min.js`](//static.hdslb.com/player/js/bilibiliPlayer.min.js) 等原文件，参考 [`jsc-player(2.x)`](//s1.hdslb.com/bfs/static/player/main/video.js) 和 [`bpx-player(3.x)`](https://s1.hdslb.com/bfs/static/player/main/core.js) 系列，擅自揣测了各被混淆的类、方法、属性名……改写为了 ts 代码并补充了类型声明，还移植了一些新功能。

## 功能 TODO
- [x] protobuf 弹幕
- [x] 实时弹幕
- [x] 杜比视界
- [x] 杜比全景声
- [x] HiRes
- [x] AV1
- [x] 互动视频
- [x] 全景视频
- [x] 普权弹幕换行
- [x] 高能进度条
- [x] 智能防挡弹幕
- [x] 互动弹幕
- [x] 弹幕等级屏蔽
- [x] 硬核会员模式
- [x] 视频音效调节
- [x] 视频色彩调整
- [x] CC 字幕
- [x] DRM
- [x] 视频看点
- [x] 反查弹幕发送者
- [x] 代码弹幕
- [x] AI 字幕标识
- [x] `智能修复` 画质
- [x] 大会员专属弹幕（发送与呈现，样式为渐变彩色边框，也可设置呈现为普通弹幕）
- [x] 彩蛋弹幕（常见于影视，也可设置呈现为普通弹幕）
- [x] 活动页侧边弹幕列表（宽屏模式时）
- [x] 嵌入模式 “在哔哩哔哩打开” 按钮（可快速打开原视频页面）

## 食用方法
### 一般用法

1. 将 `dist` 目录下生成的文件（包括 CSS）导入页面。  
2. 添加一个 id 为 `bofqi` 的 div 节点作为播放器容器。
3. 通过全局的 `EmbedPlayer` 方法启动播放器。

> 注意：`dist` 产物**不包含 jQuery**（播放器假定宿主持有全局 `$`），宿主页面需要自行引入 jQuery，否则播放器初始化会直接抛错。

### 在线演示
<https://hmjz100.github.io/Bilibili-Old-Player/>

直接输入 `mp4`、`flv` 等视频链接即可在线播放；也可以直接选择本地文件播放。  
在线播放需要目标服务器允许跨域（CORS），否则播放器将无法取到视频流；  
演示页源码在本仓库 `public/` 目录，产物会内置 jQuery。  
部署方式：工作流编译完成后会自动将 `public/` 推送到独立的 `gh-pages` 分支，GitHub Pages 从该分支对外展示。

### Bilibili-Old
使用基于本项目的 [Bilibili-Old](https://github.com/hmjz100/Bilibili-Old) 扩展或用户脚本。  
开发者可将本项目 `dist` 目录下的生成文件复制到 [Bilibili-Old](https://github.com/hmjz100/Bilibili-Old) 项目的 `extension/player` 目录下  
然后执行 [Bilibili-Old](https://github.com/hmjz100/Bilibili-Old) 项目的编译命令生成对应的扩展或用户脚本即可进行测试。

也可使用操作系统提供的符号链接功能将本项目的 `dist` 目录链接到 [Bilibili-Old](https://github.com/hmjz100/Bilibili-Old) 项目的 `extension/player` 目录  
此方法能够直接将本项目编译的文件输出到 [Bilibili-Old](https://github.com/hmjz100/Bilibili-Old) 项目，免去复制步骤。  

如果使用 Windows 操作系统并且两个项目的文件夹都位于同一目录中，那么就可以使用**管理员**命令提示符输入下方的命令来创建符号链接了。
```
mklink /D dist ..\Bilibili-Old\extension\player
```
*如果提示`当文件已存在时，无法创建该文件。`，请先删除 `dist` 目录后操作。*

## 特别鸣谢
- [MotooriKashin](//github.com/MotooriKashin) - 原项目的作者，感谢他的工作。
- [Bilibili](//www.bilibili.com) - 始乱之，终弃之。感谢曾经开发了这个播放器。
- [esbuild](//esbuild.github.io/) - 人生苦短，何苦 webpack！希望能支持打包 CSS 进 JS 文件！

## License
[MIT](LICENSE)

## 其他版本
- 2017\~2018 bilibili-player HTML5 Player Beta
  - (`0.11.10-a0fd2c52`, `2018-12-25T08:24:45.903Z`) https://static.hdslb.com/player/js/bilibiliPlayer.beta.min.js
- 2016\~2019 bilibili-player HTML5 Player
  - (`0.11.21-8c739d8a`, `2019-10-30T07:57:34.584Z`) https://static.hdslb.com/player/js/bilibiliPlayer.min.js
- 2018\~2022 jsc-player HTML5 Player
  - (`2.89.0-f5ff168e`, `2022-12-15T08:46:31.527Z`) https://s1.hdslb.com/bfs/static/player/main/video.js
- 2022\~至今 bpx-player NanoPlayer
  - (latest) https://s1.hdslb.com/bfs/static/player/main/core.js
  - (`4.10.5-rc.5717.0-ba29f2a7`, `2026-09-22T15:30:58+08:00`) https://s1.hdslb.com/bfs/static/player/main/core.92ef0ecc.js
  - (`4.9.28-rc.4579.0-83ad0c0c`, `2026-06-16T16:58:30+08:00`) https://s1.hdslb.com/bfs/static/player/main/core.b237bb82.js
  - (`4.8.41-rc.8542.0-31f82a5f`, `2024-11-04T16:23:20+08:00`) https://s1.hdslb.com/bfs/static/player/main/core.7b23e544.js
  - (`4.8.49-rc.8263.0-290e07ff`, `2024-10-16T10:26:15+08:00`) https://s1.hdslb.com/bfs/static/player/main/core.6dcbfdb4.js