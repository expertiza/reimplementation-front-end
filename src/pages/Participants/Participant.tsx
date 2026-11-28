import { Row as TRow } from "@tanstack/react-table";
import Table from "../../components/Table/Table";
import useAPI from "../../hooks/useAPI";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Col, Container, Row } from "react-bootstrap";

import { useDispatch, useSelector } from "react-redux";
import { Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import { alertActions } from "../../store/slices/alertSlice";
import { RootState } from "../../store/store";
import { IParticipantResponse, ROLE } from "../../utils/interfaces";
import ImportModal from "../../components/Modals/ImportModal";
import ExportModal from "../../components/Modals/ExportModal";
import DeleteParticipant from "./ParticipantDelete";
import { participantColumns as PARPTICIPANT_COLUMNS } from "./participantColumns";

/**
 * @author Atharva Thorve on October, 2023
 */

// Same look as the "Import users | Export users" links on the Users page
const toolbarLink: React.CSSProperties = {
  fontFamily: "verdana, arial, helvetica, sans-serif",
  fontSize: "13px",
  lineHeight: "30px",
  color: "#8b5e3c",
  background: "transparent",
  border: "none",
  padding: 0,
  margin: 0,
  cursor: "pointer",
  textDecoration: "none",
};
const pipe: React.CSSProperties = { margin: "0 8px", color: "#8b5e3c" };

interface IModel {
  type: "student_tasks" | "courses" | "assignments";
  id: Number;
}

const Participants: React.FC<IModel> = ({ type, id }) => {
  const { error, isLoading, data: participantResponse, sendRequest: fetchParticipants } = useAPI();
  const auth = useSelector(
    (state: RootState) => state.authentication,
    (prev, next) => prev.isAuthenticated === next.isAuthenticated
  );
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { assignmentId } = useParams();
  const [showImportModal, setShowImportModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  // Bumped after an import so the list below refetches
  const [refreshKey, setRefreshKey] = useState(0);

  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState<{
    visible: boolean;
    data?: IParticipantResponse;
  }>({ visible: false });

  useEffect(() => {
    if (showDeleteConfirmation.visible) return;
    // Backend exposes participants per assignment at /participants/assignment/:assignment_id
    const url = assignmentId
      ? `/participants/assignment/${assignmentId}`
      : `/participants/${type}/${id}`;
    fetchParticipants({ url });
  }, [fetchParticipants, location, showDeleteConfirmation.visible, auth.user.id, type, id, assignmentId, refreshKey]);

  // Error alert
  useEffect(() => {
    if (error) {
      dispatch(alertActions.showAlert({ variant: "danger", message: error }));
    }
  }, [error, dispatch]);

  const onDeleteParticipantHandler = useCallback(
    () => setShowDeleteConfirmation({ visible: false }),
    []
  );

  const onEditHandle = useCallback(
    // Relative to the current participants route, like the "new" button
    (row: TRow<IParticipantResponse>) => navigate(`edit/${row.original.id}`),
    [navigate]
  );

  const onDeleteHandle = useCallback(
    (row: TRow<IParticipantResponse>) =>
      setShowDeleteConfirmation({ visible: true, data: row.original }),
    []
  );

  const tableColumns = useMemo(
    () => PARPTICIPANT_COLUMNS(onEditHandle, onDeleteHandle),
    [onDeleteHandle, onEditHandle]
  );

  // The backend nests user details under `user`; the table columns expect them at the top level.
  const tableData = useMemo(() => {
    const rows = participantResponse?.data;
    if (isLoading || !Array.isArray(rows)) return [];
    // Newest first, so participants that were just added or imported show up on the first page
    const newestFirst = [...rows].sort((a: any, b: any) => (b.id ?? 0) - (a.id ?? 0));
    return newestFirst.map((p: any) => {
      const u = p.user || {};
      return {
        ...p,
        name: u.name ?? p.name,
        full_name: u.full_name ?? p.full_name,
        email: u.email ?? p.email,
        role: u.role ?? p.role,
        parent: u.parent ?? p.parent,
        institution: u.institution ?? p.institution,
        email_on_review: u.email_on_review ?? p.email_on_review,
        email_on_submission: u.email_on_submission ?? p.email_on_submission,
        email_on_review_of_review: u.email_on_review_of_review ?? p.email_on_review_of_review,
      };
    });
  }, [participantResponse?.data, isLoading]);

  return (
    <>
      <Outlet />
      <main>
        <Container fluid className="px-md-4">
          <Row className="mt-md-2 mb-md-2">
            <Col className="text-center">
              <h2>Manage Participants</h2>
            </Col>
            <hr />
          </Row>
          <Row>
            {assignmentId && (
              <Col>
                <button style={toolbarLink} onClick={() => setShowImportModal(true)}>
                  Import participants
                </button>
                <span style={pipe}>|</span>
                <button style={toolbarLink} onClick={() => setShowExportModal(true)}>
                  Export participants
                </button>
              </Col>
            )}
            <Col md={{ span: 1, offset: 11 }}>
              <Button className="btn btn-md" variant="success" onClick={() => navigate("new")}>
                <img src="/assets/icons/add-participant-24.png" alt="Add" width="16" height="16" />{" "}
                Add
              </Button>
            </Col>
            {showDeleteConfirmation.visible && (
              <DeleteParticipant
                participantData={showDeleteConfirmation.data!}
                onClose={onDeleteParticipantHandler}
              />
            )}
          </Row>
          <Row>
            <Table
              data={tableData}
              columns={tableColumns}
              columnVisibility={{
                id: false,
                institution: auth.user.role === ROLE.SUPER_ADMIN.valueOf(),
              }}
            />
          </Row>
        </Container>
      </main>
      {assignmentId && (
        <>
          <ImportModal
            show={showImportModal}
            onHide={() => {
              setShowImportModal(false);
              setRefreshKey((k) => k + 1);
            }}
            modelClass="AssignmentParticipant"
            extraParams={{ assignment_id: assignmentId }}
          />
          <ExportModal
            show={showExportModal}
            onHide={() => setShowExportModal(false)}
            modelClass="AssignmentParticipant"
            extraParams={{ assignment_id: assignmentId }}
          />
        </>
      )}
    </>
  );
};

export default Participants;
