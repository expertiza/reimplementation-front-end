import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Container, Spinner } from "react-bootstrap";
import { Link, useLoaderData, useParams } from "react-router-dom";
import { createColumnHelper } from "@tanstack/react-table";
import Table from "../../components/Table/Table";
import {
  formatFileSize,
  getFileIcon,
  listAssignmentSubmissions,
  saveTeamFileToDisk,
} from "./SubmittedContentUtil";
import { ISubmittedFile, ITeamSubmission } from "../../types/SubmittedContent";

const columnHelper = createColumnHelper<ITeamSubmission>();

// "#devops - DevOps", or "" when the team holds no topic
const topicLabel = (team: ITeamSubmission) =>
  team.topic ? [team.topic.identifier, team.topic.name].filter(Boolean).join(" - ") : "";

// Natural order, so "Team 8" comes before "Team 16"
const compareText = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

/**
 * Every team's submission for one assignment (Etc tab → View submissions): one row per team
 * with its topic, members, hyperlinks and files, and a link to its submission history.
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
    // Clear the previous assignment's teams and errors first. If the app navigates from one
    // assignment's View Submissions page straight to another's through React Router (a <Link>,
    // navigate() or back/forward, so no full reload), this component is reused and keeps its
    // state, so without this the old rows would show until the new list loads and an old
    // error would never clear.
    setTeams(null);
    setError(null);
    setDownloadError(null);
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
  const handleDownload = useCallback(
    async (team: ITeamSubmission, file: ISubmittedFile) => {
      if (!id) return;
      setDownloadError(null);
      try {
        await saveTeamFileToDisk(id, team.id, file.name, "/");
      } catch (err) {
        setDownloadError(err instanceof Error ? err.message : "Failed to download file.");
      }
    },
    [id]
  );

  // Only show the Topic column when at least one team holds a topic
  const showTopics = !!teams?.some((team) => team.topic);

  // Initial row order: by topic, and by team name among teams with the same topic.
  // Teams without a topic come first. Clicking on a header sorts the teams based on that
  // header.
  const sortedTeams = useMemo(
    () =>
      [...(teams ?? [])].sort(
        (a, b) => compareText(topicLabel(a), topicLabel(b)) || compareText(a.name, b.name)
      ),
    [teams]
  );

  const columns = useMemo(
    () => [
      columnHelper.accessor(topicLabel, {
        id: "topic",
        header: "Topic",
        meta: { width: "12%" },
        cell: (info) => info.getValue() || <span className="text-muted">No topic</span>,
      }),
      columnHelper.accessor("name", {
        header: "Team",
        meta: { width: "12%" },
      }),
      // A cell can list several members, so there is no single value to sort by. Not sortable.
      columnHelper.display({
        id: "members",
        header: "Members",
        enableSorting: false,
        meta: { width: "16%" },
        cell: ({ row }) =>
          row.original.members.length === 0 ? (
            <span className="text-muted">No members</span>
          ) : (
            <ul className="list-unstyled mb-0">
              {row.original.members.map((member) => (
                <li key={member.username}>
                  {member.name} <span className="text-muted">({member.username})</span>
                </li>
              ))}
            </ul>
          ),
      }),
      // The team's submitted URLs, opened in a new tab. Not sortable.
      columnHelper.display({
        id: "hyperlinks",
        header: "Hyperlinks",
        enableSorting: false,
        meta: { width: "18%" },
        cell: ({ row }) =>
          row.original.hyperlinks.length === 0 ? (
            <span className="text-muted">No hyperlinks</span>
          ) : (
            <ul className="list-unstyled mb-0">
              {row.original.hyperlinks.map((url) => (
                <li key={url} className="text-break">
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    {url}
                  </a>
                </li>
              ))}
            </ul>
          ),
      }),
      // The files in the team's top folder, each with its size and date in brackets;
      // clicking a name downloads it. Not sortable.
      columnHelper.display({
        id: "files",
        header: "Files",
        enableSorting: false,
        cell: ({ row }) => {
          const team = row.original;
          if (team.files.length === 0) return <span className="text-muted">No files</span>;
          return (
            <ul className="list-unstyled mb-0">
              {team.files.map((file) => (
                <li key={file.name} className="text-break">
                  {getFileIcon(file.name)}{" "}
                  <Button
                    variant="link"
                    className="p-0 align-baseline text-start text-break"
                    title={`Download ${file.name}`}
                    onClick={() => handleDownload(team, file)}
                  >
                    {file.name}
                  </Button>{" "}
                  <span className="text-muted">
                    ({formatFileSize(file.size)}, {new Date(file.modified_at).toLocaleString()})
                  </span>
                </li>
              ))}
            </ul>
          );
        },
      }),
      // The History link speaks for itself, so the header is only for screen readers.
      // Not sortable.
      columnHelper.display({
        id: "history",
        header: () => <span className="visually-hidden">Actions</span>,
        enableSorting: false,
        meta: { width: "8%" },
        cell: ({ row }) => (
          <Link to={`/assignments/edit/${id}/viewsubmissions/${row.original.id}/history`}>
            History
          </Link>
        ),
      }),
    ],
    [id, handleDownload]
  );

  const renderBody = () => {
    if (error) return <p className="text-danger">Could not load submissions: {error}</p>;
    if (!teams)
      return <Spinner animation="border" role="status" aria-label="Loading submissions" />;
    if (teams.length === 0)
      return <p className="text-muted">No teams have been created for this assignment yet.</p>;

    return (
      <Table
        data={sortedTeams}
        columns={columns}
        columnVisibility={{ topic: showTopics }}
        showPagination={false}
        bordered
        getRowId={(team) => String(team.id)}
      />
    );
  };

  return (
    <Container className="mt-4">
      <h1 className="text-dark ps-0 mb-4" style={{ fontSize: "2rem", fontWeight: "600" }}>
        View Submissions{assignment?.name ? ` - ${assignment.name}` : ""}
      </h1>
      {downloadError && <p className="text-danger">{downloadError}</p>}
      {renderBody()}
    </Container>
  );
};

export default ViewSubmissions;
