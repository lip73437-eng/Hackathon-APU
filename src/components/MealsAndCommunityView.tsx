"use client";

import { type FormEvent, useState } from "react";
import {
  type MealMode,
  type PlatformRole,
  type PlatformState,
  blockUser,
  isUserRestricted,
  joinMealDeal,
  merchantConfirmDeal,
} from "@/lib/domain";
import type { ReportTargetDraft } from "./SafetyModals";
import { Badge, Button, Dialog, MetricCard, PageTitle, Panel } from "./ui";

export function MealsPage({
  platform,
  role,
  updatePlatform,
  onToast,
}: {
  platform: PlatformState;
  role: PlatformRole;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  onToast: (message: string) => void;
}) {
  const [mode, setMode] = useState<MealMode>("Group deals");
  const [showNeedModal, setShowNeedModal] = useState(false);
  const [titleInput, setTitleInput] = useState("");
  const [venueInput, setVenueInput] = useState("");
  const [timeInput, setTimeInput] = useState("12:30 MYT");
  const [pointInput, setPointInput] = useState("APU Block C Pickup Counter");
  const [splitInput, setSplitInput] = useState("Food paid separately; delivery fee split evenly");

  function handleJoinDeal(dealId: string) {
    updatePlatform((curr) => {
      const res = joinMealDeal(curr, dealId, curr.currentUserId);
      if (res.error) onToast(res.error);
      else onToast("Joined deal. Payment is handled outside AtoX.");
      return res.state;
    });
  }

  function handleCreatePlan(e: FormEvent) {
    e.preventDefault();
    const cleanTitle = titleInput.trim();
    if (!cleanTitle) return;
    updatePlatform((curr) => ({
      ...curr,
      mealPlans: [
        {
          id: `meal-${Date.now()}`,
          mode: mode === "Shared delivery" ? "Shared delivery" : "Dine together",
          title: cleanTitle,
          organizerId: curr.currentUserId,
          organizerName: curr.users[curr.currentUserId]?.name ?? "Demo Student",
          venueOrPlatform: venueInput.trim() || "Near APU Bukit Jalil",
          cutoffOrTimeKL: timeInput,
          meetingOrDropoffPoint: pointInput,
          deliveryFeeSource: mode === "Shared delivery" ? "user_estimate" : undefined,
          deliverySplitRule: splitInput,
          dietaryPreference: "Participant preference · Not verified",
          dietarySource: "Participant preference",
          partyTarget: 4,
          joinedUserIds: [curr.currentUserId],
          paymentNotice: "Payment handled outside AtoX",
          status: "Open",
          isSynthetic: false,
        },
        ...curr.mealPlans,
      ],
    }));
    setShowNeedModal(false);
    setTitleInput("");
    onToast(`${mode} request created.`);
  }

  const visiblePlans = platform.mealPlans.filter((p) => p.mode === mode);

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="STUDENT · CAMPUS DINING COORDINATION"
        title="Meal sharing"
        description="Coordinate merchant Group deals, Shared delivery, or Dine together plans. All deals stay Awaiting merchant confirmation once minimum portions are reached, and payment happens outside AtoX."
        action={
          mode !== "Group deals" ? (
            <Button onClick={() => setShowNeedModal(true)}>
              ＋ {mode === "Shared delivery" ? "Request to share delivery" : "Join meal / Post plan"}
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap gap-2">
        {(["Group deals", "Shared delivery", "Dine together"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setMode(tab)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
              mode === tab ? "bg-[#111318] text-white" : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {mode === "Group deals" ? (
        <div className="grid gap-5 md:grid-cols-2">
          {platform.mealDeals.map((deal) => {
            const joinedByMe = deal.participantUserIds.includes(platform.currentUserId);
            return (
              <Panel key={deal.id} className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Badge tone={deal.status === "Merchant confirmed" ? "green" : deal.status === "Awaiting merchant confirmation" ? "amber" : "blue"}>
                      {deal.status}
                    </Badge>
                    <h2 className="mt-2 text-lg font-semibold">{deal.title}</h2>
                    <p className="text-xs text-gray-600">{deal.merchantName} · {deal.description}</p>
                  </div>
                  <span className="text-lg font-semibold text-gray-950">RM {deal.pricePerPortion.toFixed(2)}</span>
                </div>
                <div className="grid gap-2 rounded-xl bg-[#f5f7fb] p-3 text-xs text-gray-700 sm:grid-cols-2">
                  <p><strong>Portions:</strong> {deal.joinedPortions} / {deal.minimumPortions} minimum</p>
                  <p><strong>Cutoff:</strong> {deal.cutoffTimeKL}</p>
                  <p><strong>Pickup:</strong> {deal.pickupWindow} @ {deal.pickupLocation}</p>
                  <p><strong>Dietary ({deal.dietarySource}):</strong> {deal.dietaryLabel}</p>
                </div>
                <p className="text-[11px] text-gray-600">{deal.belowMinimumPolicy} · <strong>{deal.paymentNotice}</strong></p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button
                    disabled={joinedByMe}
                    onClick={() => handleJoinDeal(deal.id)}
                  >
                    {joinedByMe ? "Joined deal" : "Join deal"}
                  </Button>
                  {role === "merchant" && deal.status === "Awaiting merchant confirmation" && (
                    <Button
                      variant="secondary"
                      onClick={() =>
                        updatePlatform((curr) => merchantConfirmDeal(curr, deal.id, role).state)
                      }
                    >
                      Confirm batch (Merchant)
                    </Button>
                  )}
                </div>
              </Panel>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {visiblePlans.map((plan) => {
            const joined = plan.joinedUserIds.includes(platform.currentUserId);
            return (
              <Panel key={plan.id} className="space-y-3 p-5 sm:p-6">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge tone="blue">{plan.mode}</Badge>
                    <h2 className="mt-2 text-base font-semibold">{plan.title}</h2>
                    <p className="text-xs text-gray-600">Organizer: {plan.organizerName} · {plan.venueOrPlatform}</p>
                  </div>
                  <Badge>{plan.joinedUserIds.length}/{plan.partyTarget}</Badge>
                </div>
                <div className="space-y-1 rounded-xl bg-[#f5f7fb] p-3 text-xs text-gray-700">
                  <p><strong>Time / Cutoff:</strong> {plan.cutoffOrTimeKL}</p>
                  <p><strong>Pickup / Meeting:</strong> {plan.meetingOrDropoffPoint}</p>
                  {plan.deliverySplitRule && <p><strong>Fee & split rule:</strong> {plan.deliverySplitRule}</p>}
                  {plan.dietaryPreference && (
                    <p><strong>Dietary ({plan.dietarySource}):</strong> {plan.dietaryPreference}</p>
                  )}
                  <p className="text-gray-500">{plan.paymentNotice}</p>
                </div>
                <div className="flex gap-2">
                  {!joined ? (
                    <Button
                      onClick={() => {
                        updatePlatform((curr) => ({
                          ...curr,
                          mealPlans: curr.mealPlans.map((p) =>
                            p.id === plan.id
                              ? { ...p, joinedUserIds: [...p.joinedUserIds, curr.currentUserId] }
                              : p
                          ),
                        }));
                        onToast(plan.mode === "Shared delivery" ? "Requested to share delivery." : "Joined meal plan.");
                      }}
                    >
                      {plan.mode === "Shared delivery" ? "Request to share delivery" : "Join meal"}
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        updatePlatform((curr) => ({
                          ...curr,
                          mealPlans: curr.mealPlans.map((p) =>
                            p.id === plan.id
                              ? {
                                  ...p,
                                  joinedUserIds: p.joinedUserIds.filter((id) => id !== curr.currentUserId),
                                }
                              : p
                          ),
                        }));
                        onToast("Left meal plan.");
                      }}
                    >
                      Leave
                    </Button>
                  )}
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      {showNeedModal && (
        <Dialog
          title={mode === "Shared delivery" ? "Request to share delivery" : "Create Dine together plan"}
          subtitle="Payment happens directly with the food app or venue — Payment handled outside AtoX."
          onClose={() => setShowNeedModal(false)}
        >
          <form onSubmit={handleCreatePlan} className="space-y-3 text-xs">
            <label className="block font-medium text-gray-700">Title
              <input required value={titleInput} onChange={(e) => setTitleInput(e.target.value)} placeholder="e.g. Sharing GrabFood delivery to Block C" className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
            </label>
            <label className="block font-medium text-gray-700">Restaurant or delivery platform
              <input required value={venueInput} onChange={(e) => setVenueInput(e.target.value)} placeholder="GrabFood / Aurora Place" className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="font-medium text-gray-700">Time / Cutoff (MYT)
                <input value={timeInput} onChange={(e) => setTimeInput(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
              </label>
              <label className="font-medium text-gray-700">Drop-off / Meeting point
                <input value={pointInput} onChange={(e) => setPointInput(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
              </label>
            </div>
            <label className="block font-medium text-gray-700">Split rule (meal vs delivery fee)
              <input value={splitInput} onChange={(e) => setSplitInput(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="quiet" onClick={() => setShowNeedModal(false)}>Cancel</Button>
              <Button type="submit">Post plan</Button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}

export function CommunityPage({
  platform,
  role,
  updatePlatform,
  onReport,
  onToast,
}: {
  platform: PlatformState;
  role: PlatformRole;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  onReport: (target: ReportTargetDraft) => void;
  onToast: (message: string) => void;
}) {
  const me = platform.users[platform.currentUserId];
  const [showComposer, setShowComposer] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<"Ride buddy" | "Second-hand" | "Events" | "Skills">("Events");

  const visiblePosts = platform.posts.filter((p) => {
    if (role === "traveler" && p.audience !== "travelers") return false;
    if (platform.hiddenPostIds.includes(p.id)) return false;
    if (me?.blockedUserIds.includes(p.authorId)) return false;
    return true;
  });

  function createPost(e: FormEvent) {
    e.preventDefault();
    if (isUserRestricted(me, "restrict_posting") || isUserRestricted(me, "suspend_account")) {
      onToast("Posting is currently restricted on this account.");
      return;
    }
    updatePlatform((curr) => ({
      ...curr,
      posts: [
        {
          id: `post-${Date.now()}`,
          category,
          audience: role === "traveler" ? "travelers" : "students",
          authorId: me.id,
          author: me.name,
          school: me.university,
          title: title.trim(),
          body: body.trim(),
          time: "Just now",
          replies: 0,
          isSynthetic: false,
        },
        ...curr.posts,
      ],
    }));
    setTitle("");
    setBody("");
    setShowComposer(false);
    onToast("Community post added.");
  }

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow={role === "traveler" ? "VISITOR · PUBLIC STORIES" : "STUDENT · CAMPUS COMMUNITY"}
        title="Community"
        description="Coordinate campus events, ride buddies, skills, and second-hand reuse. Reporting a post lets you hide it locally while reviewers inspect."
        action={<Button onClick={() => setShowComposer(true)}>＋ New post</Button>}
      />

      {visiblePosts.length === 0 ? (
        <Panel className="p-8 text-center text-sm text-gray-600">
          No community posts match your current filters (blocked accounts and hidden posts are filtered out).
        </Panel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visiblePosts.map((post) => {
            const saved = platform.savedPostIds.includes(post.id);
            return (
              <Panel key={post.id} className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge tone="blue">{post.category}</Badge>
                    <h2 className="mt-2 text-base font-semibold">{post.title}</h2>
                    <p className="text-xs text-gray-500">{post.author} · {post.school} · {post.time}</p>
                  </div>
                  {post.price && <Badge tone="green">{post.price}</Badge>}
                </div>
                <p className="text-sm leading-6 text-gray-700">{post.body}</p>
                <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-3 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      updatePlatform((curr) => ({
                        ...curr,
                        savedPostIds: saved
                          ? curr.savedPostIds.filter((id) => id !== post.id)
                          : [...curr.savedPostIds, post.id],
                      }))
                    }
                    className="font-semibold text-gray-800 hover:underline"
                  >
                    {saved ? "Saved ✓" : "Save"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updatePlatform((curr) => ({
                        ...curr,
                        hiddenPostIds: [...curr.hiddenPostIds, post.id],
                      }));
                      onToast("Post hidden from your feed (does not delete for everyone).");
                    }}
                    className="text-gray-600 hover:underline"
                  >
                    Hide for me
                  </button>
                  {post.authorId !== me.id && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onReport({
                            targetType: "post",
                            targetId: post.id,
                            targetUserId: post.authorId,
                            targetSummaryPublic: `Community post · ${post.title}`,
                          })
                        }
                        className="text-red-700 hover:underline"
                      >
                        Report
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updatePlatform((curr) => blockUser(curr, me.id, post.authorId));
                          onToast(`Blocked ${post.author}.`);
                        }}
                        className="text-gray-600 hover:underline"
                      >
                        Block author
                      </button>
                    </>
                  )}
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      {showComposer && (
        <Dialog title="New community post" onClose={() => setShowComposer(false)}>
          <form onSubmit={createPost} className="space-y-3 text-xs">
            <label className="block font-medium text-gray-700">Category
              <select value={category} onChange={(e) => setCategory(e.target.value as typeof category)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2">
                <option value="Ride buddy">Ride buddy</option>
                <option value="Events">Events</option>
                <option value="Second-hand">Second-hand</option>
                <option value="Skills">Skills</option>
              </select>
            </label>
            <label className="block font-medium text-gray-700">Title
              <input required value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
            </label>
            <label className="block font-medium text-gray-700">Details
              <textarea required rows={4} value={body} onChange={(e) => setBody(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 p-3" />
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="quiet" onClick={() => setShowComposer(false)}>Cancel</Button>
              <Button type="submit">Publish post</Button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}

export function MerchantPortalPage({
  platform,
  role,
  updatePlatform,
  onToast,
}: {
  platform: PlatformState;
  role: PlatformRole;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  onToast: (message: string) => void;
}) {
  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="MERCHANT DEMO · SHARED MEAL SOURCE"
        title="Merchant deal fulfillment"
        description="Reads the exact same Group deals dataset as students. Minimum threshold moves deals to Awaiting merchant confirmation; payment happens outside AtoX."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard
          label="Active group deals"
          value={String(platform.mealDeals.length)}
          detail="shared with student Meal sharing"
        />
        <MetricCard
          label="Awaiting confirmation"
          value={String(platform.mealDeals.filter((d) => d.status === "Awaiting merchant confirmation").length)}
          detail="reached minimum portions"
        />
        <MetricCard
          label="Settlement boundary"
          value="Outside AtoX"
          detail="no payment gateway connected"
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {platform.mealDeals.map((deal) => (
          <Panel key={deal.id} className="space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{deal.title}</h2>
              <Badge tone={deal.status === "Merchant confirmed" ? "green" : "amber"}>{deal.status}</Badge>
            </div>
            <p className="text-xs text-gray-600">
              {deal.joinedPortions}/{deal.minimumPortions} portions · Pickup: {deal.pickupWindow} @ {deal.pickupLocation}
            </p>
            <p className="text-xs text-gray-500">Dietary ({deal.dietarySource}): {deal.dietaryLabel}</p>
            <div className="flex gap-2">
              <Button
                disabled={deal.status === "Merchant confirmed"}
                onClick={() => {
                  const res = merchantConfirmDeal(platform, deal.id, role);
                  if (!res.ok) {
                    onToast(res.error ?? "Failed");
                    return;
                  }
                  updatePlatform((curr) => merchantConfirmDeal(curr, deal.id, role).state);
                  onToast("Merchant confirmed batch fulfillment.");
                }}
              >
                Confirm fulfillment
              </Button>
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
