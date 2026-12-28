import { ColumnDef, createColumnHelper } from "@tanstack/react-table";
import React, { useEffect, useMemo, useState } from "react";
import { Button, Col, Container, Modal, Row, Spinner } from "react-bootstrap";
import { BsGraphUp } from "react-icons/bs";
import { useLoaderData, useParams } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Table from "../../components/Table/Table";
import useAPI from "../../hooks/useAPI";

/** The parts of a `team_scores` entry (GET /grades/:id/view_all_scores) this page reads. */
type TeamScore = {
  readonly avg_score_of_our_work: number | null;
  readonly min_score_of_our_work: number | null;
  readonly max_score_of_our_work: number | null;
  readonly team_members: {
    readonly team_name: string;
    readonly grade: number | null;
    readonly comment: string | null;
    readonly members: readonly { readonly name: string; readonly username: string }[];
  };
};

type ScoreRow = {
  readonly team: string;
  readonly members: string;
  readonly average: number | null;
  readonly range: string;
  readonly grade: number | null;
  readonly comment: string;
};

const EMPTY = "—";

const toRow = (score: TeamScore): ScoreRow => {
  const { team_name, members, grade, comment } = score.team_members;
  const { min_score_of_our_work: min, max_score_of_our_work: max } = score;
  return {
    team: team_name,
    members: members.map((member) => member.name || member.username).join("; "),
    average: score.avg_score_of_our_work,
    range: min === null || max === null ? EMPTY : `${min}% – ${max}%`,
    grade,
    comment: comment ?? "",
  };
};

const columnHelper = createColumnHelper<ScoreRow>();

const columns = [
  columnHelper.accessor("team", { header: "Team" }),
  columnHelper.accessor("members", { header: "Members" }),
  columnHelper.accessor("average", {
    header: "Average Peer Score",
    cell: (info) => (info.getValue() === null ? EMPTY : `${info.getValue()}%`),
  }),
  columnHelper.accessor("range", { header: "Peer Score Range" }),
  columnHelper.accessor("grade", {
    header: "Instructor grade",
    cell: (info) => info.getValue() ?? EMPTY,
  }),
  columnHelper.accessor("comment", { header: "Instructor comment" }),
] as ColumnDef<ScoreRow>[];

const ViewScores: React.FC = () => {
  const { id } = useParams();
  const assignment = useLoaderData() as { readonly name?: string };
  const { data: response, error, isLoading, sendRequest: fetchScores } = useAPI();
  const [showGraph, setShowGraph] = useState(false);

  useEffect(() => {
    // useAPI keeps the message in `error`; the catch only stops an unhandled rejection
    fetchScores({ url: `/grades/${id}/view_all_scores` }).catch(() => {});
  }, [fetchScores, id]);

  const rows = useMemo<ScoreRow[]>(
    () => ((response?.data?.team_scores ?? []) as TeamScore[]).map(toRow),
    [response]
  );

  return (
    <Container fluid className="px-md-4">
      <Row className="mt-2 mb-2">
        <Col className="text-center">
          <h2>View Scores - {assignment.name}</h2>
        </Col>
        <hr />
      </Row>
      {error && <p className="text-danger">{error}</p>}
      {isLoading && <Spinner animation="border" role="status" aria-label="Loading scores" />}
      {!isLoading && !error && response && rows.length === 0 && (
        <p>No teams are defined for this assignment.</p>
      )}
      {rows.length > 0 && (
        <>
          <Button variant="outline-info" className="mb-2" onClick={() => setShowGraph(true)}>
            <BsGraphUp /> View Graph
          </Button>
          <Table data={rows} columns={columns} />
        </>
      )}
      <Modal show={showGraph} onHide={() => setShowGraph(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Average peer score by team</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={rows}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="team" />
              <YAxis domain={[0, 100]} unit="%" />
              <Tooltip />
              <Bar dataKey="average" name="Average peer score" fill="#8884d8" />
            </BarChart>
          </ResponsiveContainer>
        </Modal.Body>
      </Modal>
    </Container>
  );
};

// Remounts per assignment, so one assignment's scores (or a late response) never show under another
const ViewScoresRoute: React.FC = () => <ViewScores key={useParams().id} />;

export default ViewScoresRoute;
