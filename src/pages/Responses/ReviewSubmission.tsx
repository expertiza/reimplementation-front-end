import React, { useEffect, useState } from "react";
import { Table } from "react-bootstrap";
import { formatFileSize, getFileIcon, listReviewFiles } from "../Assignments/SubmittedContentUtil";
import { IListFilesResponse } from "../../types/SubmittedContent";
import styles from "./ResponsePage.module.css";
import workStyles from "../Assignments/SubmittedContent.module.css";

interface ReviewSubmissionProps {
  assignmentId: string;
  mappingId: string;
}

/**
 * Read-only view of the reviewee team's submission (files and hyperlinks), shown above the
 * rubric like the review page in the old Expertiza. Like the Your work page, only the team's
 * top folder is listed: nothing in the UI creates subfolders.
 */
const ReviewSubmission: React.FC<ReviewSubmissionProps> = ({ assignmentId, mappingId }) => {
  const [listing, setListing] = useState<IListFilesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listReviewFiles(assignmentId, mappingId)
      .then((data) => {
        if (!cancelled) setListing(data);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [assignmentId, mappingId]);

  if (error) {
    return (
      <div className={styles.submission}>
        <h2 className={styles.submissionTitle}>Submission</h2>
        <p className={styles.errorMsg}>Could not load the submission: {error}</p>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className={styles.submission}>
        <h2 className={styles.submissionTitle}>Submission</h2>
        <p className={styles.submissionEmpty}>Loading submission…</p>
      </div>
    );
  }

  const { hyperlinks, files } = listing;

  // Files, then Hyperlinks, laid out like the Your work page (without its actions)
  return (
    <div className={styles.submission}>
      <h2 className={styles.submissionTitle}>Submission</h2>

      <h5>
        Files&nbsp;<span className={workStyles.count}>{files.length}</span>
      </h5>
      {files.length === 0 ? (
        <p className="text-muted">No files submitted yet.</p>
      ) : (
        <Table striped bordered hover responsive size="sm">
          <thead>
            <tr>
              <th>Name</th>
              <th style={{ width: "90px" }}>Size</th>
              <th style={{ width: "180px" }}>Last modified</th>
            </tr>
          </thead>
          <tbody>
            {files.map((file) => (
              <tr key={file.name}>
                <td>
                  {getFileIcon(file.name)} {file.name}
                </td>
                <td>{formatFileSize(file.size)}</td>
                <td>{new Date(file.modified_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <h5>
        Hyperlinks&nbsp;<span className={workStyles.count}>{hyperlinks.length}</span>
      </h5>
      {hyperlinks.length === 0 ? (
        <p className="text-muted">No hyperlinks submitted yet.</p>
      ) : (
        <Table striped bordered hover responsive size="sm">
          <tbody>
            {hyperlinks.map((url) => (
              <tr key={url}>
                <td>
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    {url}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
};

export default ReviewSubmission;
