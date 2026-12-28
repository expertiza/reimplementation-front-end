import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ViewScores from "../ViewScores";

vi.mock("react-router-dom", () => ({
  useParams: () => ({ id: "1" }),
  useLoaderData: () => ({ name: "Assignment 1" }),
}));

const team = (team_name: string, score: number | null) => ({
  avg_score_of_our_work: score,
  min_score_of_our_work: score,
  max_score_of_our_work: score,
  team_members: {
    team_name,
    grade: null,
    comment: null,
    members: [{ name: "Ann", username: "a" }],
  },
});

const api = {
  data: { data: { team_scores: [team("Reviewed", 80), team("Unreviewed", null)] } },
  error: "",
  isLoading: false,
  sendRequest: vi.fn().mockResolvedValue(undefined),
};
vi.mock("../../../hooks/useAPI", () => ({ default: () => api }));

describe("ViewScores", () => {
  it("shows real team scores, and a dash rather than 0 for unreviewed teams", () => {
    render(<ViewScores />);

    expect(api.sendRequest).toHaveBeenCalledWith({ url: "/grades/1/view_all_scores" });
    expect(screen.getByRole("row", { name: /Reviewed Ann 80% 80% – 80%/ })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Unreviewed Ann — — —/ })).toBeInTheDocument();
  });

  it("handles a failed request, which useAPI rethrows", () => {
    // vitest fails the run on an unhandled rejection
    api.sendRequest.mockRejectedValueOnce(new Error("boom"));

    render(<ViewScores />);
  });
});
