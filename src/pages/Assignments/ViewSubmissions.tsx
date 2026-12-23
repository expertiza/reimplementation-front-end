import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Container, Spinner, Table as BTable } from "react-bootstrap";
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

  // Starts sorted by the first column like the old page: topic, then team name.
  // Clicking a header re-sorts from there.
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
        meta: { width: "15%" },
        cell: (info) => info.getValue() || <span className="text-muted">No topic</span>,
      }),
      columnHelper.accessor("name", {
        header: "Team",
        meta: { width: "15%" },
      }),
      // A cell can list several members, so there is no single value to sort by. Not sortable.
      columnHelper.display({
        id: "members",
        header: "Members",
        enableSorting: false,
        meta: { width: "20%" },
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
      // One Submission column (the old Expertiza called it Links): hyperlinks, then the files
      // table. Not sortable.
      columnHelper.display({
        id: "submission",
        header: "Submission",
        enableSorting: false,
        cell: ({ row }) => {
          const team = row.original;
          if (team.hyperlinks.length === 0 && team.files.length === 0) {
            return <span className="text-muted">No submission</span>;
          }
          return (
            <>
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
                <BTable bordered size="sm" className="mb-0">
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
                </BTable>
              )}
            </>
          );
        },
      }),
      // No visible header, like the old Expertiza; named for screen readers. Not sortable.
      columnHelper.display({
        id: "history",
        header: () => <span className="visually-hidden">Actions</span>,
        enableSorting: false,
        meta: { width: "10%" },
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
