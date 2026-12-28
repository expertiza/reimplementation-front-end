import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import axiosClient from "utils/axios_client";
import ReviewFiles from "./ReviewFiles";

vi.mock("utils/axios_client", () => ({
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

describe("ReviewFiles", () => {
  // A failed download shows an error that disappears on retry, and an upload in progress tells the
  // parent it is busy (so the review is not submitted under it).
  it("clears a download error on retry and reports a pending upload", async () => {
    const get = vi.mocked(axiosClient.get);
    get.mockResolvedValue({ data: [{ name: "a.txt", size: 5 }] });
    vi.mocked(axiosClient.post).mockReturnValue(new Promise(() => {}));
    const onBusyChange = vi.fn();
    const { container } = render(
      <ReviewFiles mapId={1} readOnly={false} onBusyChange={onBusyChange} />
    );
    const link = await screen.findByRole("button", { name: "a.txt" });

    get.mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(link);
    await screen.findByRole("alert");
    get.mockReturnValueOnce(new Promise(() => {}));
    fireEvent.click(link);
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["x"], "b.txt")] } });
    await waitFor(() => expect(onBusyChange).toHaveBeenLastCalledWith(true));
  });
});
