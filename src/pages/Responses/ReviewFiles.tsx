import React, { useCallback, useEffect, useState } from "react";
import axiosClient from "utils/axios_client";
import styles from "./ResponsePage.module.css";

/** One attached file, as listed by GET /responses/files. */
interface ReviewFile {
  name: string;
  size: number;
}

/** Props of the box that lists, uploads, downloads and deletes the files attached to one peer review. */
interface ReviewFilesProps {
  mapId: number;
  /** A submitted or old version: files can be downloaded but not changed. */
  readOnly: boolean;
  /** On the review form: the rubric's upload question. */
  title?: string;
  /** For grade pages: titles the box, and renders nothing when there is no file. */
  label?: string;
  /** Blocks uploading and deleting while the review itself is being saved or submitted. */
  disabled?: boolean;
  /** Reports a pending upload or delete, so the review is not submitted under it. */
  onBusyChange?: (busy: boolean) => void;
}

const errorText = (error: unknown, fallback: string): string =>
  (error as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

/** Files the reviewer attaches to a peer review. */
const ReviewFiles: React.FC<ReviewFilesProps> = ({
  mapId,
  readOnly,
  label,
  title,
  disabled = false,
  onBusyChange,
}) => {
  const [files, setFiles] = useState<ReviewFile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (): Promise<void> => {
    try {
      const res = await axiosClient.get<ReviewFile[]>("/responses/files", {
        params: { map_id: mapId },
      });
      setFiles(res.data);
    } catch (err) {
      setError(errorText(err, "Could not load the attached files."));
    }
  }, [mapId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  const upload = async (event: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;

    const body = new FormData();
    body.append("uploaded_file", file);
    setBusy(true);
    setError(null);
    try {
      // Let the browser set the multipart boundary; axiosClient defaults to JSON.
      await axiosClient.post("/responses/files", body, {
        params: { map_id: mapId },
        headers: { "Content-Type": "multipart/form-data" },
      });
      await load();
    } catch (err) {
      setError(errorText(err, "Upload failed. Please try again."));
    } finally {
      input.value = "";
      setBusy(false);
    }
  };

  const download = async (name: string): Promise<void> => {
    setError(null);
    try {
      const res = await axiosClient.get<Blob>("/responses/download_file", {
        params: { map_id: mapId, name },
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(res.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Download failed. Please try again.");
    }
  };

  const remove = async (name: string): Promise<void> => {
    if (!window.confirm(`Delete ${name}?`)) return;
    setBusy(true);
    setError(null);
    try {
      await axiosClient.delete("/responses/files", { params: { map_id: mapId, name } });
      await load();
    } catch (err) {
      setError(errorText(err, "Delete failed. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  if (label && files.length === 0 && !error) return null;

  return (
    <div className={styles.questionBlock}>
      <p className={styles.questionText}>{label ?? title ?? "Attached files"}</p>

      {files.length === 0 && <em className={styles.noCommentPlaceholder}>No files attached</em>}
      <ul>
        {files.map(({ name, size }) => (
          <li key={name}>
            <button type="button" className={styles.fileLink} onClick={() => void download(name)}>
              {name}
            </button>{" "}
            ({Math.ceil(size / 1024)} KB)
            {!readOnly && (
              <button
                type="button"
                className={styles.fileLink}
                onClick={() => void remove(name)}
                disabled={disabled || busy}
                aria-label={`Delete ${name}`}
              >
                Delete
              </button>
            )}
          </li>
        ))}
      </ul>

      {!readOnly && (
        <label>
          Add a file (up to 5 MB){" "}
          <input type="file" onChange={(event) => void upload(event)} disabled={disabled || busy} />
        </label>
      )}
      {error && (
        <p role="alert" className={styles.saveErr}>
          {error}
        </p>
      )}
    </div>
  );
};

export default ReviewFiles;
