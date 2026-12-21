import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ViewSubmissions from "../ViewSubmissions";
import { listAssignmentSubmissions, saveTeamFileToDisk } from "../SubmittedContentUtil";
import { ITeamSubmission } from "../../../types/SubmittedContent";

vi.mock("../SubmittedContentUtil", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../SubmittedContentUtil")>()),
  listAssignmentSubmissions: vi.fn(),
  saveTeamFileToDisk: vi.fn(),
}));

// The page reads the assignment id from the URL and its name from the route loader
vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useParams: () => ({ id: "4" }),
  useLoaderData: () => ({ name: "Program 1" }),
}));

const mockedList = listAssignmentSubmissions as unknown as ReturnType<typeof vi.fn>;
const mockedSave = saveTeamFileToDisk as unknown as ReturnType<typeof vi.fn>;

const alphaTeam: ITeamSubmission = {
  id: 12,
  name: "Team Alpha",
  topic: { id: 3, identifier: "E1", name: "Caching" },
  members: [{ username: "student2", name: "Student Two" }],
  hyperlinks: ["https://github.com/team/repo"],
  files: [{ name: "report.pdf", size: 2048, type: "pdf", modified_at: "2026-12-01T10:00:00Z" }],
  folders: [],
};

// The History links need a router around the page
const renderPage = () =>
  render(
    <MemoryRouter>
      <ViewSubmissions />
    </MemoryRouter>
  );

describe("ViewSubmissions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // Happy path: one row per team with its topic, name, members, files and hyperlinks,
  // fetched for the assignment in the URL, with the assignment name in the heading.
  test("shows each team's topic, members, files and hyperlinks", async () => {
    mockedList.mockResolvedValueOnce([alphaTeam]);

    renderPage();

    const row = (await screen.findByText("Team Alpha")).closest("tr") as HTMLElement;
    expect(within(row).getByText("E1 - Caching")).toBeInTheDocument();
    expect(within(row).getByText("Student Two")).toBeInTheDocument();
    // The file is listed in the Submission column with its size
    expect(within(row).getByText(/report\.pdf/)).toBeInTheDocument();
    expect(within(row).getByText("2 KB")).toBeInTheDocument();
    expect(within(row).getByRole("link", { name: "https://github.com/team/repo" })).toHaveAttribute(
      "href",
      "https://github.com/team/repo"
    );
    expect(
      screen.getByRole("heading", { name: "View Submissions - Program 1" })
    ).toBeInTheDocument();
    expect(mockedList).toHaveBeenCalledWith("4");
  });

  // Each team row links to that team's History page under the same assignment.
  test("links each team to its submission history", async () => {
    mockedList.mockResolvedValueOnce([alphaTeam]);

    renderPage();

    expect(await screen.findByRole("link", { name: "History" })).toHaveAttribute(
      "href",
      "/assignments/edit/4/viewsubmissions/12/history"
    );
  });

  // Clicking a file's name saves it through the team download endpoint,
  // keyed by assignment and team, from the top folder ("/") like the Your work page does.
  test("downloads a team's file from its top folder", async () => {
    mockedList.mockResolvedValueOnce([alphaTeam]);
    mockedSave.mockResolvedValueOnce(undefined);

    renderPage();

    fireEvent.click(await screen.findByTitle("Download report.pdf"));

    expect(mockedSave).toHaveBeenCalledWith("4", 12, "report.pdf", "/");
  });

  // A failed download shows the error and leaves the table on screen so staff can try again.
  test("shows a failed download without hiding the table", async () => {
    mockedList.mockResolvedValueOnce([alphaTeam]);
    mockedSave.mockRejectedValueOnce(new Error("File 'report.pdf' does not exist."));

    renderPage();

    fireEvent.click(await screen.findByTitle("Download report.pdf"));

    expect(await screen.findByText("File 'report.pdf' does not exist.")).toBeInTheDocument();
    expect(screen.getByText("Team Alpha")).toBeInTheDocument();
  });

  // When no team holds a topic the Topic column is left out entirely,
  // and a team with nothing submitted shows "No submission" instead of an empty Submission cell.
  test("hides the Topic column without topics and shows empty states", async () => {
    mockedList.mockResolvedValueOnce([
      { ...alphaTeam, topic: null, members: [], files: [], hyperlinks: [] },
    ]);

    renderPage();

    expect(await screen.findByText("No submission")).toBeInTheDocument();
    expect(screen.getByText("No members")).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Topic" })).not.toBeInTheDocument();
  });

  // An assignment without teams shows a message instead of an empty table.
  test("says there are no teams yet", async () => {
    mockedList.mockResolvedValueOnce([]);

    renderPage();

    expect(
      await screen.findByText("No teams have been created for this assignment yet.")
    ).toBeInTheDocument();
  });

  // If the list can't be loaded (e.g. a 403 for someone who can't manage the assignment),
  // the error message is shown instead of crashing.
  test("shows the error when submissions cannot be loaded", async () => {
    mockedList.mockRejectedValueOnce(new Error("You are not allowed to perform this action"));

    renderPage();

    expect(
      await screen.findByText(
        /Could not load submissions: You are not allowed to perform this action/
      )
    ).toBeInTheDocument();
  });
});
