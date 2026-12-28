import { act, renderHook } from "@testing-library/react";
import axios from "axios";
import { describe, expect, it, vi } from "vitest";
import useAPI from "../useAPI";

vi.mock("axios", () => ({
  default: Object.assign(vi.fn(), {
    defaults: { headers: { common: {}, post: {}, put: {}, patch: {} } },
  }),
}));

describe("useAPI", () => {
  it("sets an error message even when the error response has no body", async () => {
    vi.mocked(axios).mockRejectedValueOnce({
      message: "Request failed with status code 500",
      response: { status: 500, data: "" },
    });
    const { result } = renderHook(() => useAPI());

    await act(() => result.current.sendRequest({ url: "/x" }).catch(() => {}));

    expect(result.current.error).toBe("Request failed with status code 500");
  });
});
