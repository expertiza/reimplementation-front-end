import React, { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useSearchParams, Link, useNavigate } from "react-router-dom";
import axiosClient from "utils/axios_client";
import ReviewFiles from "./ReviewFiles";
import styles from "./ResponsePage.module.css";
import ReviewSubmission from "./ReviewSubmission";

// ─── Shape of data returned by GET /responses/form?map_id= ───

type FormItem = {
  id: number;
  txt: string;
  item_type: string;
  weight: number;
  seq: number;
  alternatives: string | null;
};

interface FormQuestionnaire {
  id: number;
  name: string;
  min_item_score: number;
  max_item_score: number;
  items: FormItem[];
}

interface ApiAnswer {
  id: number;
  item_id: number;
  answer: number | null;
  comments: string | null;
}

interface ApiResponse {
  id: number;
  is_submitted: boolean;
  additional_comment: string | null;
  updated_at?: string;
  answers: ApiAnswer[];
}

interface FormData {
  assignment_id: number;
  assignment_name: string;
  map_id: number;
  label: string | null;
  accepts_files?: boolean;
  reviewee_name: string | null;
  topic_name: string | null;
  questionnaire: FormQuestionnaire | null;
  response: ApiResponse | null;
}

// ─── Per-item local answer state ──────────────────────────────────────────────

interface LocalAnswer {
  existingId?: number; // Answer record id if it exists in DB
  answer: number | null;
  comments: string;
}

interface ScoreAttribute {
  item_id: number;
  answer: number | null;
  comments: string;
  id?: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Stored item_type spellings vary ("Text field", "Textarea", "Multiple choice"...), so compare normalized.
const norm = (t: string): string => t.replace(/[\s_-]/g, "").toLowerCase();

const isScoredType = (qt: string): boolean => ["criterion", "scale"].includes(norm(qt));

const isSingleLine = (qt: string): boolean => norm(qt) === "textfield";

const isHeader = (qt: string): boolean => norm(qt) === "sectionheader";

// Also matches legacy Expertiza's "UploadFile".
const isUpload = (qt: string): boolean => norm(qt) === "uploadfile";

const isDropdown = (qt: string): boolean => norm(qt) === "dropdown";

const isMulti = (qt: string): boolean => ["checkbox", "multiplechoicecheckbox"].includes(norm(qt));

// Choice items store the picked text in `comments`; multi-select joins with "|".
const CHOICE_SEPARATOR = "|";
const isChoiceType = (qt: string): boolean =>
  isDropdown(qt) || isMulti(qt) || ["multiplechoice", "multiplechoiceradio"].includes(norm(qt));

const parseChoices = (alternatives: string | null): string[] =>
  (alternatives ?? "")
    .split(CHOICE_SEPARATOR)
    .map((c) => c.trim())
    .filter(Boolean);

// ─── Component ────────────────────────────────────────────────────────────────

const ResponsePage: React.FC = () => {
  const { assignmentId, mappingId } = useParams<{ assignmentId: string; mappingId: string }>();
  const [searchParams] = useSearchParams();
  // ?version=<response id> opens one saved review, always read-only.
  const version = searchParams.get("version");
  const navigate = useNavigate();

  const [formData, setFormData] = useState<FormData | null>(null);
  const [responseId, setResponseId] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Map<number, LocalAnswer>>(new Map());
  const [additionalComment, setAdditional] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [filesBusy, setFilesBusy] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // keep a ref to clear the save message timeout
  const saveMsgTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ─── Load form data, create response if none exists ───────────────────────

  useEffect(() => {
    axiosClient
      .get("/responses/form", { params: { map_id: mappingId, response_id: version ?? undefined } })
      .then(async (res) => {
        const data: FormData = res.data;
        setFormData(data);
        await initLocalState(data);
      })
      .catch((err) => {
        if (err?.response?.status === 403 || err?.response?.status === 404) {
          navigate("/student_tasks");
        } else {
          setError("Failed to load review form. Please try again.");
        }
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignmentId, mappingId, version]);

  const initLocalState = useCallback(
    async (data: FormData) => {
      let resp = data.response;

      // If no response exists yet, create one
      if (!resp) {
        try {
          const created = await axiosClient.post("/responses", { response_map_id: data.map_id });
          resp = {
            id: created.data.response.id,
            is_submitted: false,
            additional_comment: null,
            updated_at: created.data.response.updated_at,
            answers: [],
          };
        } catch {
          setError("Could not start review. Please try again.");
          return;
        }
      }

      setResponseId(resp.id);
      setIsSubmitted(Boolean(version) || resp.is_submitted);
      setLastSavedAt(resp.updated_at ?? null);
      setAdditional(resp.additional_comment || "");

      // Build answers map: item_id → LocalAnswer
      const map = new Map<number, LocalAnswer>();
      for (const ans of resp.answers) {
        map.set(ans.item_id, {
          existingId: ans.id,
          answer: ans.answer,
          comments: ans.comments || "",
        });
      }
      // Pre-populate entries for items without saved answers
      if (data.questionnaire) {
        for (const item of data.questionnaire.items) {
          if (!isHeader(item.item_type) && !map.has(item.id)) {
            map.set(item.id, { answer: null, comments: "" });
          }
        }
      }
      setAnswers(map);
    },
    [version]
  );

  // ─── Save draft ───────────────────────────────────────────────────────────

  const buildScoresAttributes = useCallback((): ScoreAttribute[] => {
    const attrs: ScoreAttribute[] = [];
    answers.forEach((local, itemId) => {
      const entry: ScoreAttribute = {
        item_id: itemId,
        answer: local.answer,
        comments: local.comments,
      };
      if (local.existingId !== undefined) entry.id = local.existingId;
      attrs.push(entry);
    });
    return attrs;
  }, [answers]);

  const saveDraft = useCallback(async () => {
    if (!responseId || isSubmitted) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const payload = {
        response: {
          additional_comment: additionalComment,
          scores_attributes: buildScoresAttributes(),
        },
      };
      const saved = await axiosClient.patch(`/responses/${responseId}`, payload);
      // "Save failed" is scoped to the PATCH above; ID-refresh failures are silent.
      setSaveMsg({ type: "ok", text: "Draft saved." });
      const savedAt = saved.data?.response?.updated_at ?? null;
      if (savedAt) setLastSavedAt(savedAt);

      // Recover DB-assigned answer IDs so subsequent saves update rather than duplicate.
      // Prefer IDs embedded in the PATCH response body; fall back to a best-effort GET
      // (the back-end show action may not be authorized, so GET failures are swallowed).
      try {
        const refreshedAnswers: ApiAnswer[] =
          saved.data?.response?.answers ?? saved.data?.answers ?? null;
        const source = refreshedAnswers
          ? refreshedAnswers
          : (await axiosClient.get(`/responses/${responseId}`)).data.answers;
        const newMap = new Map<number, LocalAnswer>();
        for (const a of source as ApiAnswer[]) {
          newMap.set(a.item_id, { existingId: a.id, answer: a.answer, comments: a.comments || "" });
        }
        answers.forEach((local, itemId) => {
          if (!newMap.has(itemId)) newMap.set(itemId, local);
        });
        setAnswers(newMap);
      } catch {
        // ID refresh failed — not user-visible; IDs are recovered on the next save.
      }
    } catch {
      setSaveMsg({ type: "err", text: "Save failed. Please try again." });
    } finally {
      setSaving(false);
      if (saveMsgTimer.current) clearTimeout(saveMsgTimer.current);
      saveMsgTimer.current = setTimeout(() => setSaveMsg(null), 4000);
    }
  }, [responseId, isSubmitted, additionalComment, buildScoresAttributes, answers]);

  // ─── Submit review ────────────────────────────────────────────────────────

  const submitReview = useCallback(async () => {
    if (!responseId || isSubmitted) return;
    if (!window.confirm("Once submitted, you cannot edit this review. Proceed?")) return;

    setSaveMsg(null);
    if (saveMsgTimer.current) clearTimeout(saveMsgTimer.current);

    // save first
    setSubmitting(true);
    try {
      // Another window may have saved since we loaded; stop before ours overwrites it.
      // Compared to the millisecond, as the server does.
      const stored = await axiosClient.get(`/responses/form?map_id=${mappingId}`);
      const storedAt: string | undefined = stored.data.response?.updated_at;
      if (storedAt && lastSavedAt && Date.parse(storedAt) !== Date.parse(lastSavedAt)) {
        setSaveMsg({
          type: "err",
          text: "Your review is out of date. Please refresh and try again.",
        });
        return;
      }

      const saved = await axiosClient.patch(`/responses/${responseId}`, {
        response: {
          additional_comment: additionalComment,
          scores_attributes: buildScoresAttributes(),
        },
      });
      // Our own save moves the timestamp, so submit (and any retry) must use the new one.
      const savedAt: string | undefined = saved.data?.response?.updated_at;
      if (savedAt) setLastSavedAt(savedAt);

      // Refresh answer IDs from the authorized form endpoint before submitting.
      // Without this, a retry after a failed /submit resends answers without IDs,
      // causing Rails nested-attributes to create duplicates.
      const refreshed = await axiosClient.get(`/responses/form?map_id=${mappingId}`);
      const newMap = new Map(answers);
      for (const a of (refreshed.data.response?.answers || []) as ApiAnswer[]) {
        newMap.set(a.item_id, { existingId: a.id, answer: a.answer, comments: a.comments || "" });
      }
      setAnswers(newMap);

      await axiosClient.patch(
        `/responses/${responseId}/submit`,
        savedAt ? { updated_at: savedAt } : {}
      );
      setIsSubmitted(true);
      setSaveMsg({ type: "ok", text: "Review submitted successfully." });
    } catch (err) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        "Submission failed. Please try again.";
      setSaveMsg({ type: "err", text: msg });
    } finally {
      setSubmitting(false);
    }
  }, [
    mappingId,
    responseId,
    isSubmitted,
    lastSavedAt,
    additionalComment,
    buildScoresAttributes,
    answers,
  ]);

  // ─── Render helpers ───────────────────────────────────────────────────────

  const setScore = (itemId: number, score: number) =>
    setAnswers((prev) => {
      const next = new Map(prev);
      const cur = next.get(itemId) || { answer: null, comments: "" };
      next.set(itemId, { ...cur, answer: score });
      return next;
    });

  const setComments = (itemId: number, text: string) =>
    setAnswers((prev) => {
      const next = new Map(prev);
      const cur = next.get(itemId) || { answer: null, comments: "" };
      next.set(itemId, { ...cur, comments: text });
      return next;
    });

  const renderQuestion = (item: FormItem, q: FormQuestionnaire, displayNum: number) => {
    const local = answers.get(item.id) || { answer: null, comments: "" };
    const scored = isScoredType(item.item_type);
    const singleLine = isSingleLine(item.item_type);
    const choices = isChoiceType(item.item_type) ? parseChoices(item.alternatives) : [];
    const multi = isMulti(item.item_type);
    const picked = local.comments.split(CHOICE_SEPARATOR).filter(Boolean);
    const locked = isSubmitted || saving || submitting;

    // An "Upload file" question is shown as the review's file box, at the place the rubric puts it.
    // With several upload questions only the first gets the box; the others show just their text.
    if (isUpload(item.item_type)) {
      if (!formData?.accepts_files) return null;
      const title = `${displayNum}. ${item.txt}`;
      if (q.items.find((i) => isUpload(i.item_type))?.id !== item.id) {
        return (
          <div key={item.id} className={styles.questionBlock}>
            <p className={styles.questionText}>{title}</p>
          </div>
        );
      }
      return (
        <ReviewFiles
          key={item.id}
          title={title}
          mapId={formData.map_id}
          readOnly={isSubmitted}
          disabled={saving || submitting}
          onBusyChange={setFilesBusy}
        />
      );
    }

    if (isHeader(item.item_type)) {
      return (
        <h3 key={item.id} className={styles.rubricName}>
          {item.txt}
        </h3>
      );
    }

    const toggleChoice = (choice: string) =>
      setComments(
        item.id,
        multi
          ? (picked.includes(choice)
              ? picked.filter((c) => c !== choice)
              : [...picked, choice]
            ).join(CHOICE_SEPARATOR)
          : choice
      );

    return (
      <div key={item.id} className={styles.questionBlock}>
        <p className={styles.questionText}>
          <span className={styles.questionSeq}>{displayNum}.</span> {item.txt}
          {scored && item.weight > 1 && (
            <span className={styles.questionWeight}> (weight: {item.weight})</span>
          )}
        </p>

        {scored && (
          <div className={styles.scoreRow}>
            {Array.from(
              { length: q.max_item_score - q.min_item_score + 1 },
              (_, i) => q.min_item_score + i
            ).map((val) => (
              <label key={val} className={styles.radioLabel}>
                <input
                  type="radio"
                  name={`score_${item.id}`}
                  value={val}
                  checked={local.answer === val}
                  onChange={() => setScore(item.id, val)}
                  disabled={isSubmitted || saving || submitting}
                  className={styles.radioInput}
                />
                {val}
              </label>
            ))}
          </div>
        )}

        {choices.length > 0 && isDropdown(item.item_type) && (
          <select
            value={local.comments}
            onChange={(e) => setComments(item.id, e.target.value)}
            disabled={locked}
            className={styles.textField}
          >
            <option value="">Select…</option>
            {choices.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}

        {choices.length > 0 && !isDropdown(item.item_type) && (
          <div className={styles.scoreRow}>
            {choices.map((c) => (
              <label key={c} className={styles.radioLabel}>
                <input
                  type={multi ? "checkbox" : "radio"}
                  name={`choice_${item.id}`}
                  checked={picked.includes(c)}
                  onChange={() => toggleChoice(c)}
                  disabled={locked}
                  className={styles.radioInput}
                />
                {c}
              </label>
            ))}
          </div>
        )}

        {choices.length > 0 ? null : singleLine ? (
          <input
            type="text"
            className={styles.textField}
            value={local.comments}
            onChange={(e) => setComments(item.id, e.target.value)}
            disabled={isSubmitted || saving || submitting}
            placeholder="Comment (optional)"
          />
        ) : isSubmitted ? (
          <div className={styles.readOnlyText}>
            {local.comments || <em className={styles.noCommentPlaceholder}>No comment</em>}
          </div>
        ) : (
          <textarea
            className={styles.commentArea}
            value={local.comments}
            onChange={(e) => setComments(item.id, e.target.value)}
            disabled={saving || submitting}
            placeholder="Comment (optional)"
            rows={3}
          />
        )}
      </div>
    );
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  if (loading) {
    return <div className={styles.loading}>Loading review form…</div>;
  }

  if (error) {
    return (
      <div className={styles.container}>
        <p className={styles.errorMsg}>{error}</p>
        <Link to="/student_tasks" className={styles.backLink}>
          ← Back to Assignments
        </Link>
      </div>
    );
  }

  if (!formData) return null;

  const { assignment_name, reviewee_name, label, topic_name, questionnaire } = formData;

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <h1>
          {isSubmitted ? "View" : "Write"} {label ?? "Response"}
          {reviewee_name ? ` for ${reviewee_name}` : ""}
        </h1>
        <p className={styles.subhead}>
          {assignment_name}
          {topic_name ? ` · ${topic_name}` : ""}
        </p>
      </div>

      {isSubmitted && (
        <div className={styles.submittedBanner}>
          This review has been submitted and is read-only.
        </div>
      )}

      {assignmentId && mappingId && (
        <ReviewSubmission assignmentId={assignmentId} mappingId={mappingId} />
      )}

      {!questionnaire ? (
        <p className={styles.noQuestionnaire}>
          No questionnaire is associated with this assignment yet.
        </p>
      ) : (
        <>
          <div className={styles.rubricHeader}>
            <h2 className={styles.rubricName}>{questionnaire.name}</h2>
            <span className={styles.scoreRange}>
              Score range: {questionnaire.min_item_score}–{questionnaire.max_item_score}
            </span>
          </div>

          {questionnaire.items.map((item, idx) => {
            // Section headers are not numbered, so they must not use up a number.
            const questionNumber = questionnaire.items
              .slice(0, idx + 1)
              .filter((i) => !isHeader(i.item_type)).length;
            return renderQuestion(item, questionnaire, questionNumber);
          })}

          {/* Additional comments */}
          <div className={styles.questionBlock}>
            <p className={styles.questionText}>Additional Comments</p>
            {isSubmitted ? (
              <div className={styles.readOnlyText}>
                {additionalComment || <em className={styles.noCommentPlaceholder}>No comment</em>}
              </div>
            ) : (
              <textarea
                className={styles.commentArea}
                value={additionalComment}
                onChange={(e) => setAdditional(e.target.value)}
                disabled={saving || submitting}
                placeholder="Any overall comments for the author…"
                rows={4}
              />
            )}
          </div>

          {/* Action bar */}
          {!isSubmitted && (
            <div className={styles.actionBar}>
              <button
                className={styles.btnPrimary}
                onClick={saveDraft}
                disabled={saving || submitting}
              >
                {saving ? "Saving…" : "Save Draft"}
              </button>
              <button
                className={styles.btnSubmit}
                onClick={submitReview}
                disabled={saving || submitting || filesBusy}
              >
                {submitting ? "Submitting…" : "Submit Review"}
              </button>
              {saveMsg && (
                <span className={saveMsg.type === "ok" ? styles.saveOk : styles.saveErr}>
                  {saveMsg.text}
                </span>
              )}
            </div>
          )}
          {isSubmitted && saveMsg && (
            <p className={saveMsg.type === "ok" ? styles.saveOk : styles.saveErr}>{saveMsg.text}</p>
          )}
        </>
      )}

      <button type="button" onClick={() => navigate(-1)} className={styles.backLink}>
        ← Back
      </button>
    </div>
  );
};

export default ResponsePage;
