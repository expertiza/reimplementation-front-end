import React, { useEffect, useState } from "react";
import { Button, Container, Spinner, Table } from "react-bootstrap";
import { Link, useLoaderData, useParams } from "react-router-dom";
import {
  formatFileSize,
  getFileIcon,
  listAssignmentSubmissions,
  saveTeamFileToDisk,
} from "./SubmittedContentUtil";
import { ISubmittedFile, ITeamSubmission } from "../../types/SubmittedContent";

/**
 * Every team's submission for one assignment (Etc tab → View submissions), like
 * list_submissions in the old Expertiza: topic, team, members, and a Submission column with
 * the team's hyperlinks and files.
 * Files are the ones in each team's top folder right now, downloadable by staff.
 */
const ViewSubmissions: React.FC = () => {
  const { id } = useParams();
  const assignment = useLoaderData() as { name?: string };
  const [teams, setTeams] = useState<ITeamSubmission[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    listAssignmentSubmissions(id)
      .then((data) => {
        if (!cancelled) setTeams(data);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Same as the Your work page: files only live in the team's top folder
  const handleDownload = async (team: ITeamSubmission, file: ISubmittedFile) => {
    if (!id) return;
    setDownloadError(null);
    try {
      await saveTeamFileToDisk(id, team.id, file.name, "/");
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : "Failed to download file.");
    }
  };

  // Only show the Topic column when at least one team holds a topic
  const showTopics = !!teams?.some((team) => team.topic);

  const renderBody = () => {
    if (error) return <p className="text-danger">Could not load submissions: {error}</p>;
    if (!teams)
      return <Spinner animation="border" role="status" aria-label="Loading submissions" />;
    if (teams.length === 0)
      return <p className="text-muted">No teams have been created for this assignment yet.</p>;

    return (
      <Table striped bordered hover responsive size="sm">
        <thead>
          <tr>
            {showTopics && <th style={{ width: "15%" }}>Topic</th>}
            <th style={{ width: "15%" }}>Team</th>
            <th style={{ width: "20%" }}>Members</th>
            <th>Submission</th>
            {/* No visible header, like the old Expertiza; named for screen readers */}
            <th style={{ width: "10%" }}>
              <span className="visually-hidden">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {teams.map((team) => (
            <tr key={team.id}>
              {showTopics && (
                <td>
                  {team.topic ? (
                    [team.topic.identifier, team.topic.name].filter(Boolean).join(" - ")
                  ) : (
                    <span className="text-muted">No topic</span>
                  )}
                </td>
              )}
              <td className="text-break">{team.name}</td>
              <td>
                {team.members.length === 0 ? (
                  <span className="text-muted">No members</span>
                ) : (
                  <ul className="list-unstyled mb-0">
                    {team.members.map((member) => (
                      <li key={member.username}>
                        {member.name} <span className="text-muted">({member.username})</span>
                      </li>
                    ))}
                  </ul>
                )}
              </td>
              {/* One Submission column (the old Expertiza called it Links): hyperlinks, then the files table */}
              <td>
                {team.hyperlinks.length === 0 && team.files.length === 0 && (
                  <span className="text-muted">No submission</span>
                )}
                {team.hyperlinks.length > 0 && (
                  <ul className="list-unstyled mb-2">
                    {team.hyperlinks.map((url) => (
                      <li key={url} className="text-break">
                        <a href={url} target="_blank" rel="noopener noreferrer">
                          {url}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
                {team.files.length > 0 && (
                  <Table bordered size="sm" className="mb-0">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th style={{ width: "15%" }}>Size</th>
                        <th style={{ width: "30%" }}>Last modified</th>
                      </tr>
                    </thead>
                    <tbody>
                      {team.files.map((file) => (
                        <tr key={file.name}>
                          <td className="text-break">
                            {getFileIcon(file.name)}{" "}
                            <Button
                              variant="link"
                              className="p-0 align-baseline text-start text-break"
                              title={`Download ${file.name}`}
                              onClick={() => handleDownload(team, file)}
                            >
                              {file.name}
                            </Button>
                          </td>
                          <td>{formatFileSize(file.size)}</td>
                          <td>{new Date(file.modified_at).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
              </td>
              <td>
                <Link to={`/assignments/edit/${id}/viewsubmissions/${team.id}/history`}>
                  History
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    );
  };

  return (
    <Container className="mt-4">
      <h1 className="mb-4">View Submissions{assignment?.name ? ` - ${assignment.name}` : ""}</h1>
      {downloadError && <p className="text-danger">{downloadError}</p>}
      {renderBody()}
    </Container>
  );
};

export default ViewSubmissions;
