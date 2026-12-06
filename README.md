# 电子明信片 Web App

一个基于 Next.js 16 和 Supabase 的电子明信片应用。用户无需登录即可创建云端草稿、上传照片、发布不可猜测的阅读链接，并查看对方是否打开过明信片。

## 本地启动

1. 安装依赖：

   ```bash
   pnpm install
   ```

2. 复制 `.env.example` 为 `.env.local`，填写 Supabase 项目配置：

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
   SUPABASE_SECRET_KEY=your-secret-key
   ```

   `SUPABASE_SECRET_KEY` 只允许在服务端使用，不能添加 `NEXT_PUBLIC_` 前缀。

3. 在 Supabase 项目中执行 `supabase/migrations` 下的迁移。

4. 启动开发服务器：

   ```bash
   pnpm dev
   ```

## 数据与访问模型

- 数据库表和图片 bucket 不向匿名浏览器开放。
- Next.js Route Handlers 使用服务端 Supabase secret key 访问数据。
- 创建草稿时会生成随机编辑令牌，令牌只保存在创建者浏览器的 `localStorage` 中，数据库仅保存 SHA-256 哈希。
- 发布后生成独立的随机公开 slug；阅读者只能通过该 slug 获取已发布内容。
- 图片保存在私有 `postcard-photos` bucket，通过短期签名 URL 展示。

无登录版本不提供跨设备编辑恢复。公开阅读链接可以跨设备访问；如果清理浏览器数据，创建者将失去该草稿的编辑凭证。

## 当前主要路由

- `/`：首页
- `/create`：创建、自动保存和发布明信片
- `/p/[slug]`：阅读已发布的明信片
- `/api/postcards/*`：服务端草稿、上传和发布接口
