# AtoX Campus

[English](./README.md) | **简体中文**

面向 **ATOX × TAMAPUSC 马来西亚 AI 黑客松**的校园出行与社区原型，优先适配桌面端，聚焦**智慧出行与校园生活**。项目将校园拼车匹配、共享用餐、学生社区动态、消息，以及商家、旅行者和审核员的角色工作台整合到同一个界面中。

## 查看作品

**[打开在线演示](https://atox-hackathon-app.vercel.app/)** · [产品案例](./docs/PRODUCT_CASE_STUDY.md) · [核心业务逻辑](./src/lib/domain.ts)

**技术栈：** Next.js · React · TypeScript · Tailwind CSS · Gemini SDK · Zod · Appwrite

### 三分钟体验路线

1. 以学生身份打开 **Campus rides（校园拼车）**，查看路线、时间、人数和行李条件匹配。
2. 了解加入申请与小组约定流程：加入同行小组与完成交通预订是不同的状态。
3. 切换演示角色，查看商家和审核员工作台，以及模拟数据和未接入服务的提示。

### 产品与技术亮点

- **聚焦协调问题：** 帮助学生寻找同行伙伴、确认行程约定，再跳转至 Grab。
- **明确流程状态：** 在业务逻辑中表达加入申请、约定变更后的重新确认、商家确认及审核申诉。
- **AI 能力边界可见：** 请求校验、结构化响应，以及实时 AI 不可用时明确标注的规则回退。
- **可查阅的实现证据：** [业务测试](./tests/domain.test.ts) 覆盖匹配条件、人数限制、重复请求、约定变更和审核权限。

本项目是黑客松原型，未宣称已取得生产环境用户规模、转化提升或实际运营成果。

## 本地运行

```powershell
npm.cmd install
npm.cmd run dev
```

打开 `http://localhost:3000`。检查代码规范与生产构建：

```powershell
npm.cmd run lint
npm.cmd run build
```

## 演示与集成状态

通过角色切换器可以进入**学生**、**商家**、**旅行者**和**审核员**演示工作台。示例行程、帖子、聊天、用餐批次和个人资料修改保存在当前浏览器的 `localStorage` 中，不会在不同用户或设备之间共享。界面会明确标注示例记录和尚未接入的服务。

| 功能 | 当前行为 |
| --- | --- |
| 校园拼车 | 按日期、时间、人数和行李筛选示例行程，并提交演示加入申请。无障碍、班车和地图信息仅用于演示。 |
| 共享用餐 | 浏览示例批次、加入小组，并查看商家订单操作演示。 |
| 校园与旅行动态 | 学生帖子与旅行者帖子按受众区分。 |
| 商家工作台 | 编辑当前浏览器内的店铺资料、管理示例用餐批次并确认演示订单。 |
| 旅行者工作台 | 浏览示例信息，并通过 AI 接口生成行程草稿。 |
| 审核员工作台 | 在本地审核模拟案例，不执行真实内容审核或账号限制。 |
| 学生登录 | 提供 Appwrite 邮箱一次性验证码辅助功能；成功验证需要配置 Appwrite 项目及允许的学生邮箱域名。 |

尚未接入实时交通数据、地图、班车运营、跨用户共享数据存储、商家认证、支付、真实审核执行及预订服务。

## 环境变量

未配置 Gemini API 密钥时，应用以演示模式运行。仅在启用相应集成时配置 `.env.local`。

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `GEMINI_API_KEY` | 未设置 | `/api/analyze` 使用的服务端密钥，请勿提交到版本控制。 |
| `GEMINI_MODEL` | `gemini-4-hydrogen` | 服务端分析接口使用的 Gemini 模型。 |
| `DEMO_MODE` | 缺少密钥时为 `true` | 设为 `true` 时强制返回本地快照响应。 |
| `NEXT_PUBLIC_APPWRITE_ENDPOINT` | Appwrite 新加坡端点 | 学生邮箱验证码使用的 Appwrite 端点。 |
| `NEXT_PUBLIC_APPWRITE_PROJECT_ID` | `src/lib/appwrite.ts` 中的项目 ID | 学生验证使用的 Appwrite 项目。部署时请配置自己的项目。 |
| `NEXT_PUBLIC_APPWRITE_DATABASE_ID` | `atox_db` | 存放学生资料表的 Appwrite 数据库。 |
| `NEXT_PUBLIC_APPWRITE_USERS_TABLE_ID` | `users` | 存放学生资料的 Appwrite 表。 |
| `NEXT_PUBLIC_ALLOWED_STUDENT_DOMAINS` | `.edu.my,.edu` | 允许的学生邮箱域名后缀，以逗号分隔。 |

## 主要实现

- `src/app/page.tsx`：渲染平台应用。
- `src/components/PlatformApp.tsx`：角色工作台及交互式演示流程。
- `src/lib/platform.ts`：平台类型及模拟初始数据。
- `src/app/api/analyze/route.ts`：经过校验的 `GET` 状态探测与 `POST` 分析接口。
- `src/lib/gemini.ts` 和 `src/lib/rules.ts`：Gemini 集成、演示快照回退与确定性校验。
- `src/lib/appwrite.ts`：学生邮箱验证码及资料辅助功能。
