import { fireEvent, render, screen } from "@testing-library/react";
import ReviewSubmission from "../ReviewSubmission";
import {
  listReviewSubmittedArtifacts,
  saveReviewFileToDisk,
} from "../../Assignments/SubmittedContentUtil";

vi.mock("../../Assignments/SubmittedContentUtil", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../Assignments/SubmittedContentUtil")>()),
  listReviewSubmittedArtifacts: vi.fn(),
  saveReviewFileToDisk: vi.fn(),
}));

const mockedList = listReviewSubmittedArtifacts as unknown as ReturnType<typeof vi.fn>;
const mockedSave = saveReviewFileToDisk as unknown as ReturnType<typeof vi.fn>;
const reportListing = {
  current_folder: "/",
  hyperlinks: [],
  files: [{ name: "report.pdf", size: 2048, type: "pdf", modified_at: "2026-12-01T10:00:00Z" }],
  folders: [],
};

describe("ReviewSubmission", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // Happy path: the listing from the reviewer's list_submitted_artifacts endpoint is rendered,
  // with the hyperlink as a real link (correct href) and the file name in the Files table. Also
  // checks the component asks for the right review mapping (assignment 4, mapping 12).
  test("shows the reviewee team's files and hyperlinks", async () => {
    mockedList.mockResolvedValueOnce({
      current_folder: "/",
      hyperlinks: ["https://github.com/team/repo"],
      files: [{ name: "report.pdf", size: 2048, type: "pdf", modified_at: "2026-12-01T10:00:00Z" }],
      folders: [],
    });

    render(<ReviewSubmission assignmentId="4" mappingId="12" />);

    expect(
      await screen.findByRole("link", { name: "https://github.com/team/repo" })
    ).toHaveAttribute("href", "https://github.com/team/repo");
    expect(screen.getByText(/report\.pdf/)).toBeInTheDocument();
    expect(mockedList).toHaveBeenCalledWith("4", "12");
  });

  // Clicking a file's download icon saves it through the reviewer's download endpoint,
  // keyed by the review mapping, from the top folder ("/") like the Your work page does.
  test("downloads a file from the team's top folder", async () => {
    mockedList.mockResolvedValueOnce(reportListing);
    mockedSave.mockResolvedValueOnce(undefined);

    render(<ReviewSubmission assignmentId="4" mappingId="12" />);

    fireEvent.click(await screen.findByTitle("Download report.pdf"));

    expect(mockedSave).toHaveBeenCalledWith("4", "12", "report.pdf", "/");
  });

  // If a download fails, the error message is shown and the file list stays on screen,
  // so the reviewer can still see the submission and try again.
  test("shows a failed download without hiding the files", async () => {
    mockedList.mockResolvedValueOnce(reportListing);
    mockedSave.mockRejectedValueOnce(new Error("File 'report.pdf' does not exist."));

    render(<ReviewSubmission assignmentId="4" mappingId="12" />);

    fireEvent.click(await screen.findByTitle("Download report.pdf"));

    expect(await screen.findByText("File 'report.pdf' does not exist.")).toBeInTheDocument();
    expect(screen.getByText(/report\.pdf/, { selector: "td" })).toBeInTheDocument();
  });

  // A team that has submitted nothing shows the same empty-state messages as the Your work
  // page for both sections, instead of empty tables.
  test("says no files and no hyperlinks were submitted when the team has nothing", async () => {
    mockedList.mockResolvedValueOnce({ hyperlinks: [], files: [], folders: [] });

    render(<ReviewSubmission assignmentId="4" mappingId="12" />);

    expect(await screen.findByText("No files submitted yet.")).toBeInTheDocument();
    expect(screen.getByText("No hyperlinks submitted yet.")).toBeInTheDocument();
  });

  // If the submission can't be loaded (e.g. the user isn't the reviewer, 403), the section
  // shows the error message instead of crashing, so the rest of the review page still works.
  test("shows the error without breaking the page", async () => {
    mockedList.mockRejectedValueOnce(new Error("You are not the author of this review."));

    render(<ReviewSubmission assignmentId="4" mappingId="12" />);

    expect(
      await screen.findByText(
        /Could not load the submission: You are not the author of this review\./
      )
    ).toBeInTheDocument();
  });
});
