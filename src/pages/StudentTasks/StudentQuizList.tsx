/**
 * StudentQuizList — quizzes assigned to the student for one assignment.
 * Reached from StudentTaskDetail "Take quiz"; each row opens the shared response form.
 */
import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import axiosClient from "utils/axios_client";
import styles from "./StudentReviewList.module.css";

type QuizStatus = "not_started" | "in_progress" | "completed";

type QuizEntry = {
  mapping_id: number;
  quiz_name: string | null;
  status: QuizStatus;
};

type QuizListData = {
  assignment_id: number;
  assignment_name: string;
  quizzes: readonly QuizEntry[];
};

const STATUS_LABEL: Record<QuizStatus, string> = {
  not_started: "Not Started",
  in_progress: "In Progress",
  completed: "Completed",
};

const ACTION_LABEL: Record<QuizStatus, string> = {
  not_started: "Take quiz",
  in_progress: "Continue",
  completed: "View",
};

const StudentQuizList: React.FC = () => {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<QuizListData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    axiosClient
      .get<QuizListData>(`/assignments/${assignmentId}/student_quizzes/list`)
      .then((res) => setData(res.data))
      .catch((err) => {
        const status = err?.response?.status;
        if (status === 403 || status === 404) navigate("/");
        else setError("Failed to load quizzes. Please try again.");
      });
  }, [assignmentId, navigate]);

  if (error) return <div className={styles.container}>{error}</div>;
  if (!data) return <div className={styles.container}>Loading quizzes…</div>;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1>Quizzes for &ldquo;{data.assignment_name}&rdquo;</h1>
      </div>
      {data.quizzes.length === 0 ? (
        <p>No quizzes have been assigned to you.</p>
      ) : (
        <table className={styles.reviewTable}>
          <thead>
            <tr>
              <th>#</th>
              <th>Quiz</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {data.quizzes.map((q, idx) => (
              <tr key={q.mapping_id}>
                <td>{idx + 1}</td>
                <td>{q.quiz_name ?? "—"}</td>
                <td>{STATUS_LABEL[q.status]}</td>
                <td>
                  <Link
                    to={`/assignments/${data.assignment_id}/responses/${q.mapping_id}`}
                    className={styles.actionLink}
                  >
                    {ACTION_LABEL[q.status]}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default StudentQuizList;
