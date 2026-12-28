import { Row as TRow } from "@tanstack/react-table";
import Table from "../../components/Table/Table";
import useAPI from "../../hooks/useAPI";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Col, Container, Row } from "react-bootstrap";
import { IoIosAddCircle } from "react-icons/io";

import { useDispatch, useSelector } from "react-redux";
import { Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import { HttpMethod } from "../../utils/httpMethods";
import { alertActions } from "../../store/slices/alertSlice";
import { RootState } from "../../store/store";
import { IParticipantResponse, ROLE } from "../../utils/interfaces";
import DeleteParticipant from "./ParticipantDelete";
import { transformAssignmentParticipant } from "./participantUtil";
import { participantColumns as PARPTICIPANT_COLUMNS } from "./participantColumns";

/**
 * @author Atharva Thorve on October, 2023
 */

interface IModel {
  type: "student_tasks" | "courses" | "assignments";
  id: Number;
}

const Participants: React.FC<IModel> = () => {
  // One page for both: courses/:courseId/participants and assignments/edit/:assignmentId/participants
  const { assignmentId, courseId } = useParams();
  const listUrl = courseId
    ? `/participants/course/${courseId}`
    : assignmentId && `/participants/assignment/${assignmentId}`;
  const { error, isLoading, data: participantResponse, sendRequest: fetchParticipants } = useAPI();
  const { error: updateError, data: updated, sendRequest: updateAuthorization } = useAPI();
  const { error: copyError, data: copied, sendRequest: copyParticipants } = useAPI();
  const {
    error: assignmentError,
    data: assignmentResponse,
    sendRequest: fetchAssignment,
  } = useAPI();
  const auth = useSelector(
    (state: RootState) => state.authentication,
    (prev, next) => prev.isAuthenticated === next.isAuthenticated
  );
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();

  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState<{
    visible: boolean;
    data?: IParticipantResponse;
  }>({ visible: false });

  useEffect(() => {
    // useAPI keeps each failure in its `error`; the catches only stop unhandled rejections
    if (!showDeleteConfirmation.visible && listUrl)
      fetchParticipants({ url: listUrl }).catch(() => {});
  }, [
    fetchParticipants,
    location,
    showDeleteConfirmation.visible,
    auth.user.id,
    listUrl,
    updated,
    copied,
  ]);

  // The Mentor column only applies to mentored assignments
  useEffect(() => {
    if (assignmentId) fetchAssignment({ url: `/assignments/${assignmentId}` }).catch(() => {});
  }, [assignmentId, fetchAssignment]);

  // Error alerts: an effect per action, so an earlier failure cannot mask a later one. The two
  // loads run together and there is one alert slot, so their messages are shown together.
  const showError = useCallback(
    (message: string | null) => {
      if (message) dispatch(alertActions.showAlert({ variant: "danger", message }));
    },
    [dispatch]
  );
  useEffect(
    () => showError([...new Set([error, assignmentError].filter(Boolean))].join(". ")),
    [error, assignmentError, showError]
  );
  useEffect(() => showError(updateError), [updateError, showError]);
  useEffect(() => showError(copyError), [copyError, showError]);

  useEffect(() => {
    if (copied) {
      dispatch(alertActions.showAlert({ variant: "success", message: copied.data.message }));
    }
  }, [copied, dispatch]);

  const copy = (direction: "copy_from_course" | "copy_to_course") =>
    copyParticipants({
      url: `/participants/assignment/${assignmentId}/${direction}`,
      method: HttpMethod.POST,
    }).catch(() => {});

  const onDeleteParticipantHandler = useCallback(
    () => setShowDeleteConfirmation({ visible: false }),
    []
  );

  const onAuthorizationChange = useCallback(
    (participantId: number, authorization: string) =>
      updateAuthorization({
        url: `/participants/${participantId}/${authorization}`,
        method: HttpMethod.PATCH,
      }).catch(() => {}),
    [updateAuthorization]
  );

  const onDeleteHandle = useCallback(
    (row: TRow<IParticipantResponse>) =>
      setShowDeleteConfirmation({ visible: true, data: row.original }),
    []
  );

  const tableColumns = useMemo(
    () =>
      PARPTICIPANT_COLUMNS({
        onAuthorizationChange,
        onDelete: onDeleteHandle,
        showMentor: !!assignmentResponse?.data?.has_mentors,
      }),
    [assignmentResponse, onAuthorizationChange, onDeleteHandle]
  );

  const tableData = useMemo(
    () =>
      isLoading || !Array.isArray(participantResponse?.data)
        ? []
        : participantResponse!.data.map(transformAssignmentParticipant),
    [participantResponse?.data, isLoading]
  );

  return (
    <>
      <Outlet />
      <main>
        <Container fluid className="px-md-4">
          <Row className="mt-md-2 mb-md-2">
            <Col className="text-center">
              <h2>Manage {courseId ? "Course " : ""}Participants</h2>
            </Col>
            <hr />
          </Row>
          <Row>
            <Col className="d-flex justify-content-end align-items-center gap-2">
              {!courseId && assignmentResponse?.data?.course_id && (
                <>
                  <Button variant="outline-success" onClick={() => copy("copy_from_course")}>
                    Copy participants from course
                  </Button>
                  <Button variant="outline-success" onClick={() => copy("copy_to_course")}>
                    Copy participants to course
                  </Button>
                </>
              )}
              <Button
                variant="link"
                onClick={() => navigate("new")}
                title="Add Participant"
                aria-label="Add Participant"
                className="p-0"
              >
                <IoIosAddCircle size={38} color="#2e8b3e" />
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
              showColumnFilter={true}
              tableStyle={{ tableLayout: "auto" }} // fixed layout ignores widths under grouped headers
              columnVisibility={{
                id: false,
                institution: auth.user.role === ROLE.SUPER_ADMIN.valueOf(),
              }}
            />
          </Row>
        </Container>
      </main>
    </>
  );
};

// Remounts per course or assignment, so rows and buttons never carry over from the last one
const ParticipantsRoute: React.FC<IModel> = (props) => {
  const { assignmentId, courseId } = useParams();
  return <Participants key={courseId ? `course-${courseId}` : assignmentId} {...props} />;
};

export default ParticipantsRoute;
