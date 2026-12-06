"use client";

import { type FormEvent, useState } from "react";
import {
  CAMPUS_LOCATIONS,
  OFFICIAL_GRAB_ENTRY_URL,
  type FareSource,
  type PlatformState,
  type RideGroup,
  cancelGroupInAtoX,
  computePerPersonEstimate,
  confirmParticipantAgreement,
  formatKLDate,
  formatKLTime,
  getConfirmedPeopleCount,
  getOpenGroupPlaces,
  isPastDepartureKL,
  markGrabBookingReported,
  matchRideGroups,
  normalizePlaceKey,
  requestToJoinGroup,
  respondToJoinRequest,
  toUtcIsoKL,
  transferCoordinatorOrLeave,
  updateGroupTerms,
  validateGrabUrl,
} from "@/lib/domain";
import { tr } from "@/lib/i18n";
import type { TripDraft } from "@/lib/rules";
import type { ReportTargetDraft } from "./SafetyModals";
import { Badge, Button, Detail, Dialog, PageTitle, Panel } from "./ui";

export function RideGroupsView({
  platform,
  initialDraft,
  clearInitialDraft,
  updatePlatform,
  onOpenAi,
  onOpenChat,
  onReport,
  onToast,
}: {
  platform: PlatformState;
  initialDraft: TripDraft | null;
  clearInitialDraft: () => void;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  onOpenAi: () => void;
  onOpenChat: (groupId: string) => void;
  onReport: (target: ReportTargetDraft) => void;
  onToast: (message: string) => void;
}) {
  const me = platform.users[platform.currentUserId];
  const [pickupPoint, setPickupPoint] = useState(
    initialDraft?.pickup_point || "APU Block C Pickup Bay"
  );
  const [destination, setDestination] = useState(
    initialDraft?.destination || "Bukit Jalil LRT"
  );
  const defaultTomorrow = platform.rideGroups[0]?.departureDate || "2026-12-07";
  const [departureMode, setDepartureMode] = useState<"now" | "plan_ahead">("plan_ahead");
  const [departureDate, setDepartureDate] = useState(
    () => initialDraft?.departure_date || defaultTomorrow
  );
  const [preferredTime, setPreferredTime] = useState(initialDraft?.preferred_time || "18:00");
  const [windowMinutes, setWindowMinutes] = useState(initialDraft?.time_window ?? 20);
  const [partySize, setPartySize] = useState(initialDraft?.party_size ?? 1);
  const [smallBags] = useState(initialDraft?.small_bags ?? 1);
  const [largeBags, setLargeBags] = useState(initialDraft?.large_bags ?? 0);
  const [allowDifferentStops, setAllowDifferentStops] = useState(
    initialDraft?.route_flexibility === "open_to_different_stops"
  );
  const [accessibilityNeeded, setAccessibilityNeeded] = useState(
    initialDraft?.accessibility_needs ?? platform.accessibilityRequired
  );

  const [selectedGroupId, setSelectedGroupId] = useState(platform.rideGroups[0]?.id ?? "");
  const [showPickupModal, setShowPickupModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [grabInviteInput, setGrabInviteInput] = useState("");
  const [parentShareLink, setParentShareLink] = useState<{ token: string; summary: string; expiresAt: string } | null>(null);

  // Sync incoming AI draft into search bar once
  if (initialDraft) {
    if (initialDraft.pickup_point && initialDraft.pickup_point !== pickupPoint) {
      setPickupPoint(initialDraft.pickup_point);
    }
    if (initialDraft.destination && initialDraft.destination !== destination) {
      setDestination(initialDraft.destination);
    }
    if (initialDraft.departure_date && initialDraft.departure_date !== departureDate) {
      setDepartureDate(initialDraft.departure_date);
    }
    if (initialDraft.preferred_time && initialDraft.preferred_time !== preferredTime) {
      setPreferredTime(initialDraft.preferred_time);
    }
    clearInitialDraft();
  }

  const effectiveTime = departureMode === "now" ? formatKLTime() : preferredTime;
  const effectiveDate = departureMode === "now" ? formatKLDate() : departureDate;
  const effectiveWindow = departureMode === "now" ? 30 : windowMinutes;

  const matchResult = matchRideGroups(
    platform.rideGroups,
    {
      pickupPoint,
      destination,
      departureDate: effectiveDate,
      preferredTime: effectiveTime,
      windowMinutes: effectiveWindow,
      departureMode,
      partySize,
      smallBags,
      largeBags,
      allowDifferentStops,
      accessibilityNeeded,
    },
    me,
    platform.users
  );

  const myAndAllGroups = platform.rideGroups;
  const selectedGroup =
    myAndAllGroups.find((g) => g.id === selectedGroupId) ??
    matchResult.sameRouteMatches[0]?.group ??
    matchResult.flexibleRouteCandidates[0]?.group ??
    myAndAllGroups[0];

  const isOrganizer = selectedGroup?.organizerId === me.id;
  const isParticipant = selectedGroup?.participants.some((p) => p.userId === me.id);
  const myJoinRequest = selectedGroup?.joinRequests.find(
    (r) => r.requesterId === me.id && (r.status === "pending" || r.status === "accepted")
  );
  const myParticipantRecord = selectedGroup?.participants.find((p) => p.userId === me.id);

  // Create Ride Group Form state
  const [cOriginArea, setCOriginArea] = useState("Block C · Level 9");
  const [cPickup, setCPickup] = useState("APU Block C Pickup Bay");
  const [cDest, setCDest] = useState("Bukit Jalil LRT");
  const [cDate, setCDate] = useState(() => defaultTomorrow);
  const [cTime, setCTime] = useState("18:05");
  const [cWindow, setCWindow] = useState(15);
  const [cMyCount, setCMyCount] = useState(1);
  const [cTotalTarget, setCTotalTarget] = useState(4);
  const [cSmallBags, setCSmallBags] = useState(1);
  const [cLargeBags, setCLargeBags] = useState(0);
  const [cDiffStops, setCDiffStops] = useState(false);
  const [cMaxExtra, setCMaxExtra] = useState(10);
  const [cLang, setCLang] = useState("English / 简体中文");
  const [cAccessNeed, setCAccessNeed] = useState(false);
  const [cFareAmount, setCFareAmount] = useState("");
  const [cFareSource, setCFareSource] = useState<FareSource>("unknown");
  const [cSplitMethod, setCSplitMethod] = useState("Even split across confirmed participants");

  // Edit Terms Form state
  const [editTime, setEditTime] = useState(selectedGroup?.preferredTime ?? "18:05");
  const [editTarget, setEditTarget] = useState(selectedGroup?.partyTarget ?? 4);
  const [editFare, setEditFare] = useState(
    selectedGroup?.fare.amount !== null && selectedGroup?.fare.amount !== undefined
      ? String(selectedGroup.fare.amount)
      : ""
  );
  const [editSummary, setEditSummary] = useState("Adjusted pickup timing / cost estimate");

  function handleCreateGroup(event: FormEvent) {
    event.preventDefault();
    if (isPastDepartureKL(cDate, cTime)) {
      onToast("Cannot create a ride group in the past (Asia/Kuala_Lumpur).");
      return;
    }
    if (cTotalTarget < cMyCount) {
      onToast("Target total people must be at least your own party size.");
      return;
    }
    const id = `grp-${Date.now()}`;
    const chatId = `chat-${Date.now()}`;
    const ts = new Date().toISOString();
    const parsedFare = cFareAmount.trim() ? Number(cFareAmount) : null;
    const newGroup: RideGroup = {
      id,
      title: `${cPickup.replace(" Pickup Bay", "")} → ${cDest}`,
      organizerId: me.id,
      organizerName: me.name,
      organizerEmailVerified: me.emailVerified,
      organizerUniversity: me.university,
      originArea: cOriginArea.trim() || "APU Campus",
      pickupPointId: normalizePlaceKey(cPickup),
      pickupPointName: cPickup,
      destinationId: normalizePlaceKey(cDest),
      destinationName: cDest,
      departureDate: cDate,
      preferredTime: cTime,
      windowMinutesBefore: cWindow,
      windowMinutesAfter: cWindow,
      departureUtc: toUtcIsoKL(cDate, cTime),
      departureMode: "plan_ahead",
      partyTarget: cTotalTarget,
      smallBags: cSmallBags,
      largeBags: cLargeBags,
      allowDifferentStops: cDiffStops,
      maxExtraWaitMins: cMaxExtra,
      languagePreference: cLang,
      accessibilityNeeded: cAccessNeed,
      accessibilityNote: cAccessNeed ? "Step-free campus bay selected; check vehicle fit in Grab." : "",
      bookingCoordinatorId: me.id,
      bookingCoordinatorName: me.name,
      fare: {
        amount: parsedFare !== null && !Number.isNaN(parsedFare) ? parsedFare : null,
        currency: "MYR",
        source: parsedFare !== null ? (cFareSource === "unknown" ? "user_estimate" : cFareSource) : "unknown",
        perPersonOrTotal: "total",
        splitMethod: cSplitMethod,
        updatedAt: ts,
      },
      lifecycle: "recruiting",
      agreementVersion: 1,
      changeHistory: [],
      participants: [
        {
          userId: me.id,
          name: me.name,
          partySize: cMyCount,
          pickupNote: cPickup,
          dropoffNote: cDest,
          agreementStatus: "confirmed",
          agreedVersion: 1,
          agreedAmount: parsedFare ? Number((parsedFare / cMyCount).toFixed(2)) : null,
          bookingReportedConfirmed: false,
          joinedAt: ts,
        },
      ],
      joinRequests: [],
      grabInviteLink: "",
      grabInviteVerified: false,
      isSynthetic: false,
    };

    updatePlatform((curr) => ({
      ...curr,
      rideGroups: [newGroup, ...curr.rideGroups],
      conversations: [
        {
          id: chatId,
          title: newGroup.title,
          context: `Ride group · ${newGroup.departureDate} ${newGroup.preferredTime} MYT`,
          category: "Ride",
          relatedGroupId: newGroup.id,
          participantIds: [me.id],
          roles: ["student"],
          unread: 0,
          updatedAt: "Just now",
          messages: [
            {
              id: `m-${Date.now()}`,
              conversationId: chatId,
              senderId: "system",
              senderName: "Group created",
              text: `Coordinating pickup at ${newGroup.pickupPointName}. Confirm members and agreement before booking in Grab.`,
              time: formatKLTime(),
              createdAt: ts,
            },
          ],
          isSynthetic: false,
        },
        ...curr.conversations,
      ],
    }));

    setSelectedGroupId(id);
    setShowCreateModal(false);
    onToast("Ride group created (Planned departure in MYT).");
  }

  function handleJoinRequest(group: RideGroup) {
    let err = "";
    updatePlatform((curr) => {
      const res = requestToJoinGroup(curr, {
        groupId: group.id,
        requesterId: curr.currentUserId,
        partySize,
        smallBags,
        largeBags,
        requestedPickup: pickupPoint,
        requestedDropoff: destination,
        note: accessibilityNeeded
          ? "Requesting step-free pickup point (will confirm vehicle in Grab)."
          : "Joining from Ride groups search.",
      });
      if (!res.ok || res.error) {
        err = res.error ?? "";
      }
      return res.state;
    });
    if (err) onToast(err);
    else onToast("Join request sent. No group place is reserved until the organizer accepts.");
  }

  function handleRespondRequest(groupId: string, requestId: string, decision: "accept" | "reject") {
    let err = "";
    updatePlatform((curr) => {
      const res = respondToJoinRequest(curr, {
        groupId,
        requestId,
        actorId: curr.currentUserId,
        decision,
      });
      if (!res.ok) err = res.error ?? "Action failed.";
      return res.state;
    });
    if (err) onToast(err);
    else onToast(decision === "accept" ? "Request accepted — participant added to group chat." : "Request declined.");
  }

  function handleConfirmAgreement(group: RideGroup) {
    updatePlatform((curr) =>
      confirmParticipantAgreement(curr, { groupId: group.id, userId: curr.currentUserId }).state
    );
    onToast("Group agreement confirmed.");
  }

  function handleEditTerms(e: FormEvent) {
    e.preventDefault();
    if (!selectedGroup) return;
    let err = "";
    const parsed = editFare.trim() ? Number(editFare) : null;
    updatePlatform((curr) => {
      const res = updateGroupTerms(curr, {
        groupId: selectedGroup.id,
        actorId: curr.currentUserId,
        preferredTime: editTime,
        partyTarget: editTarget,
        fareAmount: parsed !== null && !Number.isNaN(parsed) ? parsed : null,
        fareSource: parsed !== null ? "user_entered_quote" : "unknown",
        summaryNote: editSummary,
      });
      if (!res.ok) err = res.error ?? "Update failed.";
      return res.state;
    });
    if (err) onToast(err);
    else {
      setShowEditModal(false);
      onToast("Group terms updated — members set to Needs reconfirmation.");
    }
  }

  async function handleSaveGrabReported(group: RideGroup) {
    if (grabInviteInput.trim()) {
      const localCheck = validateGrabUrl(grabInviteInput);
      if (!localCheck.valid && (localCheck.reason?.includes("https") || localCheck.reason?.includes("unsafe") || localCheck.reason?.includes("Invalid"))) {
        onToast(localCheck.reason ?? "Invalid URL.");
        return;
      }
      try {
        await fetch("/api/validate-safety", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "grab_link", url: grabInviteInput }),
        });
      } catch {
        // fallback handled by domain validation
      }
    }
    let err = "";
    updatePlatform((curr) => {
      const res = markGrabBookingReported(curr, {
        groupId: group.id,
        actorId: curr.currentUserId,
        grabInviteLink: grabInviteInput,
      });
      if (!res.ok) err = res.error ?? "Failed to mark booking reported.";
      return res.state;
    });
    if (err) onToast(err);
    else onToast("Marked as Reported by organizer — not verified by Grab.");
  }

  function generateParentShare(group: RideGroup) {
    const token = `PS-${Math.random().toString(36).slice(2, 10)}`;
    const expiresAt = new Date(Date.now() + 6 * 3600000).toISOString();
    const summary = [
      `AtoX Campus Read-only Trip Summary (expires ${expiresAt})`,
      `Route: ${group.pickupPointName} -> ${group.destinationName}`,
      `Planned departure: ${group.departureDate} ${group.preferredTime} (Asia/Kuala_Lumpur)`,
      `Group size: ${getConfirmedPeopleCount(group)} of ${group.partyTarget} confirmed`,
      `Note: Personal chats, phone numbers, and other members' personal identities are excluded. Live vehicle booking happens in Grab.`,
    ].join("\n");

    updatePlatform((curr) => ({
      ...curr,
      parentShares: [
        { token, groupId: group.id, createdByUserId: curr.currentUserId, summaryText: summary, expiresAt, revoked: false },
        ...curr.parentShares,
      ],
    }));
    setParentShareLink({ token, summary, expiresAt });
    onToast("One-time read-only parent summary generated (demo local store).");
  }

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="STUDENT · RIDE COORDINATION (GRAB HANDOFF)"
        title="Ride groups"
        description="Find fellow passengers heading your way, confirm pickup point and split terms together, then book in Grab. Organizers are passengers too — AtoX does not dispatch vehicles."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={onOpenAi}>
              ✦ {tr(platform.language, "ctaPlanWithAi")}
            </Button>
            <Button onClick={() => setShowCreateModal(true)}>
              ＋ {tr(platform.language, "ctaCreateGroup")}
            </Button>
          </div>
        }
      />

      {/* Search & Filter Panel */}
      <Panel className="p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold">Find ride buddies</h2>
            <Badge tone="blue">Asia/Kuala_Lumpur (MYT)</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => setShowPickupModal(true)}>
              {tr(platform.language, "viewPickupPoints")}
            </Button>
            <button
              type="button"
              onClick={() => setDepartureMode("now")}
              className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                departureMode === "now" ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-700"
              }`}
            >
              Leaving soon (next 30m)
            </button>
            <button
              type="button"
              onClick={() => setDepartureMode("plan_ahead")}
              className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                departureMode === "plan_ahead" ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-700"
              }`}
            >
              Planned departure
            </button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
          <label className="text-xs font-medium text-gray-700">
            Vehicle pickup point
            <select
              value={pickupPoint}
              onChange={(e) => setPickupPoint(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-xs"
            >
              {CAMPUS_LOCATIONS.map((loc) => (
                <option key={loc.id} value={loc.name}>{loc.name}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-gray-700">
            Destination
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-xs"
            >
              {CAMPUS_LOCATIONS.map((loc) => (
                <option key={loc.id} value={loc.name}>{loc.name}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-gray-700">
            Date (MYT)
            <input
              type="date"
              disabled={departureMode === "now"}
              value={effectiveDate}
              onChange={(e) => setDepartureDate(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-xs disabled:opacity-60"
            />
          </label>
          <label className="text-xs font-medium text-gray-700">
            Preferred time
            <input
              type="time"
              disabled={departureMode === "now"}
              value={effectiveTime}
              onChange={(e) => setPreferredTime(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-xs disabled:opacity-60"
            />
          </label>
          <label className="text-xs font-medium text-gray-700">
            Window (± min)
            <input
              type="number"
              min={5}
              max={90}
              disabled={departureMode === "now"}
              value={effectiveWindow}
              onChange={(e) => setWindowMinutes(Number(e.target.value || 15))}
              className="mt-1.5 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-xs disabled:opacity-60"
            />
          </label>
          <label className="text-xs font-medium text-gray-700">
            My party size
            <input
              type="number"
              min={1}
              max={4}
              value={partySize}
              onChange={(e) => setPartySize(Number(e.target.value || 1))}
              className="mt-1.5 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-xs"
            />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 pt-4 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-gray-700">
              <span>Large bags:</span>
              <input
                type="number"
                min={0}
                max={4}
                value={largeBags}
                onChange={(e) => setLargeBags(Number(e.target.value || 0))}
                className="w-16 rounded-lg border border-gray-200 px-2 py-1 text-xs"
              />
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-gray-700">
              <input
                type="checkbox"
                checked={allowDifferentStops}
                onChange={(e) => setAllowDifferentStops(e.target.checked)}
              />
              <span>Show Flexible-route candidates (different stops — confirm in Grab)</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-gray-700">
              <input
                type="checkbox"
                checked={accessibilityNeeded}
                onChange={(e) => setAccessibilityNeeded(e.target.checked)}
              />
              <span>{tr(platform.language, "stepFreeLabel")}</span>
            </label>
          </div>
          <span className="text-gray-600">
            Compatible groups: <strong>{matchResult.sameRouteMatches.length}</strong> exact ·{" "}
            <strong>{matchResult.flexibleRouteCandidates.length}</strong> flexible
          </span>
        </div>

        {accessibilityNeeded && (
          <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-950">
            <strong>Accessibility boundary:</strong> {tr(platform.language, "stepFreeDisclaimer")}
          </div>
        )}
      </Panel>

      {/* Match Results + Group Detail Workspace */}
      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-6">
          {/* Bucket 1: Same-route matches */}
          <Panel className="p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold">Same-route matches ({matchResult.sameRouteMatches.length})</h2>
                <p className="text-xs text-gray-600">Normalized pickup & destination match with overlapping departure window.</p>
              </div>
              <Badge tone="green">Exact destination</Badge>
            </div>
            {matchResult.sameRouteMatches.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-200 p-4 text-xs text-gray-600">
                0 exact matches for {pickupPoint} → {destination} around {effectiveTime} MYT. Unrelated destinations are never mixed in.
              </div>
            ) : (
              <div className="space-y-3">
                {matchResult.sameRouteMatches.map((m) => {
                  const confirmed = getConfirmedPeopleCount(m.group);
                  const open = getOpenGroupPlaces(m.group);
                  return (
                    <div
                      key={m.group.id}
                      className={`rounded-2xl border p-4 transition ${
                        selectedGroup?.id === m.group.id ? "border-gray-950 bg-gray-50/70" : "border-gray-200"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold">{m.group.title}</h3>
                            <Badge tone="blue">Planned departure</Badge>
                            {m.group.isSynthetic && <Badge>Sample</Badge>}
                          </div>
                          <p className="mt-1 text-xs text-gray-600">
                            {m.group.departureDate} · {m.group.preferredTime} MYT · Organizer: {m.group.organizerName}
                          </p>
                          <p className="mt-1 text-xs font-medium text-gray-900">
                            {confirmed} of {m.group.partyTarget} people confirmed / {open} places open in group
                          </p>
                          <p className="text-[11px] text-gray-500">Vehicle capacity will be checked in Grab.</p>
                        </div>
                        <Button variant="secondary" className="min-h-8 px-3 text-xs" onClick={() => setSelectedGroupId(m.group.id)}>
                          {tr(platform.language, "viewGroup")}
                        </Button>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {m.reasons.map((r, i) => (
                          <Badge key={i} tone="green">{r}</Badge>
                        ))}
                        {m.warnings.map((w, i) => (
                          <Badge key={i} tone="amber">{w}</Badge>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          {/* Bucket 2: Flexible-route candidates */}
          <Panel className="p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold">Flexible-route candidates ({matchResult.flexibleRouteCandidates.length})</h2>
                <p className="text-xs text-gray-600">Only shown when both sides allow different stops; never auto-guaranteed.</p>
              </div>
              <Badge tone="amber">Needs route confirmation</Badge>
            </div>
            {matchResult.flexibleRouteCandidates.length === 0 ? (
              <p className="text-xs text-gray-600">
                No flexible candidates shown (enable &ldquo;Show Flexible-route candidates&rdquo; to inspect multi-stop possibilities).
              </p>
            ) : (
              <div className="space-y-3">
                {matchResult.flexibleRouteCandidates.map((m) => (
                  <div key={m.group.id} className="rounded-2xl border border-amber-200 bg-amber-50/30 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold">{m.group.title}</h3>
                          <Badge tone="amber">Needs route confirmation</Badge>
                        </div>
                        <p className="mt-1 text-xs text-gray-600">
                          {m.group.departureDate} · {m.group.preferredTime} MYT · Potential shared-route group
                        </p>
                      </div>
                      <Button variant="secondary" className="min-h-8 px-3 text-xs" onClick={() => setSelectedGroupId(m.group.id)}>
                        {tr(platform.language, "viewGroup")}
                      </Button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.reasons.map((r, i) => <Badge key={i} tone="amber">{r}</Badge>)}
                      {m.warnings.map((w, i) => <span key={i} className="text-[11px] text-amber-900">{w}</span>)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          {/* All active / my groups directory */}
          <Panel className="p-5">
            <h3 className="text-sm font-semibold">All active groups ({myAndAllGroups.length})</h3>
            <div className="mt-3 divide-y divide-gray-100">
              {myAndAllGroups.map((g) => (
                <div key={g.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-gray-900">{g.title}</p>
                    <p className="text-gray-600">{g.departureDate} {g.preferredTime} MYT · {g.lifecycle.replace(/_/g, " ")}</p>
                  </div>
                  <Button variant="quiet" className="min-h-8 px-2.5 text-xs" onClick={() => setSelectedGroupId(g.id)}>
                    Inspect
                  </Button>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        {/* Selected Ride Group Detail & Grab Handoff Panel */}
        {selectedGroup && (
          <Panel className="space-y-5 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={selectedGroup.lifecycle === "ready_to_book" ? "blue" : selectedGroup.lifecycle === "booking_reported" ? "green" : selectedGroup.lifecycle === "cancelled" ? "red" : "amber"}>
                    Lifecycle: {selectedGroup.lifecycle}
                  </Badge>
                  <Badge>Agreement v{selectedGroup.agreementVersion}</Badge>
                </div>
                <h2 className="mt-2 text-xl font-semibold tracking-tight">{selectedGroup.title}</h2>
                <p className="mt-1 text-xs text-gray-600">
                  Organizer: <strong>{selectedGroup.organizerName}</strong>{" "}
                  {selectedGroup.organizerEmailVerified
                    ? "· University email verified (email ownership only — not a background check)"
                    : "· Demo identity (email unverified)"}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onReport({
                    targetType: "ride_group",
                    targetId: selectedGroup.id,
                    targetUserId: selectedGroup.organizerId,
                    targetSummaryPublic: `Ride group · ${selectedGroup.title}`,
                  })
                }
                className="text-xs font-medium text-red-700 hover:underline"
              >
                Report group
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Detail
                label="Group places"
                value={`${getConfirmedPeopleCount(selectedGroup)} of ${selectedGroup.partyTarget} people confirmed / ${getOpenGroupPlaces(selectedGroup)} places open`}
              />
              <Detail
                label="Departure (MYT)"
                value={`${selectedGroup.departureDate} · ${selectedGroup.preferredTime} (−${selectedGroup.windowMinutesBefore}/+${selectedGroup.windowMinutesAfter}m)`}
              />
              <Detail
                label="Ground pickup bay"
                value={isParticipant ? `${selectedGroup.originArea} → ${selectedGroup.pickupPointName}` : `${selectedGroup.originArea} (exact bay shared once accepted)`}
              />
              <Detail
                label="Luggage & language"
                value={`${selectedGroup.smallBags} small · ${selectedGroup.largeBags} large · ${selectedGroup.languagePreference}`}
              />
              <Detail
                label="Booking coordinator"
                value={`${selectedGroup.bookingCoordinatorName} (passenger organizing Grab)`}
              />
              <Detail
                label="Fare & split agreement"
                value={computePerPersonEstimate(selectedGroup).label}
              />
            </div>

            <p className="text-[11px] leading-5 text-gray-600">
              {computePerPersonEstimate(selectedGroup).roundingNote} {selectedGroup.fare.source === "unknown" && "No quote entered yet — participants acknowledge fee will be checked inside Grab."}
            </p>

            {/* Join / Participant / Organizer Actions */}
            <div className="space-y-3 rounded-2xl bg-[#f5f7fb] p-4">
              {!isParticipant && !myJoinRequest && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-gray-700">Requesting reserves 0 places until the organizer accepts.</p>
                  <Button
                    disabled={getOpenGroupPlaces(selectedGroup) < partySize || selectedGroup.lifecycle === "cancelled"}
                    onClick={() => handleJoinRequest(selectedGroup)}
                  >
                    {tr(platform.language, "requestToJoinGroup")}
                  </Button>
                </div>
              )}
              {!isParticipant && myJoinRequest && (
                <div className="text-xs text-gray-800">
                  Your join request status: <strong>{myJoinRequest.status}</strong>{" "}
                  {myJoinRequest.waitlistedNote && `(${myJoinRequest.waitlistedNote})`}
                </div>
              )}

              {isParticipant && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-gray-800">
                      Your agreement status:{" "}
                      <Badge tone={myParticipantRecord?.agreementStatus === "confirmed" && myParticipantRecord.agreedVersion === selectedGroup.agreementVersion ? "green" : "amber"}>
                        {myParticipantRecord?.agreementStatus}
                      </Badge>
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {myParticipantRecord?.agreementStatus !== "confirmed" && (
                        <Button className="min-h-8 px-3 text-xs" onClick={() => handleConfirmAgreement(selectedGroup)}>
                          Confirm agreement v{selectedGroup.agreementVersion}
                        </Button>
                      )}
                      <Button variant="secondary" className="min-h-8 px-3 text-xs" onClick={() => onOpenChat(selectedGroup.id)}>
                        Open group chat
                      </Button>
                      {isOrganizer && (
                        <Button
                          variant="secondary"
                          className="min-h-8 px-3 text-xs"
                          onClick={() => {
                            setEditTime(selectedGroup.preferredTime);
                            setEditTarget(selectedGroup.partyTarget);
                            setEditFare(selectedGroup.fare.amount !== null ? String(selectedGroup.fare.amount) : "");
                            setShowEditModal(true);
                          }}
                        >
                          Edit terms
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Organizer Request Queue */}
            {isOrganizer && selectedGroup.joinRequests.length > 0 && (
              <div className="rounded-2xl border border-gray-200 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  My group requests ({selectedGroup.joinRequests.length})
                </h3>
                <div className="mt-2 divide-y divide-gray-100">
                  {selectedGroup.joinRequests.map((req) => (
                    <div key={req.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                      <div>
                        <p className="font-semibold">
                          {req.requesterName} · {req.partySize} {req.partySize === 1 ? "person" : "people"} · {req.status}
                        </p>
                        <p className="text-gray-600">{req.requestedPickup} → {req.requestedDropoff}</p>
                        {req.waitlistedNote && <p className="text-amber-800">{req.waitlistedNote}</p>}
                      </div>
                      {req.status === "pending" && (
                        <div className="flex gap-2">
                          <Button className="min-h-8 px-3 text-xs" onClick={() => handleRespondRequest(selectedGroup.id, req.id, "accept")}>
                            Accept
                          </Button>
                          <Button variant="secondary" className="min-h-8 px-3 text-xs" onClick={() => handleRespondRequest(selectedGroup.id, req.id, "reject")}>
                            Reject
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Participants list */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Accepted participants ({selectedGroup.participants.length})
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs">
                {selectedGroup.participants.map((p) => (
                  <li key={p.userId} className="flex items-center justify-between rounded-xl border border-gray-100 px-3 py-2">
                    <span><strong>{p.name}</strong> ({p.partySize})</span>
                    <Badge tone={p.agreementStatus === "confirmed" ? "green" : "amber"}>
                      {p.agreementStatus} (v{p.agreedVersion})
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>

            {/* Grab Handoff Section */}
            <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-gray-950">Grab handoff & booking checklist</h3>
                {selectedGroup.lifecycle === "booking_reported" && (
                  <Badge tone="green">Reported by organizer — not verified by Grab</Badge>
                )}
              </div>
              <p className="text-xs leading-5 text-gray-700">
                Open Grab to verify actual vehicle capacity, route support (Group Ride / Standard / Multi-stop), and live fare. Opening Grab does not mark a ride as booked.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  className="min-h-9 px-3 text-xs"
                  onClick={() => {
                    const summary = `${selectedGroup.title} | ${selectedGroup.departureDate} ${selectedGroup.preferredTime} MYT | Pickup: ${selectedGroup.pickupPointName} | People: ${getConfirmedPeopleCount(selectedGroup)} | Coordinator: ${selectedGroup.bookingCoordinatorName} | ${selectedGroup.fare.splitMethod}`;
                    void navigator.clipboard?.writeText(summary);
                    onToast("Trip summary copied to clipboard.");
                  }}
                >
                  Copy trip summary
                </Button>
                <a
                  href={OFFICIAL_GRAB_ENTRY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onToast("Opening Grab official Malaysia site — please continue in the Grab mobile app.")}
                  className="inline-flex min-h-9 items-center rounded-full bg-[#00B14F] px-4 py-1.5 text-xs font-semibold text-white hover:opacity-95"
                >
                  Open Grab ↗
                </a>
                {isParticipant && (
                  <Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => generateParentShare(selectedGroup)}>
                    Parent share summary
                  </Button>
                )}
              </div>

              {(selectedGroup.lifecycle === "ready_to_book" || selectedGroup.lifecycle === "booking_reported") && isParticipant && (
                <div className="space-y-2 border-t border-blue-200/70 pt-3">
                  <label className="block text-xs font-medium text-gray-700">
                    Optional Grab invite link (https:// official Grab domain only)
                    <input
                      value={grabInviteInput}
                      onChange={(e) => setGrabInviteInput(e.target.value)}
                      placeholder="https://www.grab.com/my/..."
                      className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <Button className="min-h-9 px-3 text-xs" onClick={() => void handleSaveGrabReported(selectedGroup)}>
                      Mark booking reported in Grab
                    </Button>
                    <Button
                      variant="danger"
                      className="min-h-9 px-3 text-xs"
                      onClick={() => {
                        updatePlatform((curr) =>
                          isOrganizer
                            ? cancelGroupInAtoX(curr, {
                                groupId: selectedGroup.id,
                                actorId: curr.currentUserId,
                                reason: "Cancelled coordination in AtoX",
                              }).state
                            : transferCoordinatorOrLeave(curr, {
                                groupId: selectedGroup.id,
                                userId: curr.currentUserId,
                              }).state
                        );
                        onToast("Updated AtoX status only — if booked in Grab, cancel separately in the Grab app.");
                      }}
                    >
                      {isOrganizer ? "Cancel in AtoX" : "Leave group"}
                    </Button>
                  </div>
                </div>
              )}

              {selectedGroup.grabInviteLink && (
                <div className="rounded-xl bg-white p-2.5 text-xs">
                  <strong>Shared Grab reference:</strong>{" "}
                  {selectedGroup.grabInviteVerified ? (
                    <a href={selectedGroup.grabInviteLink} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">
                      {selectedGroup.grabInviteLink}
                    </a>
                  ) : (
                    <span className="text-amber-900">
                      {selectedGroup.grabInviteLink} (unverified host — plain text only, check before opening)
                    </span>
                  )}
                </div>
              )}

              {parentShareLink && (
                <div className="rounded-xl border border-gray-200 bg-white p-3 text-xs text-gray-700">
                  <div className="flex items-center justify-between">
                    <strong>Read-only Parent Share Summary ({parentShareLink.token})</strong>
                    <button
                      type="button"
                      onClick={() => {
                        updatePlatform((curr) => ({
                          ...curr,
                          parentShares: curr.parentShares.map((s) =>
                            s.token === parentShareLink.token ? { ...s, revoked: true } : s
                          ),
                        }));
                        setParentShareLink(null);
                        onToast("Parent share link revoked.");
                      }}
                      className="text-red-700 hover:underline"
                    >
                      Revoke
                    </button>
                  </div>
                  <pre className="mt-2 whitespace-pre-wrap font-sans text-[11px] leading-5">{parentShareLink.summary}</pre>
                </div>
              )}
            </div>
          </Panel>
        )}
      </div>

      {/* Pickup Points Modal (Honest ground bays — no fake map) */}
      {showPickupModal && (
        <Dialog
          title="Campus pickup points"
          subtitle="Verified bay names and ground access notes. AtoX does not run live navigation or GPS tracking."
          onClose={() => setShowPickupModal(false)}
        >
          <div className="space-y-3">
            {CAMPUS_LOCATIONS.map((loc) => (
              <div key={loc.id} className="rounded-2xl border border-gray-200 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-sm text-gray-950">{loc.name}</strong>
                  <Badge tone={loc.hasCoordinates ? "blue" : "gray"}>
                    {loc.hasCoordinates ? "Ground bay coordinates defined" : "Name only · verify on site"}
                  </Badge>
                </div>
                <p className="mt-1 text-gray-700">{loc.bayDetail}</p>
                <p className="mt-1 text-gray-500">Step-free note: {loc.stepFreeNote}</p>
              </div>
            ))}
          </div>
        </Dialog>
      )}

      {/* Create Ride Group Modal */}
      {showCreateModal && (
        <Dialog
          title="Create ride group"
          subtitle="Create a passenger coordination group (Planned departure in MYT). You are an organizer, not a driver."
          onClose={() => setShowCreateModal(false)}
        >
          <form onSubmit={handleCreateGroup} className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="font-medium text-gray-700">Current area / block
                <input required value={cOriginArea} onChange={(e) => setCOriginArea(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
              </label>
              <label className="font-medium text-gray-700">Ground vehicle pickup point
                <select value={cPickup} onChange={(e) => setCPickup(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2">
                  {CAMPUS_LOCATIONS.map((l) => <option key={l.id} value={l.name}>{l.name}</option>)}
                </select>
              </label>
              <label className="font-medium text-gray-700">Destination
                <select value={cDest} onChange={(e) => setCDest(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2">
                  {CAMPUS_LOCATIONS.map((l) => <option key={l.id} value={l.name}>{l.name}</option>)}
                </select>
              </label>
              <label className="font-medium text-gray-700">Language preference (hint only)
                <input value={cLang} onChange={(e) => setCLang(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
              </label>
              <label className="font-medium text-gray-700">Departure date (MYT)
                <input required type="date" value={cDate} onChange={(e) => setCDate(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
              </label>
              <label className="font-medium text-gray-700">Preferred time (MYT)
                <input required type="time" value={cTime} onChange={(e) => setCTime(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
              </label>
              <label className="font-medium text-gray-700">Acceptable window (± min)
                <input type="number" min={5} max={90} value={cWindow} onChange={(e) => setCWindow(Number(e.target.value || 15))} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
              </label>
              <label className="font-medium text-gray-700">Max extra wait (min)
                <input type="number" min={0} max={30} value={cMaxExtra} onChange={(e) => setCMaxExtra(Number(e.target.value || 10))} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
              </label>
              <label className="font-medium text-gray-700">Your party size
                <input type="number" min={1} max={4} value={cMyCount} onChange={(e) => setCMyCount(Number(e.target.value || 1))} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
              </label>
              <label className="font-medium text-gray-700">Target total group size
                <input type="number" min={2} max={6} value={cTotalTarget} onChange={(e) => setCTotalTarget(Number(e.target.value || 4))} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
              </label>
              <label className="font-medium text-gray-700">Small bags
                <input type="number" min={0} max={8} value={cSmallBags} onChange={(e) => setCSmallBags(Number(e.target.value || 0))} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
              </label>
              <label className="font-medium text-gray-700">Large bags
                <input type="number" min={0} max={4} value={cLargeBags} onChange={(e) => setCLargeBags(Number(e.target.value || 0))} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
              </label>
              <label className="font-medium text-gray-700">Estimated total fare (MYR, optional)
                <input type="number" min={0} step="0.5" placeholder="Not quoted yet" value={cFareAmount} onChange={(e) => setCFareAmount(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
              </label>
              <label className="font-medium text-gray-700">Fare source
                <select value={cFareSource} onChange={(e) => setCFareSource(e.target.value as FareSource)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2">
                  <option value="unknown">Not quoted yet</option>
                  <option value="user_estimate">Organizer estimate</option>
                  <option value="user_entered_quote">Organizer-entered Grab quote</option>
                </select>
              </label>
            </div>
            <label className="block font-medium text-gray-700">Cost split note
              <input value={cSplitMethod} onChange={(e) => setCSplitMethod(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
            </label>
            <div className="flex flex-wrap gap-4 pt-1">
              <label className="flex items-center gap-2"><input type="checkbox" checked={cDiffStops} onChange={(e) => setCDiffStops(e.target.checked)} /> Open to different pickup/drop-off points</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={cAccessNeed} onChange={(e) => setCAccessNeed(e.target.checked)} /> Accessibility info needed</label>
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <Button variant="quiet" onClick={() => setShowCreateModal(false)}>Cancel</Button>
              <Button type="submit">Create ride group</Button>
            </div>
          </form>
        </Dialog>
      )}

      {/* Edit Terms Modal (Increments agreement_version -> needs_reconfirmation) */}
      {showEditModal && selectedGroup && (
        <Dialog
          title="Edit group agreement terms"
          subtitle="Changing time, group size, or fare updates agreement_version and resets other members to Needs reconfirmation."
          onClose={() => setShowEditModal(false)}
        >
          <form onSubmit={handleEditTerms} className="space-y-3 text-xs">
            <label className="block font-medium text-gray-700">Preferred departure time
              <input type="time" required value={editTime} onChange={(e) => setEditTime(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
            </label>
            <label className="block font-medium text-gray-700">Target group size
              <input type="number" min={getConfirmedPeopleCount(selectedGroup)} max={6} value={editTarget} onChange={(e) => setEditTarget(Number(e.target.value || 4))} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
            </label>
            <label className="block font-medium text-gray-700">Organizer-entered quote (MYR total)
              <input type="number" min={0} step="0.5" value={editFare} onChange={(e) => setEditFare(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
            </label>
            <label className="block font-medium text-gray-700">Summary of change
              <input required value={editSummary} onChange={(e) => setEditSummary(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="quiet" onClick={() => setShowEditModal(false)}>Cancel</Button>
              <Button type="submit">Save & notify members</Button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}
