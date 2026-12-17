import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import axiosClient from "utils/axios_client";
import ResponsePage from "./ResponsePage";

vi.mock("utils/axios_client", () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const upload = (id: number, txt: string) => ({
  id,
  txt,
  item_type: "Upload file",
  weight: null,
  seq: id,
});

describe("ResponsePage", () => {
  // A rubric with two upload questions shows both texts, but only one place to add files.
  it("shows every upload question with one shared file box", async () => {
    vi.mocked(axiosClient.get).mockImplementation((url: string) =>
      Promise.resolve({
        data:
          url === "/responses/files"
            ? []
            : {
                map_id: 1,
                accepts_files: true,
                questionnaire: {
                  id: 1,
                  name: "Rubric",
                  min_item_score: 0,
                  max_item_score: 5,
                  items: [upload(1, "Attach source"), upload(2, "Attach test results")],
                },
                response: { id: 1, is_submitted: false, answers: [] },
              },
      })
    );
    const { container } = render(
      <MemoryRouter initialEntries={["/assignments/1/responses/1"]}>
        <Routes>
          <Route
            path="/assignments/:assignmentId/responses/:mappingId"
            element={<ResponsePage />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("1. Attach source")).toBeTruthy();
    expect(screen.getByText("2. Attach test results")).toBeTruthy();
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(1);
  });
});
