import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import ExportModal from "./ExportModal";

const request = vi.fn().mockResolvedValue({ data: { file: "", message: "Exported" } });
const metadata = { mandatory_fields: ["name"], optional_fields: [], external_fields: [] };

const api = { data: { data: metadata }, sendRequest: request };
vi.mock("../../hooks/useAPI", () => ({ default: () => api }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("includes public questionnaires only when the checkbox is selected", async () => {
  vi.stubGlobal("URL", { createObjectURL: () => "blob:questionnaires" });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  const user = userEvent.setup();
  const { rerender } = render(<ExportModal show onHide={vi.fn()} modelClass="Questionnaire" />);
  const checkbox = await screen.findByLabelText(/Include public questionnaires/);
  expect(checkbox).not.toBeChecked();
  await user.click(checkbox);
  await user.click(screen.getByRole("button", { name: /^export$/i }));
  expect(await screen.findByText("Exported", { exact: false })).toBeInTheDocument();
  const post = request.mock.calls.find(([config]) => config.data instanceof FormData);
  expect(post?.[0].data.get("include_public")).toBe("true");

  rerender(<ExportModal show onHide={vi.fn()} modelClass="User" />);
  expect(screen.queryByLabelText(/Include public questionnaires/)).toBeNull();
});
