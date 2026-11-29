import React, { useState } from "react";
import ImportModal from "./ImportModal";
import ExportModal from "./ExportModal";

interface ImportExportToolbarProps {
  /** Plural noun shown in the links, e.g. "users" -> "Import users | Export users". */
  label: string;
  /** Backend class name used in /import/:class and /export/:class. */
  modelClass: string;
  /** Extra form fields that scope the import/export, e.g. { assignment_id: 3 }. */
  extraParams?: Record<string, string | number>;
  /** Called after the import dialog closes so the page can refetch its data. */
  onImported?: () => void;
}

const linkStyle: React.CSSProperties = {
  background: "none",
  border: "none",
  padding: 0,
  color: "#8b5e3c",
  fontFamily: "Verdana, Geneva, sans-serif",
  fontSize: "13px",
  cursor: "pointer",
};

/** "Import x | Export x" links in the style of the Users page, plus their modals. */
const ImportExportToolbar: React.FC<ImportExportToolbarProps> = ({
  label,
  modelClass,
  extraParams,
  onImported,
}) => {
  const [showImport, setShowImport] = useState(false);
  const [showExport, setShowExport] = useState(false);

  return (
    <>
      <span>
        <button type="button" style={linkStyle} onClick={() => setShowImport(true)}>
          Import {label}
        </button>
        <span style={{ margin: "0 8px", color: "#8b5e3c" }}>|</span>
        <button type="button" style={linkStyle} onClick={() => setShowExport(true)}>
          Export {label}
        </button>
      </span>
      <ImportModal
        show={showImport}
        onHide={() => {
          setShowImport(false);
          onImported?.();
        }}
        modelClass={modelClass}
        extraParams={extraParams}
      />
      <ExportModal
        show={showExport}
        onHide={() => setShowExport(false)}
        modelClass={modelClass}
        extraParams={extraParams}
      />
    </>
  );
};

export default ImportExportToolbar;
