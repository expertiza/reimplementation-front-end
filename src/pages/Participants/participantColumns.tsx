import { createColumnHelper, Row } from "@tanstack/react-table";
import { Button, Form, OverlayTrigger, Tooltip } from "react-bootstrap";
import { Link } from "react-router-dom";
import { IParticipantResponse as IParticipant } from "../../utils/interfaces";
import { authorizationOptions } from "./participantUtil";

// Tick for true, red cross for false (same as the questionnaire details modal).
const tickCell = (label: string) => (info: { getValue: () => unknown }) =>
  info.getValue() ? (
    <img
      src={"/assets/icons/Check-icon.png"}
      alt={label}
      style={{ width: "18px", height: "18px" }}
    />
  ) : (
    <span role="img" aria-label={`Not ${label.toLowerCase()}`} style={{ fontSize: "14px" }}>
      ❌
    </span>
  );

type Fn = (row: Row<IParticipant>) => void;
const columnHelper = createColumnHelper<IParticipant>();
type ColumnOptions = {
  readonly onAuthorizationChange: (participantId: number, authorization: string) => void;
  readonly onDelete: Fn;
  /** Mentoring applies to assignments only. */
  readonly showMentor: boolean;
};

// Tick columns for a user's email preferences and a participant's permissions
const flagColumn = (
  key:
    | "email_on_review"
    | "email_on_submission"
    | "can_submit"
    | "can_review"
    | "can_take_quiz"
    | "can_mentor",
  header: string,
  label: string
) =>
  columnHelper.accessor(key, {
    cell: tickCell(label),
    header,
    meta: { width: "1%", whiteSpace: "nowrap", style: { paddingInline: "14px" } }, // header text plus padding
    enableSorting: false,
    enableColumnFilter: false,
    enableGlobalFilter: false,
  });

export const participantColumns = ({
  onAuthorizationChange,
  onDelete,
  showMentor,
}: ColumnOptions) => [
  columnHelper.accessor("id", {
    header: "Id",
    enableColumnFilter: false,
    enableSorting: false,
  }),

  columnHelper.accessor("username", {
    header: "Username",
    enableSorting: true,
    cell: ({ getValue }) => (
      <Link to="/impersonate" state={{ username: getValue() }} title={`Impersonate ${getValue()}`}>
        {getValue()}
      </Link>
    ),
  }),

  columnHelper.accessor("name", {
    header: "Name",
    enableSorting: true,
    enableMultiSort: true,
    cell: ({ row, getValue }) => (
      <Link to={`/users/edit/${row.original.userId}`}>{getValue()}</Link>
    ),
  }),

  columnHelper.accessor("email", {
    header: "Email",
    cell: ({ getValue }) => <a href={`mailto:${getValue()}`}>{getValue()}</a>,
  }),

  columnHelper.accessor("role.name", {
    id: "role",
    header: "User Role", // "Role" is the participant role below
    enableColumnFilter: false,
  }),

  columnHelper.accessor("parent.name", {
    id: "parent",
    header: "Parent",
    enableColumnFilter: false,
  }),

  columnHelper.group({
    id: "email_preferences",
    header: "Email Preferences",
    columns: [
      flagColumn("email_on_review", "Review", "Email on review"),
      flagColumn("email_on_submission", "Submission", "Email on submission"),
    ],
  }),
  columnHelper.group({
    id: "permissions",
    header: "Permissions",
    columns: [
      flagColumn("can_submit", "Submit", "Can submit"),
      flagColumn("can_review", "Review", "Can review"),
      flagColumn("can_take_quiz", "Quiz", "Can take quiz"),
      ...(showMentor ? [flagColumn("can_mentor", "Mentor", "Can mentor")] : []),
    ],
  }),
  columnHelper.accessor("handle", {
    header: "Handle",
    // Gold when the participant picked a handle other than their username
    cell: ({ row, getValue }) =>
      getValue() === row.original.username ? (
        getValue()
      ) : (
        <span style={{ backgroundColor: "gold", padding: "0 4px" }}>{getValue()}</span>
      ),
  }),
  columnHelper.accessor("authorization", {
    header: "Role",
    meta: { width: "140px" }, // wide enough to read the selected option
    enableColumnFilter: false,
    cell: ({ row, getValue }) => (
      <Form.Select
        size="sm"
        aria-label={`Authorization for ${row.original.username}`}
        value={getValue()}
        onChange={(event) => onAuthorizationChange(row.original.id, event.target.value)}
      >
        {authorizationOptions
          .filter((option) => option.value)
          .map((option) => (
            <option key={String(option.value)} value={String(option.value)}>
              {option.label}
            </option>
          ))}
      </Form.Select>
    ),
  }),
  columnHelper.accessor("institution.name", {
    id: "institution",
    header: "Institution",
    enableColumnFilter: false,
  }),
  columnHelper.display({
    id: "actions",
    header: "Actions",
    cell: ({ row }) => (
      <>
        <OverlayTrigger overlay={<Tooltip>Delete Participant</Tooltip>}>
          <Button
            variant="link"
            onClick={() => onDelete(row)}
            aria-label="Delete Participant"
            className="p-0"
          >
            <img src="/assets/images/delete-icon-24.png" alt="Delete" width="20" height="20" />
          </Button>
        </OverlayTrigger>
      </>
    ),
  }),
];
