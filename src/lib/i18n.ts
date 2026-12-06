import type { LanguageCode, ReportStatus } from "./domain";

export const TRANSLATIONS: Record<LanguageCode, Record<string, string>> = {
  en: {
    brandName: "AtoX Campus",
    brandTag: "STUDENT COORDINATION",
    navHome: "Home",
    navRides: "Ride groups",
    navMeals: "Meal sharing",
    navCommunity: "Community",
    navMessages: "Messages",
    navMe: "Me",
    navMerchant: "Home",
    navMerchantSettings: "Store settings",
    navReviewer: "Safety queue",
    heroBadge: "STUDENT COORDINATION · GRAB HANDOFF",
    heroTitle: "Find your people.",
    heroTitleAccent: "Share the journey.",
    heroSubtitle: "Meet fellow students, agree on your trip, then book together in Grab.",
    ctaFindBuddies: "Find ride buddies",
    ctaCreateGroup: "Create ride group",
    ctaPlanWithAi: "Plan with AI",
    searchBtn: "Find compatible groups",
    viewGroup: "View group",
    requestToJoinGroup: "Request to join group",
    viewPickupPoints: "View pickup points",
    upcomingPlans: "My upcoming plans",
    recommendedGroups: "Compatible groups",
    viewAllPlans: "View all plans",
    emptyPlans: "No active ride or meal plans yet. Find ride buddies or create a group to start.",
    stepFreeLabel: "Need step-free pickup info? (Optional)",
    stepFreeDisclaimer:
      "A step-free campus pickup bay does not guarantee a wheelchair-accessible vehicle. Confirm vehicle suitability directly in Grab.",
    bookingBoundary:
      "AtoX helps you coordinate with fellow passengers. Booking, fares, vehicle suitability and transport safety features are handled in Grab. AtoX is not affiliated with or endorsed by Grab.",
    status_submitted: "Submitted",
    status_reviewing: "Under review",
    status_awaiting_evidence: "More information needed",
    status_action_taken: "Violation found — action taken",
    status_insufficient_evidence: "Insufficient evidence",
    status_no_violation: "No violation found",
    status_withdrawn: "Withdrawn",
    reportSla: "We will review as soon as possible",
    reportSuccess: "Report submitted. Track updates in Me → My reports.",
    reportConsent:
      "I agree to share the selected messages and attachments with the review team and its AI-assisted review service for this report.",
  },
  zh: {
    brandName: "AtoX Campus",
    brandTag: "留学生同行协调",
    navHome: "首页 Home",
    navRides: "拼车群 Ride groups",
    navMeals: "拼饭 Meal sharing",
    navCommunity: "社区 Community",
    navMessages: "消息 Messages",
    navMe: "我的 Me",
    navMerchant: "商家首页",
    navMerchantSettings: "店铺设置",
    navReviewer: "安全审核队列",
    heroBadge: "同行协调 · GRAB 交接",
    heroTitle: "Find your people.",
    heroTitleAccent: "Share the journey.",
    heroSubtitle: "认识同校同学、先约定行程与分摊方式，再去 Grab 叫车出发。",
    ctaFindBuddies: "找同行伙伴 Find ride buddies",
    ctaCreateGroup: "创建拼车群 Create ride group",
    ctaPlanWithAi: "AI 填表 Plan with AI",
    searchBtn: "查找匹配群 Find compatible groups",
    viewGroup: "查看详情 View group",
    requestToJoinGroup: "申请加入拼车群 Request to join group",
    viewPickupPoints: "查看集合点 View pickup points",
    upcomingPlans: "我的近期行程计划 My upcoming plans",
    recommendedGroups: "可匹配拼车群 Compatible groups",
    viewAllPlans: "查看全部计划",
    emptyPlans: "暂无进行中的同行或拼饭计划，可先找同行伙伴或新建拼车群。",
    stepFreeLabel: "需要无台阶集合点辅助信息？（可选）",
    stepFreeDisclaimer:
      "无台阶校园集合点不等于轮椅适配车辆，请在 Grab 或服务方页面单独确认车辆类型。",
    bookingBoundary:
      "AtoX 仅帮助乘客寻找同行者与协调信息；叫车、车费、车辆适配及乘车安全功能均由 Grab 处理。AtoX 与 Grab 无关联或背书关系。",
    status_submitted: "已提交·待审核 (Submitted)",
    status_reviewing: "审核中 (Under review)",
    status_awaiting_evidence: "待补充证据 (More information needed)",
    status_action_taken: "举报成立·已处理 (Violation found — action taken)",
    status_insufficient_evidence: "证据不足·暂无法处理 (Insufficient evidence)",
    status_no_violation: "未发现违反社区规则 (No violation found)",
    status_withdrawn: "已撤回 (Withdrawn)",
    reportSla: "我们会尽快审核（We will review as soon as possible）",
    reportSuccess: "举报已提交，请在 Me → My reports 跟踪进度。",
    reportConsent:
      "我同意将选中的消息和附件提交给审核团队及其 AI 辅助审核服务用于本次举报核查。",
  },
};

export function tr(lang: LanguageCode, key: string): string {
  return TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en[key] ?? key;
}

export function formatReportStatusLabel(lang: LanguageCode, status: ReportStatus): string {
  return tr(lang, `status_${status}`);
}
