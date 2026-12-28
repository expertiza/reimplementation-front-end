import axiosClient from "../../../utils/axios_client";
import {
  createFolder,
  deleteFiles,
  downloadFile,
  listSubmittedArtifacts,
  downloadReviewFile,
  downloadTeamFile,
  getSubmissionHistory,
  listAssignmentSubmissions,
  listReviewSubmittedArtifacts,
  removeHyperlink,
  submitFile,
  submitHyperlink,
  validateFile,
  validateUrl,
} from "../SubmittedContentUtil";

vi.mock("../../../utils/axios_client", () => ({
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

const mockedClient = axiosClient as unknown as {
  get: ReturnType<typeof vi.fn>;
  post: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
};

// A Blob (Binary Large Object) is the browser's container for raw file bytes. The download
// functions return a Blob for the file's contents, and a failed download's error body is also a Blob.
describe("SubmittedContentUtil", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("listSubmittedArtifacts sends the participant id and a flat folder[name] param", async () => {
    mockedClient.get.mockResolvedValueOnce({ data: { files: [], folders: [], hyperlinks: [] } });

    const result = await listSubmittedArtifacts(123, "/diagrams");

    expect(mockedClient.get).toHaveBeenCalledWith("/submitted_content/list_submitted_artifacts", {
      params: { id: 123, "folder[name]": "/diagrams" },
    });
    expect(result).toEqual({ files: [], folders: [], hyperlinks: [] });
  });

  // The reviewer's download names the review mapping (no participant id), sends the folder
  // and file name the backend expects, asks for the response as a blob (raw file bytes),
  // and returns that blob unchanged.
  test("downloadReviewFile is keyed by the review mapping and fetches a blob", async () => {
    const blob = new Blob(["work"]);
    mockedClient.get.mockResolvedValueOnce({ data: blob });

    const result = await downloadReviewFile(12, "report.pdf", "/");

    expect(mockedClient.get).toHaveBeenCalledWith("/download", {
      params: {
        source: "reviewed_submission",
        map_id: 12,
        "current_folder[name]": "/",
        download: "report.pdf",
      },
      responseType: "blob",
    });
    expect(result).toBe(blob);
  });

  // The reviewer's listing calls the student_review list_submitted_artifacts URL for the
  // mapping and passes the folder as a flat folder[name] param, the same way
  // listSubmittedArtifacts does.
  test("listReviewSubmittedArtifacts is keyed by the review mapping, not a participant id", async () => {
    mockedClient.get.mockResolvedValueOnce({ data: { files: [], folders: [], hyperlinks: [] } });

    await listReviewSubmittedArtifacts(4, 12, "/docs");

    expect(mockedClient.get).toHaveBeenCalledWith(
      "/assignments/4/student_review/12/list_submitted_artifacts",
      {
        params: { "folder[name]": "/docs" },
      }
    );
  });

  // The View Submissions page lists every team through the assignment's submissions URL
  // and gets back the array unchanged.
  test("listAssignmentSubmissions fetches the assignment's submissions", async () => {
    mockedClient.get.mockResolvedValueOnce({ data: [] });

    const result = await listAssignmentSubmissions(4);

    expect(mockedClient.get).toHaveBeenCalledWith("/assignments/4/submissions");
    expect(result).toEqual([]);
  });

  // The staff download calls the team's download URL under the assignment, sends the folder
  // and file name the backend expects, asks for a blob, and returns that blob unchanged.
  test("downloadTeamFile is keyed by assignment and team and fetches a blob", async () => {
    const blob = new Blob(["work"]);
    mockedClient.get.mockResolvedValueOnce({ data: blob });

    const result = await downloadTeamFile(4, 12, "report.pdf", "/");

    expect(mockedClient.get).toHaveBeenCalledWith("/assignments/4/submissions/12/download", {
      params: { folder: "/", file: "report.pdf" },
      responseType: "blob",
    });
    expect(result).toBe(blob);
  });

  // The History page fetches one team's records through the team's history URL under the
  // assignment and gets the response back unchanged.
  test("getSubmissionHistory is keyed by assignment and team", async () => {
    const history = { team: { id: 12, name: "Team Alpha" }, records: [] };
    mockedClient.get.mockResolvedValueOnce({ data: history });

    const result = await getSubmissionHistory(4, 12);

    expect(mockedClient.get).toHaveBeenCalledWith("/assignments/4/submissions/12/history");
    expect(result).toEqual(history);
  });

  test("submitFile posts multipart form data with uploaded_file", async () => {
    mockedClient.post.mockResolvedValueOnce({ data: { message: "ok" } });

    const file = new File(["test content"], "test.pdf", { type: "application/pdf" });
    await submitFile(123, file, "/", true);

    const [url, body, config] = mockedClient.post.mock.calls[0];
    expect(url).toBe("/submitted_content/submit_file");
    expect(body).toBeInstanceOf(FormData);
    expect(body.get("id")).toBe("123");
    expect(body.get("uploaded_file")).toBe(file);
    expect(body.get("current_folder[name]")).toBe("/");
    expect(body.get("unzip")).toBe("true");
    expect(config.headers["Content-Type"]).toBe("multipart/form-data");
  });

  test("submitFile omits unzip when not requested", async () => {
    mockedClient.post.mockResolvedValueOnce({ data: { message: "ok" } });

    await submitFile(123, new File(["x"], "a.txt"));

    expect(mockedClient.post.mock.calls[0][1].get("unzip")).toBeNull();
  });

  test("submitHyperlink uses the submit_link param name the controller reads", async () => {
    mockedClient.post.mockResolvedValueOnce({ data: { message: "submitted" } });

    await submitHyperlink(123, "https://example.com");

    expect(mockedClient.post).toHaveBeenCalledWith("/submitted_content/submit_hyperlink", {
      id: 123,
      submit_link: "https://example.com",
    });
  });

  test("removeHyperlink issues a DELETE carrying the index in the body", async () => {
    mockedClient.delete.mockResolvedValueOnce({ status: 204 });

    await removeHyperlink(123, 2);

    expect(mockedClient.delete).toHaveBeenCalledWith("/submitted_content/remove_hyperlink", {
      data: { id: 123, chk_links: 2 },
    });
  });

  test("downloadFile requests a blob from the download endpoint", async () => {
    const blob = new Blob(["test"], { type: "application/pdf" });
    mockedClient.get.mockResolvedValueOnce({ data: blob });

    const result = await downloadFile(123, "test.pdf", "/");

    expect(mockedClient.get).toHaveBeenCalledWith("/download", {
      params: { source: "submission", id: 123, "current_folder[name]": "/", download: "test.pdf" },
      responseType: "blob",
    });
    expect(result).toBe(blob);
  });

  // A blob request returns the error body as a Blob; the server's message must still reach the user.
  test("downloadFile reports the server's message from a blob error body", async () => {
    const json = JSON.stringify({ error: "File 'a.txt' does not exist." });
    // jsdom's Blob has no text(), which every supported browser does
    const body = Object.assign(new Blob([json]), { text: () => Promise.resolve(json) });
    mockedClient.get.mockRejectedValueOnce({ response: { data: body } });

    await expect(downloadFile(1, "a.txt")).rejects.toThrow("File 'a.txt' does not exist.");
  });

  test("createFolder posts faction[create]", async () => {
    mockedClient.post.mockResolvedValueOnce({ data: { message: "created" } });

    await createFolder(123, "diagrams");

    expect(mockedClient.post).toHaveBeenCalledWith("/submitted_content/folder_action", {
      id: 123,
      faction: { create: "diagrams" },
    });
  });

  test("deleteFiles sends bare filenames and lets the server resolve the path", async () => {
    mockedClient.post.mockResolvedValueOnce({ data: { message: "deleted" } });

    await deleteFiles(123, ["a.pdf", "b.txt"]);

    expect(mockedClient.post).toHaveBeenCalledWith("/submitted_content/folder_action", {
      id: 123,
      faction: { delete: "true" },
      current_folder: { name: "/" },
      filenames: ["a.pdf", "b.txt"],
    });
  });

  test("surfaces the error message rendered by render_error", async () => {
    mockedClient.post.mockRejectedValueOnce({
      response: {
        data: { error: "You or your teammate(s) have already submitted the same hyperlink." },
      },
    });

    await expect(submitHyperlink(123, "https://example.com")).rejects.toThrow(
      "You or your teammate(s) have already submitted the same hyperlink."
    );
  });

  test("validateFile rejects files over the 5MB server limit", () => {
    expect(validateFile(new File([new ArrayBuffer(6 * 1024 * 1024)], "large.pdf")).valid).toBe(
      false
    );
  });

  test("validateFile rejects extensions the server does not allow", () => {
    expect(validateFile(new File(["test"], "test.exe")).valid).toBe(false);
  });

  test("validateFile accepts an allowed extension under the limit", () => {
    expect(validateFile(new File(["test"], "test.pdf")).valid).toBe(true);
  });

  test("validateUrl accepts http(s) and rejects anything else", () => {
    expect(validateUrl("https://example.com").valid).toBe(true);
    expect(validateUrl("not a url").valid).toBe(false);
    expect(validateUrl("ftp://example.com").valid).toBe(false);
  });
});
