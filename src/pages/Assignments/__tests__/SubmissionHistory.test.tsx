import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SubmissionHistory from "../SubmissionHistory";
import { getSubmissionHistory } from "../SubmittedContentUtil";

vi.mock("../SubmittedContentUtil", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../SubmittedContentUtil")>()),
  getSubmissionHistory: vi.fn(),
}));

// The URL params, changeable so a test can move the page to another team
const mockParams = vi.hoisted(() => ({ current: { id: "4", teamId: "12" } }));

// The page reads the assignment and team ids from the URL
vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useParams: () => mockParams.current,
}));

const mockedHistory = getSubmissionHistory as unknown as ReturnType<typeof vi.fn>;

// The Back link needs a router around the page
// A new element each call, so rerender() actually renders the page again
const page = () => (
  <MemoryRouter>
    <SubmissionHistory />
  </MemoryRouter>
);
const renderPage = () => render(page());

describe("SubmissionHistory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockParams.current = { id: "4", teamId: "12" };
  });

  // Happy path: the team name is in the heading with the team ID below it, and each record is
  // a row with its operation and user. Hyperlink records are real links; file records show just
  // the file name.
  test("shows the team's records with hyperlinks as links", async () => {
    mockedHistory.mockResolvedValueOnce({
      team: { id: 12, name: "Team Alpha" },
      records: [
        {
          id: 1,
          operation: "Submit Hyperlink",
          record_type: "hyperlink",
          user: "student2",
          content: "https://github.com/team/repo",
          created_at: "2026-12-01T10:00:00Z",
        },
        {
          id: 2,
          operation: "Submit File",
          record_type: "file",
          user: "student3",
          content: "report.pdf",
          created_at: "2026-12-02T10:00:00Z",
        },
      ],
    });

    renderPage();

    expect(
      await screen.findByRole("heading", { name: "Submission History - Team Alpha" })
    ).toBeInTheDocument();
    expect(screen.getByText("Team ID: 12")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "https://github.com/team/repo" })).toHaveAttribute(
      "href",
      "https://github.com/team/repo"
    );
    expect(screen.getByText("Submit File")).toBeInTheDocument();
    expect(screen.getByText("student3")).toBeInTheDocument();
    expect(screen.getByText("report.pdf")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "report.pdf" })).not.toBeInTheDocument();
    expect(mockedHistory).toHaveBeenCalledWith("4", "12");
  });

  // The Back link returns to the same assignment's View Submissions page.
  test("links back to the assignment's submissions", async () => {
    mockedHistory.mockResolvedValueOnce({ team: { id: 12, name: "Team Alpha" }, records: [] });

    renderPage();

    expect(await screen.findByRole("link", { name: "Back to submissions" })).toHaveAttribute(
      "href",
      "/assignments/edit/4/viewsubmissions"
    );
  });

  // A team with no records gets a message instead of an empty table.
  test("says the team has not submitted anything", async () => {
    mockedHistory.mockResolvedValueOnce({ team: { id: 12, name: "Team Alpha" }, records: [] });

    renderPage();

    expect(
      await screen.findByText("This team has not submitted anything yet.")
    ).toBeInTheDocument();
  });

  // If the history can't be loaded (e.g. a 404 for a team outside the assignment),
  // the error is shown instead of crashing.
  test("shows the error when the history cannot be loaded", async () => {
    mockedHistory.mockRejectedValueOnce(
      new Error("No team found with that ID for this assignment.")
    );

    renderPage();

    expect(
      await screen.findByText(
        /Could not load the history: No team found with that ID for this assignment\./
      )
    ).toBeInTheDocument();
  });

  // Going from team 12's history to team 13's (.../viewsubmissions/12/history to
  // .../viewsubmissions/13/history) inside the app (a link or the browser's Back/Forward, not
  // typing the URL, which reloads the page) clears team 12's error, and team 13's history
  // shows once it loads.
  test("clears a failed load when the team changes", async () => {
    mockedHistory.mockRejectedValueOnce(new Error("Not found"));
    const { rerender } = renderPage();
    expect(await screen.findByText(/Could not load the history: Not found/)).toBeInTheDocument();

    mockedHistory.mockResolvedValueOnce({ team: { id: 13, name: "Team Beta" }, records: [] });
    mockParams.current = { id: "4", teamId: "13" };
    rerender(page());

    expect(
      await screen.findByRole("heading", { name: "Submission History - Team Beta" })
    ).toBeInTheDocument();
    expect(screen.queryByText(/Could not load the history/)).not.toBeInTheDocument();
    expect(mockedHistory).toHaveBeenLastCalledWith("4", "13");
  });
});
