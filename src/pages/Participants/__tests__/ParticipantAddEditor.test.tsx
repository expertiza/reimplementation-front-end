import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ParticipantAddEditor from "../ParticipantAddEditor";

vi.mock("react-router-dom", () => ({
  useParams: () => ({ courseId: "7" }),
  useNavigate: () => vi.fn(),
}));
vi.mock("react-redux", () => ({
  useDispatch: () => vi.fn(),
  useSelector: () => ({ user: { id: 1 } }),
}));

const api = {
  data: { data: [{ id: 3, username: "ann", name: "Ann" }] },
  error: "",
  sendRequest: vi.fn(),
};
// The same object serves both the user list and the add request
vi.mock("../../../hooks/useAPI", () => ({ default: () => api }));

describe("ParticipantAddEditor for a course", () => {
  it("asks for no authorization and posts to the course", async () => {
    render(<ParticipantAddEditor />);
    expect(screen.queryByText("Role")).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("Enter a user login"), {
      target: { value: "ann" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add participant" }));

    await waitFor(() =>
      expect(api.sendRequest).toHaveBeenCalledWith({
        url: "/participants/course/7",
        method: "POST",
        data: { user_id: 3 },
      })
    );
  });
});
