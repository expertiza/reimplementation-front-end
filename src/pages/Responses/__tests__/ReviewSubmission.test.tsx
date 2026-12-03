import { render, screen } from "@testing-library/react";
import ReviewSubmission from "../ReviewSubmission";
import { listReviewFiles } from "../../Assignments/SubmittedContentUtil";

vi.mock("../../Assignments/SubmittedContentUtil", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../Assignments/SubmittedContentUtil")>()),
  listReviewFiles: vi.fn(),
}));

const mockedList = listReviewFiles as unknown as ReturnType<typeof vi.fn>;

describe("ReviewSubmission", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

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

  test("says no files and no hyperlinks were submitted when the team has nothing", async () => {
    mockedList.mockResolvedValueOnce({ hyperlinks: [], files: [], folders: [] });

    render(<ReviewSubmission assignmentId="4" mappingId="12" />);

    expect(await screen.findByText("No files submitted yet.")).toBeInTheDocument();
    expect(screen.getByText("No hyperlinks submitted yet.")).toBeInTheDocument();
  });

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
