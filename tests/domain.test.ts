import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDemoPlatformState,
  blockUser,
  canSendMessage,
  canViewReport,
  confirmParticipantAgreement,
  getConfirmedPeopleCount,
  getOpenGroupPlaces,
  joinMealDeal,
  markGrabBookingReported,
  matchRideGroups,
  merchantConfirmDeal,
  relativeDateKL,
  requestReportReview,
  requestToJoinGroup,
  resolveAppeal,
  respondToJoinRequest,
  submitAppeal,
  submitFeedback,
  submitReport,
  submitReviewDecision,
  transferCoordinatorOrLeave,
  unblockUser,
  updateGroupTerms,
  validateAttachments,
  validateGrabUrl,
} from "../src/lib/domain.ts";
import {
  buildRuleFallbackTripDraft,
  verifyGroundedQuotes,
} from "../src/lib/rules.ts";

test("1. Same-route matches exclude unrelated Pavilion/Sri Petaling when searching APU -> Bukit Jalil LRT", () => {
  const state = buildDemoPlatformState("default");
  const me = state.users[state.currentUserId];
  const tomorrow = relativeDateKL(1);

  const res = matchRideGroups(
    state.rideGroups,
    {
      pickupPoint: "APU Block C Pickup Bay",
      destination: "Bukit Jalil LRT",
      departureDate: tomorrow,
      preferredTime: "18:00",
      windowMinutes: 20,
      departureMode: "plan_ahead",
      partySize: 1,
      smallBags: 1,
      largeBags: 0,
      allowDifferentStops: false,
      accessibilityNeeded: false,
    },
    me,
    state.users
  );

  assert.equal(res.sameRouteMatches.length, 1);
  assert.equal(res.sameRouteMatches[0].group.destinationName, "Bukit Jalil LRT");
  assert.equal(res.flexibleRouteCandidates.length, 0);
});

test("2. Overlapping windows match; non-overlapping and past times are excluded; past creations blocked", () => {
  const state = buildDemoPlatformState("default");
  const me = state.users[state.currentUserId];
  const tomorrow = relativeDateKL(1);

  const okWindow = matchRideGroups(
    state.rideGroups,
    {
      pickupPoint: "APU Block C Pickup Bay",
      destination: "Bukit Jalil LRT",
      departureDate: tomorrow,
      preferredTime: "17:55",
      windowMinutes: 15,
      departureMode: "plan_ahead",
      partySize: 1,
      smallBags: 0,
      largeBags: 0,
      allowDifferentStops: false,
      accessibilityNeeded: false,
    },
    me,
    state.users
  );
  assert.equal(okWindow.sameRouteMatches.length, 1);

  const farWindow = matchRideGroups(
    state.rideGroups,
    {
      pickupPoint: "APU Block C Pickup Bay",
      destination: "Bukit Jalil LRT",
      departureDate: tomorrow,
      preferredTime: "14:00",
      windowMinutes: 15,
      departureMode: "plan_ahead",
      partySize: 1,
      smallBags: 0,
      largeBags: 0,
      allowDifferentStops: false,
      accessibilityNeeded: false,
    },
    me,
    state.users
  );
  assert.equal(farWindow.sameRouteMatches.length, 0);

  // Past departure join request rejected
  const yesterday = relativeDateKL(-1);
  state.rideGroups[0].departureDate = yesterday;
  const joinPast = requestToJoinGroup(state, {
    groupId: state.rideGroups[0].id,
    requesterId: me.id,
    partySize: 1,
    smallBags: 0,
    largeBags: 0,
    requestedPickup: "APU Block C Pickup Bay",
    requestedDropoff: "Bukit Jalil LRT",
    note: "test",
  });
  assert.equal(joinPast.ok, false);
});

test("3 & 4. Multi-person party_size capacity check, duplicate request idempotency, accept/leave sync", () => {
  let state = buildDemoPlatformState("default");
  const group = state.rideGroups[0]; // target 4, Aisha has 2 -> 2 open
  const req1 = requestToJoinGroup(state, {
    groupId: group.id,
    requesterId: "user-student-you",
    partySize: 2,
    smallBags: 1,
    largeBags: 0,
    requestedPickup: "APU Block C Pickup Bay",
    requestedDropoff: "Bukit Jalil LRT",
    note: "2 of us",
  });
  assert.equal(req1.ok, true);
  state = req1.state;

  // Duplicate click is idempotent
  const dup = requestToJoinGroup(state, {
    groupId: group.id,
    requesterId: "user-student-you",
    partySize: 2,
    smallBags: 1,
    largeBags: 0,
    requestedPickup: "APU Block C Pickup Bay",
    requestedDropoff: "Bukit Jalil LRT",
    note: "2 of us",
  });
  assert.equal(dup.state.rideGroups[0].joinRequests.length, 1);

  // Another requester asks for 1 place before acceptance
  const req2 = requestToJoinGroup(state, {
    groupId: group.id,
    requesterId: "user-mei",
    partySize: 1,
    smallBags: 0,
    largeBags: 0,
    requestedPickup: "APU Block C Pickup Bay",
    requestedDropoff: "Bukit Jalil LRT",
    note: "1 person",
  });
  assert.equal(req2.ok, true);
  state = req2.state;

  // Accept first request (2 people -> group now 4/4 full)
  const accept1 = respondToJoinRequest(state, {
    groupId: group.id,
    requestId: req1.requestId!,
    actorId: group.organizerId,
    decision: "accept",
  });
  assert.equal(accept1.ok, true);
  state = accept1.state;
  assert.equal(getConfirmedPeopleCount(state.rideGroups[0]), 4);
  assert.equal(getOpenGroupPlaces(state.rideGroups[0]), 0);

  // Accepting second overflowing request must fail atomically
  const accept2 = respondToJoinRequest(state, {
    groupId: group.id,
    requestId: req2.requestId!,
    actorId: group.organizerId,
    decision: "accept",
  });
  assert.equal(accept2.ok, false);
  assert.equal(getConfirmedPeopleCount(accept2.state.rideGroups[0]), 4);

  // Regular participant leaves -> frees 2 places
  const left = transferCoordinatorOrLeave(state, {
    groupId: group.id,
    userId: "user-student-you",
  });
  assert.equal(left.ok, true);
  assert.equal(getOpenGroupPlaces(left.state.rideGroups[0]), 2);
});

test("5 & 6. Editing terms triggers needs_reconfirmation; Grab URL validation and manual booking_reported", () => {
  let state = buildDemoPlatformState("default");
  const g = state.rideGroups[0];
  state = requestToJoinGroup(state, {
    groupId: g.id,
    requesterId: "user-student-you",
    partySize: 1,
    smallBags: 0,
    largeBags: 0,
    requestedPickup: "APU Block C Pickup Bay",
    requestedDropoff: "Bukit Jalil LRT",
    note: "",
  }).state;
  const reqId = state.rideGroups[0].joinRequests[0].id;
  state = respondToJoinRequest(state, {
    groupId: g.id,
    requestId: reqId,
    actorId: g.organizerId,
    decision: "accept",
  }).state;
  state = confirmParticipantAgreement(state, { groupId: g.id, userId: "user-student-you" }).state;
  assert.equal(state.rideGroups[0].lifecycle, "ready_to_book");

  // Edit terms -> agreementVersion bumps & student needs reconfirmation -> lifecycle reverts to coordinating
  state = updateGroupTerms(state, {
    groupId: g.id,
    actorId: g.organizerId,
    preferredTime: "18:20",
    summaryNote: "Moved 15m later",
  }).state;
  assert.equal(state.rideGroups[0].agreementVersion, 2);
  assert.equal(state.rideGroups[0].lifecycle, "coordinating");
  assert.equal(state.rideGroups[0].participants[1].agreementStatus, "needs_reconfirmation");

  // Cannot mark booking reported until reconfirmed
  const blockedBooking = markGrabBookingReported(state, { groupId: g.id, actorId: g.organizerId });
  assert.equal(blockedBooking.ok, false);

  // Reconfirm -> ready_to_book -> markGrabBookingReported succeeds
  state = confirmParticipantAgreement(state, { groupId: g.id, userId: "user-student-you" }).state;
  assert.equal(state.rideGroups[0].lifecycle, "ready_to_book");
  assert.equal(validateGrabUrl("javascript:alert(1)").valid, false);
  assert.equal(validateGrabUrl("https://www.grab.com/my/").verifiedHost, true);

  const reported = markGrabBookingReported(state, {
    groupId: g.id,
    actorId: g.organizerId,
    grabInviteLink: "https://r.grab.com/sample-invite",
  });
  assert.equal(reported.ok, true);
  assert.equal(reported.state.rideGroups[0].lifecycle, "booking_reported");
});

test("7 & 8. AI rule-fallback never guesses missing fields; wheelchair need emits Grab check warning", () => {
  const draft = buildRuleFallbackTripDraft("Going to Bukit Jalil LRT tomorrow around 6 pm with 1 large suitcase");
  assert.equal(draft.destination, "Bukit Jalil LRT");
  assert.equal(draft.preferred_time, "18:00");
  assert.equal(draft.large_bags, 1);
  assert.equal(draft.party_size, null);
  assert.ok(draft.missing_fields.some((f) => f.includes("party size")));

  const state = buildDemoPlatformState("default");
  const me = state.users[state.currentUserId];
  const res = matchRideGroups(
    state.rideGroups,
    {
      pickupPoint: "APU Block C Pickup Bay",
      destination: "Bukit Jalil LRT",
      departureDate: relativeDateKL(1),
      preferredTime: "18:00",
      windowMinutes: 30,
      departureMode: "plan_ahead",
      partySize: 1,
      smallBags: 0,
      largeBags: 0,
      allowDifferentStops: false,
      accessibilityNeeded: true,
    },
    me,
    state.users
  );
  assert.ok(res.sameRouteMatches[0].warnings.some((w) => w.includes("confirm directly in Grab")));
});

test("9, 10, 11, 12. Consent-gated report, attachment checks, reviewer decision, appeals & permissions", () => {
  let state = buildDemoPlatformState("default");

  // Attachment check blocks SVG/HTML and allows PNG
  assert.equal(validateAttachments([{ name: "evil.svg", type: "image/svg+xml", size: 100 }]).valid, false);
  assert.equal(validateAttachments([{ name: "proof.png", type: "image/png", size: 1024 }]).valid, true);

  // Without consent -> blocked
  const noConsent = submitReport(state, {
    reporterId: "user-student-you",
    targetType: "message",
    targetId: "chat-otp-demo",
    targetUserId: "user-otp-suspect",
    targetSummaryPublic: "Message",
    category: "scam_otp",
    reasonNote: "Asking OTP",
    consentGranted: false,
    evidenceItems: [],
  });
  assert.equal(noConsent.ok, false);

  // With consent -> creates report
  const submitted = submitReport(state, {
    reporterId: "user-student-you",
    targetType: "message",
    targetId: "chat-otp-demo",
    targetUserId: "user-otp-suspect",
    targetSummaryPublic: "Direct message · OTP prompt",
    category: "scam_otp",
    reasonNote: "Asked for Grab OTP",
    consentGranted: true,
    evidenceItems: [
      {
        kind: "message",
        messageId: "m-otp-1",
        label: "Msg",
        contentOrSummary: "Send me your 6-digit Grab verification OTP code",
        verifiedByPlatform: true,
      },
    ],
    isSynthetic: true,
  });
  assert.equal(submitted.ok, true);
  state = submitted.state;
  const rpt = state.reports[0];

  // Object-level privacy check: unrelated student cannot read report; target cannot read reporter identity
  assert.equal(canViewReport(state.users["user-aisha"], rpt), false);
  assert.equal(canViewReport(state.users["user-otp-suspect"], rpt), false);
  assert.equal(canViewReport(state.users["user-reviewer-demo"], rpt), true);

  // Ordinary user cannot submit review decision
  const nonReviewerDecision = submitReviewDecision(state, {
    reportId: rpt.id,
    reviewerId: "user-aisha",
    expectedVersion: rpt.version,
    outcome: "action_taken",
    severity: "High",
    actionScope: "restrict_new_contacts",
    decisionReason: "Attempted unauthorized review",
  });
  assert.equal(nonReviewerDecision.ok, false);

  // Authorized reviewer submits violation & restriction -> enforced in canSendMessage
  const validDecision = submitReviewDecision(state, {
    reportId: rpt.id,
    reviewerId: "user-reviewer-demo",
    expectedVersion: rpt.version,
    outcome: "action_taken",
    severity: "High",
    actionScope: "restrict_new_contacts",
    decisionReason: "Confirmed OTP solicitation",
    durationHours: 24,
  });
  assert.equal(validDecision.ok, true);
  state = validDecision.state;
  assert.equal(state.reports[0].status, "action_taken");
  assert.equal(
    canSendMessage(state, "user-otp-suspect", ["user-aisha"]).allowed,
    false
  );

  // Reporter can submit follow-up review request without erasing original decision
  const revReq = requestReportReview(state, {
    reportId: rpt.id,
    actorId: "user-student-you",
    reason: "Checking duration",
  });
  assert.equal(revReq.ok, true);
  state = revReq.state;
  assert.equal(state.reports[0].decisions.length, 1);

  // Appellant files appeal & reviewer overturns -> restores permissions
  state = submitAppeal(state, {
    reportId: rpt.id,
    appellantId: "user-otp-suspect",
    reason: "Account compromise fixed",
    additionalNote: "",
  }).state;
  const appealId = state.reports[0].appeals[0].id;
  state = resolveAppeal(state, {
    reportId: rpt.id,
    appealId,
    reviewerId: "user-reviewer-demo",
    outcome: "overturned",
    resolutionReason: "Overturned for test",
  }).state;
  assert.equal(
    canSendMessage(state, "user-otp-suspect", ["user-aisha"]).allowed,
    true
  );

  // Quote verification catches ungrounded hallucinations
  const verified = verifyGroundedQuotes(
    ["send me your 6-digit", "invented quote not in message"],
    [{ id: "m1", text: "Send me your 6-digit Grab verification OTP code" }]
  );
  assert.deepEqual(verified, ["send me your 6-digit"]);
});

test("13, 14, 15. Blocking, messaging privacy gates, Meal deal status & Feedback persistence", () => {
  let state = buildDemoPlatformState("default");

  // Privacy: user-mei has accepted_members only -> student cannot message until in shared group
  assert.equal(canSendMessage(state, "user-student-you", ["user-mei"]).allowed, false);

  // Blocking blocks messages and unblocking restores
  state = blockUser(state, "user-student-you", "user-aisha");
  assert.equal(canSendMessage(state, "user-student-you", ["user-aisha"]).allowed, false);
  state = unblockUser(state, "user-student-you", "user-aisha");
  assert.equal(canSendMessage(state, "user-student-you", ["user-aisha"]).allowed, true);

  // Group deal hits minimum (9 -> 10) -> turns Awaiting merchant confirmation, NEVER Confirmed
  const joined = joinMealDeal(state, "deal-nasi-lemak", "user-student-you");
  assert.equal(joined.ok, true);
  state = joined.state;
  const deal = state.mealDeals.find((d) => d.id === "deal-nasi-lemak")!;
  assert.equal(deal.status, "Awaiting merchant confirmation");
  assert.equal(deal.paymentNotice, "Payment handled outside AtoX");

  // Student role cannot confirm batch; Merchant role can
  assert.equal(merchantConfirmDeal(state, deal.id, "student").ok, false);
  const confirmed = merchantConfirmDeal(state, deal.id, "merchant");
  assert.equal(confirmed.ok, true);
  assert.equal(confirmed.state.mealDeals[0].status, "Merchant confirmed");

  // Feedback records Saved in this demo only
  const fb = submitFeedback(state, {
    userId: "user-student-you",
    category: "Bug",
    title: "Test feedback",
    description: "Details",
    pagePath: "/rides",
  });
  assert.equal(fb.entry.storageScope, "Saved in this demo only");
  assert.equal(fb.state.feedback.length, 1);
});
