import React, { useEffect, useState } from "react";
import { Table } from "react-bootstrap";
import { formatFileSize, getFileIcon, listReviewFiles } from "../Assignments/SubmittedContentUtil";
import { IListFilesResponse } from "../../types/SubmittedContent";
import styles from "./ResponsePage.module.css";

interface ReviewSubmissionProps {
  assignmentId: string;
  mappingId: string;
}

/**
 * Read-only view of the reviewee team's submission (hyperlinks and files), shown above the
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

  return (
    <div className={styles.submission}>
      <h2 className={styles.submissionTitle}>Submission</h2>

      {hyperlinks.length === 0 && files.length === 0 ? (
        <p className={styles.submissionEmpty}>No submission</p>
      ) : (
        <>
          {hyperlinks.length > 0 && (
            <ul className={styles.submissionLinks}>
              {hyperlinks.map((url) => (
                <li key={url}>
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    {url}
                  </a>
                </li>
              ))}
            </ul>
          )}

          {files.length > 0 && (
            <Table striped bordered size="sm" responsive>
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
        </>
      )}
    </div>
  );
};

export default ReviewSubmission;
