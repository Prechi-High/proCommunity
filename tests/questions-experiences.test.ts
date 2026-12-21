import test from "node:test";
import assert from "node:assert/strict";

// Hard rules validation tests for Unmask Questions & Experiences
function evaluateQuestionSubmission(payload: {
  title: string;
  body?: string;
  medicalClaimDetected?: boolean;
  authorProfileVisible?: boolean;
  routinePrivate?: boolean;
}) {
  const hasMedicalKeywords = /cure|heal|treat psoriasis|prescription strength|fda approved|doctor diagnosed/i.test(
    payload.title + " " + (payload.body || "")
  );

  const status = payload.medicalClaimDetected || hasMedicalKeywords ? "under_review" : "published";
  const authorSnapshot = payload.authorProfileVisible
    ? { skinType: "Combination", routineCount: 3 }
    : null;

  return {
    status,
    authorSnapshot,
    routineVisible: !payload.routinePrivate,
  };
}

test("medical claims in questions or experiences route to under_review moderation status", () => {
  const q1 = evaluateQuestionSubmission({
    title: "Has anyone tried this for severe cystic acne scars?",
    body: "Looking for texture feedback.",
  });
  assert.equal(q1.status, "published");

  const q2 = evaluateQuestionSubmission({
    title: "Will this cream cure my chronic eczema?",
    body: "Prescription strength results needed.",
  });
  assert.equal(q2.status, "under_review");

  const q3 = evaluateQuestionSubmission({
    title: "Clear skin check",
    medicalClaimDetected: true,
  });
  assert.equal(q3.status, "under_review");
});

test("profile context snapshots respect privacy settings", () => {
  const publicSubmission = evaluateQuestionSubmission({
    title: "Product question",
    authorProfileVisible: true,
  });
  assert.notEqual(publicSubmission.authorSnapshot, null);
  assert.equal(publicSubmission.authorSnapshot?.skinType, "Combination");

  const privateSubmission = evaluateQuestionSubmission({
    title: "Product question",
    authorProfileVisible: false,
  });
  assert.equal(privateSubmission.authorSnapshot, null);
});

test("tagged routines respect privacy guarding", () => {
  const publicRoutineTag = evaluateQuestionSubmission({
    title: "Routine check",
    routinePrivate: false,
  });
  assert.equal(publicRoutineTag.routineVisible, true);

  const privateRoutineTag = evaluateQuestionSubmission({
    title: "Routine check",
    routinePrivate: true,
  });
  assert.equal(privateRoutineTag.routineVisible, false);
});
