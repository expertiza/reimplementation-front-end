// src/components/ImportModal.tsx

import React, { useEffect, useRef, useState, memo, useCallback, ChangeEvent, useMemo } from "react";
import {
  Modal,
  Alert,
  Button,
  Form,
  Row,
  Col,
  OverlayTrigger,
  Tooltip,
  Container,
  CloseButton,
} from "react-bootstrap";

import useAPI from "../../hooks/useAPI";
import { HttpMethod } from "../../utils/httpMethods";
import PreviewTable from "../Table/Table";
import { getModelLabel } from "./modelLabels";
import { ColumnDef } from "@tanstack/react-table";

/* ----------------------------------------
 *  Shared text styles for consistency
 * ---------------------------------------- */
const STANDARD_TEXT: React.CSSProperties = {
  fontFamily: "verdana, arial, helvetica, sans-serif",
  color: "#333",
  fontSize: "13px",
  lineHeight: "30px",
};

const TABLE_TEXT: React.CSSProperties = {
  fontFamily: "verdana, arial, helvetica, sans-serif",
  color: "#333",
  fontSize: "15px",
  lineHeight: "1.428em",
};

/* ----------------------------------------
 *  Icon utilities — used for tooltip icons
 * ---------------------------------------- */

/** Helper to resolve asset URLs correctly even under nested routes */
const getBaseUrl = (): string => {
  if (typeof document !== "undefined") {
    const base = document.querySelector("base[href]") as HTMLBaseElement | null;
    if (base?.href) return base.href.replace(/\/$/, "");
  }

  const fromGlobal = (globalThis as any)?.__BASE_URL__;
  if (typeof fromGlobal === "string") return fromGlobal.replace(/\/$/, "");

  const fromProcess = (typeof process !== "undefined" && (process as any)?.env?.PUBLIC_URL) || "";

  return String(fromProcess).replace(/\/$/, "");
};

/** Helper for converting relative asset paths to usable URLs */
const assetUrl = (rel: string) => `${getBaseUrl()}/${rel.replace(/^\//, "")}`;

/** Asset map */
const ICONS = {
  info: "assets/images/info-icon-16.png",
} as const;

/** Icon Types */
type IconName = keyof typeof ICONS;

/**
 * Reusable <Icon /> component.
 * Wrapped in React.memo to prevent unnecessary re-renders.
 */
const Icon: React.FC<{
  name: IconName;
  size?: number;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
}> = memo(({ size = 16, alt, className, style, name }) => (
  // Inline SVG: the old PNG asset (assets/images/info-icon-16.png) is not in the repo
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    role="img"
    aria-label={alt ?? name}
    className={className}
    style={{ verticalAlign: "middle", ...style }}
  >
    <circle cx="8" cy="8" r="7" fill="#0d6efd" />
    <circle cx="8" cy="4.6" r="1" fill="#fff" />
    <rect x="7.1" y="6.8" width="1.8" height="5.2" rx="0.9" fill="#fff" />
  </svg>
));
Icon.displayName = "Icon";

/** Split CSV text into rows of cells, honouring quoted cells; blank lines are skipped. */
const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  const endRow = () => {
    row.push(cell);
    cell = "";
    if (row.some((c) => c.trim() !== "")) rows.push(row.map((c) => c.trim()));
    row = [];
  };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      endRow();
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) endRow();
  return rows;
};

/** Match the server’s spelling rules before looking up a header such as "Item Text". */
const normalizeHeader = (h: string) => h.trim().toLowerCase().replace(/[\s-]+/g, "_");

const DUPLICATE_ACTIONS: Record<string, { label: string; help: string }> = {
  SkipRecordAction: {
    label: "Skip importing if the record exists",
    help: "Skip importing records that already exist in the system.",
  },
  UpdateExistingRecordAction: {
    label: "Update the existing record with the imported data",
    help: "Update existing records with new data from the import file.",
  },
};

const TEAM_ACTIONS: typeof DUPLICATE_ACTIONS = {
  SkipRecordAction: {
    label: "Skip the existing team",
    help: "Keep the team and its current members.",
  },
  UpdateExistingRecordAction: {
    label: "Add members to the existing team",
    help: "Keep current members and add any new participants listed in the CSV.",
  },
  ReplaceTeamMembersAction: {
    label: "Replace team members",
    help: "Keep only the participants listed in the CSV. Include at least one member.",
  },
  ChangeOffendingFieldAction: {
    label: "Create a team under a new name",
    help: "Keep the original team and use the next available name, such as Team A (2).",
  },
};

/* ----------------------------------------
 *  Props
 * ---------------------------------------- */
type ImportModalProps = {
  show: boolean; // Parent-controlled visible flag
  onHide: () => void; // Callback to parent when modal should close
  onImported?: () => void;
  modelClass: string; // "User", "Team", "AssignmentParticipant", etc.
  /** Extra form fields sent with the import, e.g. { assignment_id: 3 } to scope a roster. */
  extraParams?: Record<string, string | number>;
};

/* ============================================================================
 *  ImportModal Component
 * ============================================================================ */
// Mount a fresh session on each open so late metadata responses belong to the closed dialog.
const ImportModal: React.FC<ImportModalProps> = (props) =>
  props.show ? <ImportSession key={props.modelClass} {...props} /> : null;

const ImportSession: React.FC<ImportModalProps> = ({ show, onHide, onImported, modelClass, extraParams }) => {
  const actions =
    modelClass === "Team" || modelClass === "CourseTeam" ? TEAM_ACTIONS : DUPLICATE_ACTIONS;
  const latestRead = useRef(0);
  const [readingFile, setReadingFile] = useState(false);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!completed) return;
    const timer = setTimeout(onHide, 1500);
    return () => clearTimeout(timer);
  }, [completed, onHide]);

  /* ---------------------------------------------------------
   * API metadata state
   * --------------------------------------------------------- */
  const [mandatoryFields, setMandatoryFields] = useState<string[]>([]);
  const [optionalFields, setOptionalFields] = useState<string[]>([]);
  const [externalFields, setExternalFields] = useState<string[]>([]);
  const [duplicateActions, setDuplicateActions] = useState<string[]>([]);
  // Backend says whether unknown usernames can be turned into new accounts (opt-in)
  const [supportsUserCreation, setSupportsUserCreation] = useState<boolean>(false);
  const [createMissingUsers, setCreateMissingUsers] = useState<boolean>(false);

  /* CSV parsing & selection state */
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [availableFields, setAvailableFields] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<string[][]>([]); // Every non-blank row of the file

  const [duplicateAction, setDuplicateAction] = useState<string>("");

  const [file, setFile] = useState<File | null>(null);
  const [useHeader, setUseHeader] = useState<boolean>(true);
  const [status, setStatus] = useState<string>("");
  // Set when the backend cannot describe/accept this kind of import (e.g. unsupported class)
  const [configError, setConfigError] = useState<string>("");
  const [showConfirmation, setShowConfirmation] = useState<boolean>(false); // Show confirmation modal

  /* API hooks */
  const { isLoading, data: importResponse, sendRequest: fetchImports } = useAPI();
  const { sendRequest: sendImport } = useAPI();

  /* ---------------------------------------------------------
   * Fetch import metadata from backend whenever modal opens
   * --------------------------------------------------------- */

  const fetchConfig = useCallback(async () => {
    setConfigError("");
    try {
      await fetchImports({ url: `/import/${modelClass}` });
    } catch (err: any) {
      console.error("Error fetching import config:", err);
      const data = err?.response?.data;
      setConfigError(
        data?.message ??
          data?.error ??
          `Importing ${getModelLabel(modelClass)} is not available: ${
            err?.message ?? "could not reach the server"
          }`
      );
    }
  }, [fetchImports, modelClass]);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  /* ---------------------------------------------------------
   * Transform "column_name" → "Column name"
   * --------------------------------------------------------- */
  const transformField = (field: string) => {
    let f = field.replace(/_/g, " ");
    return f.charAt(0).toUpperCase() + f.slice(1);
  };

  /* ---------------------------------------------------------
   * Once metadata arrives from backend, populate state
   * --------------------------------------------------------- */
  useEffect(() => {
    if (!importResponse) return;

    const data = importResponse.data;

    setMandatoryFields(data.mandatory_fields);
    setOptionalFields(data.optional_fields);
    setExternalFields(data.external_fields);
    setDuplicateActions(data.available_actions_on_dup);
    setSupportsUserCreation(Boolean(data.supports_user_creation));

    setAvailableFields([
      ...data.mandatory_fields,
      ...data.optional_fields,
      ...data.external_fields,
    ]);

    setDuplicateAction(data.available_actions_on_dup[0] ?? "");
  }, [importResponse]);

  /* ---------------------------------------------------------
   * CSV upload handler — extract headers + all content rows
   * --------------------------------------------------------- */
  const on_file_changed = async (incomingFile: File | null) => {
    // File reads can finish out of order when a user replaces the selection.
    const read = ++latestRead.current;
    setFile(incomingFile);
    setStatus("");
    setCsvRows([]);
    setSelectedFields([]);
    setReadingFile(Boolean(incomingFile));
    if (!incomingFile) return;

    let rows: string[][] = [];
    try {
      rows = parseCsv(await incomingFile.text());
    } catch {
      rows = [];
    }
    if (read !== latestRead.current) return;
    setReadingFile(false);
    setCsvRows(rows);
    setSelectedFields(new Array(rows[0]?.length ?? 0).fill(""));
  };

  // Header row and data rows follow the "first row contains headers" switch
  const csvHeaders = useMemo(() => (useHeader ? csvRows[0] ?? [] : []), [useHeader, csvRows]);
  const headerLookup = importResponse?.data.header_lookup;
  const csvData = useMemo(() => (useHeader ? csvRows.slice(1) : csvRows), [useHeader, csvRows]);

  /** Why the chosen file cannot be imported, or null when it looks fine. */
  const csvError = useMemo<string | null>(() => {
    if (!file || readingFile) return null;
    if (csvRows.length === 0) return "The CSV file is empty or could not be read.";

    const width = csvRows[0].length;
    const ragged = csvRows
      .map((row, i) => ({ row, line: i + 1 }))
      .filter(({ row }) => row.length !== width);
    if (ragged.length > 0) {
      const lines = ragged
        .slice(0, 5)
        .map((r) => r.line)
        .join(", ");
      return `Every row must have ${width} columns. Check row${
        ragged.length > 1 ? "s" : ""
      } ${lines}${ragged.length > 5 ? "…" : ""}.`;
    }

    if (!useHeader) return null;

    const normalized = csvHeaders.map((header) => {
      const key = normalizeHeader(header);
      return headerLookup?.[key] ?? key;
    });
    const missing = mandatoryFields.filter((f) => !normalized.includes(f));
    if (missing.length > 0) {
      return `Missing required column${missing.length > 1 ? "s" : ""}: ${missing
        .map(transformField)
        .join(", ")}.`;
    }
    if (availableFields.length > 0) {
      const unknown = csvHeaders.filter((_, i) => !availableFields.includes(normalized[i]));
      if (unknown.length > 0) {
        return `Unrecognized column${unknown.length > 1 ? "s" : ""}: ${unknown.join(", ")}.`;
      }
    }
    if (csvData.length === 0) return "The CSV file has a header row but no data rows.";
    return null;
  }, [file, readingFile, csvRows, csvHeaders, csvData, useHeader, mandatoryFields, availableFields, headerLookup]);

  /* Update field selection for each dropdown */
  const handleSelectField = (event: ChangeEvent, colIndex: number) => {
    let copy = [...selectedFields];
    // @ts-ignore
    copy[colIndex] = event.target.value;
    setSelectedFields(copy);
  };

  /* Ensure all selected columns match mandatory fields */
  const mandatoryFieldsIncluded = () => mandatoryFields.every((f) => selectedFields.includes(f));

  /* ---------------------------------------------------------
   * Submit import to backend
   * --------------------------------------------------------- */
  const on_import = async () => {
    if (!file) {
      setStatus("Please select a CSV file.");
      return;
    }

    if (csvError) {
      setStatus(csvError);
      return;
    }

    // Show confirmation modal before importing
    setShowConfirmation(true);
  };

  /* Confirm and send import to backend */
  const confirmImport = async () => {
    setShowConfirmation(false);
    if (!file || readingFile || csvError || configError || isLoading) return;
    setStatus("Importing…");

    try {
      const formData = new FormData();
      formData.append("csv_file", file);
      formData.append("use_headers", String(useHeader));
      Object.entries(extraParams ?? {}).forEach(([key, value]) =>
        formData.append(key, String(value))
      );

      if (duplicateAction) {
        formData.append("dup_action", duplicateAction);
      }

      if (supportsUserCreation && createMissingUsers) {
        formData.append("create_missing_users", "true");
      }

      if (!useHeader) {
        formData.append("ordered_fields", JSON.stringify(selectedFields));
      }

      let url = `/import/${modelClass}`;

      // Use this request's own outcome. useAPI keeps the previous response around,
      // so reading it from hook state would show an earlier success instead of this error.
      const response = await sendImport({
        url,
        method: HttpMethod.POST,
        data: formData,
        headers: { "Content-Type": "multipart/form-data" },
      });
      setStatus(response?.data?.message ?? "Import complete.");
      setCompleted(true);
      onImported?.();
    } catch (err: any) {
      const message = err.response?.data?.message ?? err.response?.data?.error ?? null;
      setStatus(message || err.message || "Unexpected error.");
    }
  };

  const previewHeaders = useMemo(
    () => (useHeader ? csvHeaders : selectedFields),
    [useHeader, csvHeaders, selectedFields]
  );

  const previewData = useMemo(() => {
    return csvData.map((row) => {
      const obj: Record<string, any> = {};
      previewHeaders.forEach((h, i) => {
        const key = h || `col_${i}`;
        obj[key] = row[i] ?? "";
      });
      return obj;
    });
  }, [csvData, previewHeaders]);

  const getAvailableOptions = useCallback(
    (colIndex: number) => {
      const selected = new Set(selectedFields.filter((_, idx) => idx !== colIndex));
      return availableFields.filter((field) => !selected.has(field));
    },
    [selectedFields, availableFields]
  );

  const previewColumns = useMemo<ColumnDef<any, any>[]>(() => {
    return previewHeaders.map((header, idx) => ({
      id: `col_${idx}`,
      header: !useHeader ? () => (
        <Form.Select
          aria-label="Select Column Header"
          value={selectedFields[idx] || ""}
          onChange={(e) => handleSelectField(e, idx)}
          size="sm"
          style={{
            width: "100%",
            fontSize: "12px",
            padding: "4px 6px",
          }}
        >
          <option value="">-- Select Field --</option>
          {getAvailableOptions(idx).map((field, fieldIdx) => (
            <option key={fieldIdx} value={field}>
              {transformField(field)}
            </option>
          ))}
        </Form.Select>
      ) : (
        transformField(header)
      ),
      accessorKey: header || `col_${idx}`,
      cell: (info: any) => info.getValue() ?? "—",
    }));
  }, [previewHeaders, useHeader, selectedFields, availableFields]);

  /* ============================================================================
   *  Render
   * ============================================================================ */
  return (
    <>
      <Modal
        show={show}
        onHide={onHide}
        centered
        size="lg"
        keyboard
        backdrop={true}
        contentClassName="border border-2"
      >
        <Modal.Header closeButton style={{ ...STANDARD_TEXT, background: "#f7f8fa" }}>
          <Modal.Title style={{ fontSize: 18, fontWeight: 600 }}>
            Import {getModelLabel(modelClass)}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body style={{ ...STANDARD_TEXT }}>
          {isLoading ? (
            <div>Loading…</div>
          ) : (
            <>
              {/* ---------------------------------------------------------
               * FIELD SUMMARY
               * --------------------------------------------------------- */}
              <Row className="mb-3">
                <Col>
                  <div style={TABLE_TEXT}>
                    {[
                      { title: "Mandatory fields", fields: mandatoryFields },
                      { title: "Optional fields", fields: [...optionalFields, ...externalFields] },
                    ].map(({ title, fields }) => (
                      <div key={title}>
                        <strong>{title}</strong>
                        <div style={{ ...STANDARD_TEXT, lineHeight: "1.5em", marginBottom: 6 }}>
                          {fields.length > 0 ? fields.map(transformField).join(", ") : "None"}
                        </div>
                      </div>
                    ))}
                  </div>
                </Col>
              </Row>

              {/* ---------------------------------------------------------
               * FILE INPUT + HEADER SWITCH
               * --------------------------------------------------------- */}
              <Row className="mb-3">
                <Col md={7}>
                  <Form.Group controlId="importFile">
                    <Form.Label className="fw-semibold" style={TABLE_TEXT}>
                      CSV file
                    </Form.Label>

                    <Form.Control
                      type="file"
                      accept=".csv,text/csv"
                      onChange={(e: ChangeEvent<HTMLInputElement>) => on_file_changed(e.target.files?.[0] ?? null)}
                    />
                  </Form.Group>
                </Col>

                <Col md={5} className="d-flex align-items-end">
                  <Form.Check
                    type="switch"
                    id="importHeader"
                    label="First row contains headers"
                    checked={useHeader}
                    onChange={(e) => setUseHeader(e.target.checked)}
                    style={TABLE_TEXT}
                  />

                  <OverlayTrigger
                    placement="top"
                    overlay={
                      <Tooltip id="import-header-tooltip">
                        In header mode, fields are matched by name.
                      </Tooltip>
                    }
                  >
                    <span className="ms-2" style={{ cursor: "help", display: "inline-flex" }}>
                      <Icon name="info" size={16} />
                    </span>
                  </OverlayTrigger>
                </Col>
              </Row>

              {configError && (
                <Alert variant="danger" className="py-2" role="alert">
                  {configError}
                </Alert>
              )}

              {csvError && (
                <Alert variant="danger" className="py-2" role="alert">
                  {csvError}
                </Alert>
              )}

              {/* ---------------------------------------------------------
               * DUPLICATE HANDLING
               * --------------------------------------------------------- */}
              <Row className="mb-3">
                <Col>
                  <Form.Label className="fw-semibold" style={TABLE_TEXT}>
                    Duplicate handling
                  </Form.Label>

                  {duplicateActions.map((action) => {
                    const option = actions[action];

                    return (
                      <div key={action} className="d-flex align-items-center mb-1">
                        <Form.Check
                          type="radio"
                          id={`duplicate-action-${action}`}
                          name="duplicate_action"
                          style={TABLE_TEXT}
                          checked={duplicateAction === action}
                          onChange={() => setDuplicateAction(action)}
                          label={option?.label ?? action}
                        />
                        <OverlayTrigger
                          placement="right"
                          overlay={
                            <Tooltip id={`duplicate-action-${action}-tip`}>
                              {option?.help ?? action}
                            </Tooltip>
                          }
                        >
                          <span style={{ cursor: "help", marginLeft: 6 }}>
                            <Icon name="info" size={14} />
                          </span>
                        </OverlayTrigger>
                      </div>
                    );
                  })}
                </Col>
              </Row>

              {/* ---------------------------------------------------------
               * CREATE MISSING USERS (only for imports that support it)
               * --------------------------------------------------------- */}
              {supportsUserCreation && (
                <Row className="mb-3">
                  <Col>
                    <Form.Check
                      type="checkbox"
                      id="create-missing-users"
                      style={TABLE_TEXT}
                      checked={createMissingUsers}
                      onChange={(e) => setCreateMissingUsers(e.target.checked)}
                      label="Create accounts for usernames that do not exist yet"
                    />
                    <div style={{ ...STANDARD_TEXT, fontSize: 12, color: "#666" }}>
                      Rows for new usernames must include name and email. New accounts are assigned
                      a new password which the user must reset.
                    </div>
                  </Col>
                </Row>
              )}

              {/* STATUS SECTION */}
              {status && (
                <Row>
                  <Col>
                    <div style={{ marginTop: 8, ...TABLE_TEXT }}>
                      <strong>Status:</strong> {status}
                    </div>
                  </Col>
                </Row>
              )}
            </>
          )}
        </Modal.Body>

        {/* FOOTER */}
        <Modal.Footer style={{ ...STANDARD_TEXT }}>
          <Button variant="outline-secondary" onClick={onHide}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={on_import}
            disabled={readingFile || completed || isLoading || Boolean(csvError) || Boolean(configError)}
          >
            Import
          </Button>
        </Modal.Footer>
      </Modal>

      {/* CONFIRMATION MODAL */}
      <Modal
        show={showConfirmation}
        onHide={() => setShowConfirmation(false)}
        centered
        size="xl"
        contentClassName="border border-2"
      >
        <Modal.Header closeButton style={{ ...STANDARD_TEXT, background: "#f7f8fa" }}>
          <Modal.Title style={{ fontSize: 18, fontWeight: 600 }}>
            Confirm import - {getModelLabel(modelClass)}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body style={{ ...STANDARD_TEXT }}>
          {!useHeader && !mandatoryFieldsIncluded() && (
            <Alert variant="danger" className="py-2" role="alert">
              Choose a field for the required column
              {mandatoryFields.filter((f) => !selectedFields.includes(f)).length > 1
                ? "s"
                : ""}:{" "}
              {mandatoryFields
                .filter((f) => !selectedFields.includes(f))
                .map(transformField)
                .join(", ")}
              .
            </Alert>
          )}
          <div style={{ marginBottom: 12 }}>
            <strong>Preview of data to be imported:</strong>
          </div>

          <div
            style={{
              overflowX: "auto",
              border: "1px solid #e4e6eb",
              borderRadius: 8,
              maxHeight: 400,
              overflowY: "auto",
              padding: 8,
              backgroundColor: "#ffffff",
            }}
          >
            <PreviewTable
              data={previewData}
              columns={previewColumns}
              showPagination={true}
              showGlobalFilter={false}
              showColumnFilter={false}
              disableGlobalFilter={true}
            />
          </div>
        </Modal.Body>

        <Modal.Footer style={{ ...STANDARD_TEXT }}>
          <Button variant="outline-secondary" onClick={() => setShowConfirmation(false)}>
            Back
          </Button>
          <Button
            variant="primary"
            onClick={confirmImport}
            disabled={!useHeader && !mandatoryFieldsIncluded()}
          >
            Confirm & Import
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default ImportModal;
