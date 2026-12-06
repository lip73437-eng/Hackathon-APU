# AtoX Campus

**English** | [简体中文](./README.zh-CN.md)

A desktop-first campus mobility and community prototype for the **ATOX × TAMAPUSC Malaysia AI Hackathon**, focused on **Smart Mobility & Campus Life**. It brings campus ride matching, meal sharing, a student community feed, messaging, and role-based merchant, traveler, and reviewer workspaces into one interface.

## Run locally

```powershell
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:3000`. To check the production build and lint:

```powershell
npm.cmd run lint
npm.cmd run build
```

## Demo and integrations

The role switcher opens **student**, **merchant**, **traveler**, and **reviewer** demo workspaces. Sample rides, posts, chats, meal batches, and profile edits are stored in this browser's `localStorage`; they are not shared across users or devices. The UI labels sample records and unavailable integrations explicitly.

| Capability | Current behavior |
| --- | --- |
| Campus rides | Filter sample rides by date, time, capacity, and luggage; submit demo join requests. Accessibility and shuttle/map information is illustrative. |
| Meal sharing | Explore sample batches, join a group, and view demo merchant order actions. |
| Campus and travel feeds | Student and traveler posts are separated by audience. |
| Merchant workspace | Edit a browser-local store profile, manage sample meal batches, and confirm demo orders. |
| Traveler workspace | Explore sample listings and draft an itinerary with the AI endpoint. |
| Reviewer workspace | Review synthetic cases locally; no real moderation or account restrictions are enforced. |
| Student sign-in | Appwrite email OTP helpers are available; successful verification requires a configured Appwrite project and allowed student email domain. |

Live transit data, maps, shuttle operations, shared persistence, merchant verification, payments, real moderation enforcement, and booking are not connected.

## Environment variables

The app runs in demo mode without a Gemini API key. Configure `.env.local` only when enabling the corresponding integration.

| Variable | Default | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Unset | Server-side key used by `/api/analyze`; keep it out of source control. |
| `GEMINI_MODEL` | `gemini-4-hydrogen` | Gemini model used by the server analysis endpoint. |
| `DEMO_MODE` | `true` when the key is absent | Forces local snapshot responses when set to `true`. |
| `NEXT_PUBLIC_APPWRITE_ENDPOINT` | Appwrite Singapore endpoint | Appwrite endpoint for student email OTP. |
| `NEXT_PUBLIC_APPWRITE_PROJECT_ID` | Project ID from `src/lib/appwrite.ts` | Appwrite project used by student verification. Configure your own project for deployment. |
| `NEXT_PUBLIC_APPWRITE_DATABASE_ID` | `atox_db` | Appwrite database for the student profile table. |
| `NEXT_PUBLIC_APPWRITE_USERS_TABLE_ID` | `users` | Appwrite table for student profiles. |
| `NEXT_PUBLIC_ALLOWED_STUDENT_DOMAINS` | `.edu.my,.edu` | Comma-separated allowed student email domain suffixes. |

## Main implementation

- `src/app/page.tsx`: Renders the platform application.
- `src/components/PlatformApp.tsx`: Role workspaces and interactive demo flows.
- `src/lib/platform.ts`: Platform types and synthetic initial data.
- `src/app/api/analyze/route.ts`: Validated `GET` status probe and `POST` analysis endpoint.
- `src/lib/gemini.ts` and `src/lib/rules.ts`: Gemini integration, demo snapshot fallback, and deterministic validation.
- `src/lib/appwrite.ts`: Student email OTP and profile helpers.
