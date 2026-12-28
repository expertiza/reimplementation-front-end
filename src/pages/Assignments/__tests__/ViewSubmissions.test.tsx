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

// The URL params, changeable so a test can move the page to another assignment
const mockParams = vi.hoisted(() => ({ current: { id: "4" } }));

// The page reads the assignment id from the URL and its name from the route loader
vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useParams: () => mockParams.current,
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
// A new element each call, so rerender() actually renders the page again
const page = () => (
  <MemoryRouter>
    <ViewSubmissions />
  </MemoryRouter>
);
const renderPage = () => render(page());

// Team ids in the order the rows are shown, read from each row's History link
// (the files' nested table has rows too, so counting table rows would not work)
const teamIdOrder = () =>
  screen
    .getAllByRole("link", { name: "History" })
    .map((link) => link.getAttribute("href")?.match(/viewsubmissions\/(\d+)\/history/)?.[1]);

describe("ViewSubmissions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockParams.current = { id: "4" };
  });

  // Happy path: one row per team with its topic, name, members, files and hyperlinks,
  // fetched for the assignment in the URL, with the assignment name in the heading.
  test("shows each team's topic, members, files and hyperlinks", async () => {
    mockedList.mockResolvedValueOnce([alphaTeam]);

    renderPage();

    const row = (await screen.findByText("Team Alpha")).closest("tr") as HTMLElement;
    expect(within(row).getByText("E1 - Caching")).toBeInTheDocument();
    expect(within(row).getByText("Student Two")).toBeInTheDocument();
    // The file is listed in the Files column with its size and date in brackets
    expect(within(row).getByText(/report\.pdf/)).toBeInTheDocument();
    expect(within(row).getByText(/^\(2 KB, .+\)$/)).toBeInTheDocument();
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
  // and a team with nothing submitted shows "No hyperlinks" and "No files" instead of empty cells.
  test("hides the Topic column without topics and shows empty states", async () => {
    mockedList.mockResolvedValueOnce([
      { ...alphaTeam, topic: null, members: [], files: [], hyperlinks: [] },
    ]);

    renderPage();

    expect(await screen.findByText("No hyperlinks")).toBeInTheDocument();
    expect(screen.getByText("No files")).toBeInTheDocument();
    expect(screen.getByText("No members")).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Topic" })).not.toBeInTheDocument();
  });

  // Rows start sorted by topic (teams without one first), then by team name in natural order
  // ("Team 8" before "Team 16"), whatever order the server sent them in.
  test("starts sorted by topic, then team name", async () => {
    mockedList.mockResolvedValueOnce([
      { ...alphaTeam, id: 16, name: "Team 16", topic: null },
      { ...alphaTeam, id: 8, name: "Team 8", topic: null },
      { ...alphaTeam, id: 3, name: "Team 3", topic: { id: 9, identifier: "E2", name: "Zebra" } },
    ]);

    renderPage();

    await screen.findByText("Team 8");
    expect(teamIdOrder()).toEqual(["8", "16", "3"]);
  });

  // Clicking a sortable header (Team) re-sorts the rows by it, and clicking again reverses them.
  test("sorts by a column when its header is clicked", async () => {
    mockedList.mockResolvedValueOnce([
      { ...alphaTeam, id: 1, name: "Team A", topic: { id: 1, identifier: "E1", name: "B" } },
      { ...alphaTeam, id: 2, name: "Team B", topic: { id: 2, identifier: "E1", name: "A" } },
    ]);

    renderPage();

    await screen.findByText("Team A");
    // The header shows an arrow (🔼/🔽) after the first click
    const teamHeader = /^Team( 🔼| 🔽)?$/;
    // Starts in topic order: "E1 - A" (Team B, id 2) before "E1 - B" (Team A, id 1)
    expect(teamIdOrder()).toEqual(["2", "1"]);

    fireEvent.click(screen.getByText(teamHeader));
    expect(teamIdOrder()).toEqual(["1", "2"]);

    fireEvent.click(screen.getByText(teamHeader));
    expect(teamIdOrder()).toEqual(["2", "1"]);
  });

  // Members, Hyperlinks and Files can hold several entries per cell, so clicking their headers
  // does not sort (no arrow appears).
  test.each(["Members", "Hyperlinks", "Files"])(
    "does not sort by the %s column",
    async (header) => {
      mockedList.mockResolvedValueOnce([alphaTeam]);

      renderPage();

      fireEvent.click(await screen.findByText(header));
      expect(screen.getByText(header).textContent).toBe(header);
    }
  );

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

  // Going from /assignments/edit/4/viewsubmissions to /assignments/edit/5/viewsubmissions
  // inside the app (a link or the browser's Back/Forward, not typing the URL, which reloads
  // the page) clears assignment 4's error, and assignment 5's teams show once they load.
  test("clears a failed load when the assignment changes", async () => {
    mockedList.mockRejectedValueOnce(new Error("Not found"));
    const { rerender } = renderPage();
    expect(await screen.findByText(/Could not load submissions: Not found/)).toBeInTheDocument();

    mockedList.mockResolvedValueOnce([alphaTeam]);
    mockParams.current = { id: "5" };
    rerender(page());

    expect(await screen.findByText("Team Alpha")).toBeInTheDocument();
    expect(screen.queryByText(/Could not load submissions/)).not.toBeInTheDocument();
    expect(mockedList).toHaveBeenLastCalledWith("5");
  });

  // Going from /assignments/edit/4/viewsubmissions to /assignments/edit/5/viewsubmissions
  // inside the app (a link or the browser's Back/Forward) hides assignment 4's teams while
  // assignment 5's load, so nobody can click an old team's History link or file by mistake.
  test("hides the previous assignment's teams while the next one loads", async () => {
    mockedList.mockResolvedValueOnce([alphaTeam]);
    const { rerender } = renderPage();
    expect(await screen.findByText("Team Alpha")).toBeInTheDocument();

    mockedList.mockReturnValueOnce(new Promise(() => {}));
    mockParams.current = { id: "5" };
    rerender(page());

    expect(screen.queryByText("Team Alpha")).not.toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Loading submissions" })).toBeInTheDocument();
  });
});
