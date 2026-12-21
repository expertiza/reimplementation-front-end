import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import axiosClient from "utils/axios_client";
import StudentReviewList from "./StudentReviewList";

vi.mock("utils/axios_client", () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const listData = (overrides: Record<string, unknown> = {}) => ({
  assignment_id: 1,
  assignment_name: "A1",
  is_calibrated: false,
  is_dynamic: true,
  can_choose_topic_to_review: false,
  topics_assigned_by_bidding: false,
  num_reviews_required: 5,
  num_review_rounds: 1,
  can_request_review: true,
  num_reviews_total: 3,
  num_reviews_completed: 1,
  num_reviews_in_progress: 0,
  reviews: [
    {
      mapping_id: 1,
      reviewee_team_id: 1,
      reviewee_team_name: "Team 1",
      topic_id: null,
      topic_name: null,
      status: "completed",
      submission_updated: false,
      for_calibration: false,
      round: 1,
      previous_versions: [],
    },
  ],
  ...overrides,
});

const renderList = async (overrides: Record<string, unknown> = {}) => {
  vi.mocked(axiosClient.get).mockResolvedValue({ data: listData(overrides) });
  render(
    <MemoryRouter initialEntries={["/student_review/list/1"]}>
      <Routes>
        <Route path="/student_review/list/:assignmentId" element={<StudentReviewList />} />
      </Routes>
    </MemoryRouter>
  );
  await screen.findByText("Required");
};

describe("StudentReviewList", () => {
  // One-round assignment below its cap: Required tile, "View" without a round, and the request button.
  it("shows the required count, a plain View for one round, and the request button", async () => {
    await renderList();

    expect(screen.getByText("5")).toBeTruthy();
    expect(screen.getByRole("link", { name: "View" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Assign me a review" })).toBeTruthy();
  });

  // Several rounds: the link says which round. At the allowed cap there is no request button.
  it("names the round when there are several, and hides the button at the allowed cap", async () => {
    await renderList({ num_review_rounds: 2, can_request_review: false });

    expect(screen.getByRole("link", { name: "View (Round 1)" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Assign me a review" })).toBeNull();
  });
});
