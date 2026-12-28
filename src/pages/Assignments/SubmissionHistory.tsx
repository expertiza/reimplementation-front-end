import React, { useEffect, useState } from "react";
import { Container, Spinner, Table } from "react-bootstrap";
import { Link, useParams } from "react-router-dom";
import { getSubmissionHistory } from "./SubmittedContentUtil";
import { ISubmissionHistoryResponse } from "../../types/SubmittedContent";

/**
 * One team's submission records, oldest first (View Submissions → History): each file
 * upload and hyperlink added or removed, with who did it and when. Only uploads and hyperlink
 * changes are recorded, so deleted files still show up here as "Submit File".
 */
const SubmissionHistory: React.FC = () => {
  const { id, teamId } = useParams();
  const [history, setHistory] = useState<ISubmissionHistoryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id || !teamId) return;
    // Clear the previous team's records and errors first. If the app navigates from one
    // team's History page straight to another's through React Router (a <Link>, navigate()
    // or back/forward, so no full reload), this component is reused and keeps its state, so
    // without this the old records would show until the new ones load and an old error would
    // never clear.
    setHistory(null);
    setError(null);
    let cancelled = false;
    getSubmissionHistory(id, teamId)
      .then((data) => {
        if (!cancelled) setHistory(data);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [id, teamId]);

  const renderBody = () => {
    if (error) return <p className="text-danger">Could not load the history: {error}</p>;
    if (!history) return <Spinner animation="border" role="status" aria-label="Loading history" />;
    if (history.records.length === 0)
      return <p className="text-muted">This team has not submitted anything yet.</p>;

    return (
      <Table striped bordered hover responsive size="sm">
        <thead>
          <tr>
            <th style={{ width: "20%" }}>Operation</th>
            <th style={{ width: "15%" }}>User</th>
            <th>Content</th>
            <th style={{ width: "20%" }}>Created</th>
          </tr>
        </thead>
        <tbody>
          {history.records.map((record) => (
            <tr key={record.id}>
              <td>{record.operation}</td>
              <td>{record.user}</td>
              <td className="text-break">
                {record.record_type === "hyperlink" ? (
                  <a href={record.content} target="_blank" rel="noopener noreferrer">
                    {record.content}
                  </a>
                ) : (
                  record.content
                )}
              </td>
              <td>{new Date(record.created_at).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    );
  };

  return (
    <Container className="mt-4">
      <Link to={`/assignments/edit/${id}/viewsubmissions`}>Back to submissions</Link>
      <h1
        className={`text-dark ps-0 mt-2 ${history ? "mb-1" : "mb-4"}`}
        style={{ fontSize: "2rem", fontWeight: "600" }}
      >
        Submission History{history ? ` - ${history.team.name}` : ""}
      </h1>
      {/* Team ID under the title, since team names can repeat across assignments */}
      {history && <p className="text-muted mb-4">Team ID: {history.team.id}</p>}
      {renderBody()}
    </Container>
  );
};

export default SubmissionHistory;
