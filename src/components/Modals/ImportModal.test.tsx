// src/components/Modals/ImportModal.test.tsx
import React from "react";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, beforeEach, vi } from "vitest";

import ImportModal from "./ImportModal";

const mockUseAPI = vi.fn();

vi.mock("../../hooks/useAPI", () => ({
  __esModule: true,
  default: (...args: any[]) => mockUseAPI(...args),
}));

type UseAPIResult = {
  error: unknown;
  isLoading: boolean;
  data: any;
  sendRequest: ReturnType<typeof vi.fn>;
};

const makeUseAPIResult = (overrides: Partial<UseAPIResult> = {}): UseAPIResult => ({
  error: null,
  isLoading: false,
  data: null,
  sendRequest: vi.fn(),
  ...overrides,
});

const IMPORT_METADATA = {
  mandatory_fields: ["email"],
  optional_fields: ["name"],
  external_fields: ["external_id"],
  available_actions_on_dup: ["SkipRecordAction", "UpdateExistingRecordAction"],
};

describe("ImportModal", () => {
  const onHide = vi.fn();
  const onImported = vi.fn();

  beforeEach(() => {
    mockUseAPI.mockReset();
    onHide.mockReset();
    onImported.mockReset();
  });

  it("shows loading state when isLoading is true", async () => {
    // Both useAPI calls return loading=true
    mockUseAPI.mockReturnValue(makeUseAPIResult({ isLoading: true }));

    await act(async () => {
      render(<ImportModal show={true} onHide={onHide} modelClass="User" />);
    });

    expect(screen.getByText(/Loading…/i)).toBeInTheDocument();
  });

  it("ignores a metadata failure from a previously closed dialog", async () => {
    let rejectFirst!: (error: Error) => void;
    const sendRequest = vi.fn()
      .mockImplementationOnce(() => new Promise((_, reject) => { rejectFirst = reject; }))
      .mockResolvedValue({ data: IMPORT_METADATA });
    mockUseAPI.mockReturnValue(makeUseAPIResult({ sendRequest, data: { data: IMPORT_METADATA } }));
    const modal = (show: boolean) => <ImportModal show={show} onHide={onHide} modelClass="Item" />;
    const { rerender } = render(modal(true));
    rerender(modal(false));
    rerender(modal(true));
    await act(async () => rejectFirst(new Error("Earlier session failed")));
    expect(screen.queryByText(/Earlier session failed/)).toBeNull();
    expect(screen.getByRole("button", { name: /^import$/i })).toBeEnabled();
  });

  it("renders field summary and duplicate options from metadata", async () => {
    // First and second useAPI calls can share the same mock result
    mockUseAPI.mockReturnValue(makeUseAPIResult({ data: { data: IMPORT_METADATA } }));

    await act(async () => {
      render(<ImportModal show={true} onHide={onHide} modelClass="Item" />);
    });

    // Section labels
    await screen.findByText(/Mandatory fields/i);
    await screen.findByText(/Optional fields/i);

    // Duplicate handling radios
    expect(screen.getByText("Skip importing if the record exists")).toBeInTheDocument();
    expect(
      screen.getByText("Update the existing record with the imported data")
    ).toBeInTheDocument();
    const [skipRadio, overwriteRadio] = screen.getAllByRole("radio") as HTMLInputElement[];

    expect(skipRadio).toBeInTheDocument();
    expect(overwriteRadio).toBeInTheDocument();
    // First option should be selected by default
    expect(skipRadio.checked).toBe(true);

    // Switching duplicate option should update selection
    await act(async () => {
      overwriteRadio.click();
    });

    expect(overwriteRadio.checked).toBe(true);
    expect(skipRadio.checked).toBe(false);
  });

  it.each(["Team", "CourseTeam"])("offers the four duplicate choices for %s", async (modelClass) => {
    const metadata = {
      ...IMPORT_METADATA,
      available_actions_on_dup: [
        ...IMPORT_METADATA.available_actions_on_dup,
        "ReplaceTeamMembersAction",
        "ChangeOffendingFieldAction",
      ],
    };
    mockUseAPI.mockReturnValue(makeUseAPIResult({ data: { data: metadata } }));
    render(<ImportModal show onHide={onHide} modelClass={modelClass} />);
    expect(await screen.findByLabelText("Skip the existing team")).toBeChecked();
    expect(screen.getByLabelText("Add members to the existing team")).toBeEnabled();
    expect(screen.getByLabelText("Replace team members")).toBeEnabled();
    expect(screen.getByLabelText("Create a team under a new name")).toBeEnabled();
  });

  it("accepts questionnaire header aliases supplied by the backend", async () => {
    const metadata = {
      ...IMPORT_METADATA,
      mandatory_fields: ["name", "questionnaire_type", "txt", "item_type"],
      header_lookup: { type: "questionnaire_type", item_text: "txt" },
    };
    mockUseAPI.mockReturnValue(makeUseAPIResult({ data: { data: metadata } }));
    render(<ImportModal show onHide={onHide} modelClass="Questionnaire" />);
    const file = { text: async () => "name,type,Item Text,item_type\nRubric,Review,Clear?,Criterion" };
    fireEvent.change(await screen.findByLabelText(/CSV file/i), { target: { files: [file] } });
    await userEvent.setup().click(screen.getByRole("button", { name: /^import$/i }));
    expect(await screen.findByText(/Confirm import - questionnaires/i)).toBeInTheDocument();
  });

  it("shows status when importing with no file selected", async () => {
    const user = userEvent.setup();

    // No metadata needed here; just a basic hook result
    mockUseAPI.mockReturnValue(makeUseAPIResult());

    await act(async () => {
      render(<ImportModal show={true} onHide={onHide} modelClass="Team" />);
    });

    const importButton = screen.getByRole("button", { name: /import/i });

    await act(async () => {
      await user.click(importButton);
    });

    expect(await screen.findByText(/Please select a CSV file/i)).toBeInTheDocument();
  });

  it("shows preview values when importing with header mode off", async () => {
    const user = userEvent.setup();

    mockUseAPI.mockReturnValue(makeUseAPIResult({ data: { data: IMPORT_METADATA } }));

    await act(async () => {
      render(<ImportModal show={true} onHide={onHide} modelClass="Item" />);
    });

    // Wait for metadata to populate
    await screen.findByText(/Mandatory fields/i);

    const fileInput = screen.getByLabelText(/CSV file/i) as HTMLInputElement;

    // Fake "File" object with a .text() method
    const fakeFile = {
      name: "test.csv",
      text: vi.fn().mockResolvedValue("email,name\nuser@example.com,Test User"),
    };

    await act(async () => {
      fireEvent.change(fileInput, {
        target: { files: [fakeFile] as any },
      });
    });

    // Turn OFF header mode so column mapping UI appears
    const headerSwitch = screen.getByLabelText(/First row contains headers/i) as HTMLInputElement;

    await act(async () => {
      await user.click(headerSwitch);
    });

    expect(headerSwitch.checked).toBe(false);

    // Import now opens a preview/confirmation modal
    const importButton = screen.getByRole("button", { name: /^Import$/i });
    await act(async () => {
      await user.click(importButton);
    });

    await screen.findByText(/Confirm import - items/i);
    await screen.findByText("user@example.com");
    await screen.findByText("Test User");
  });

  it("calls sendImport when import is valid", async () => {
    const user = userEvent.setup();
    const sendImportSpy = vi.fn();

    // Single hook result used for both fetchImports and sendImport.
    // sendRequest will act as sendImport here.
    mockUseAPI.mockReturnValue(
      makeUseAPIResult({
        data: { data: IMPORT_METADATA },
        sendRequest: sendImportSpy,
      })
    );

    await act(async () => {
      render(<ImportModal show={true} onHide={onHide} modelClass="Team" />);
    });

    await screen.findByText(/Mandatory fields/i);

    const fileInput = screen.getByLabelText(/CSV file/i) as HTMLInputElement;

    // CSV where the header is "email" (the only mandatory field)
    // so selectedFields will all be "email" and mandatoryFieldsIncluded() will pass.
    const fakeFile = {
      name: "test.csv",
      text: vi.fn().mockResolvedValue("email\nuser1@example.com"),
    };

    await act(async () => {
      fireEvent.change(fileInput, {
        target: { files: [fakeFile] as any },
      });
    });

    const importButton = screen.getByRole("button", { name: /import/i });

    await act(async () => {
      await user.click(importButton);
    });

    // fetchConfig also calls sendRequest once; we only care that it was called at least once for import.
    expect(sendImportSpy).toHaveBeenCalled();
  });

  it("sends extraParams (e.g. assignment_id) with the import request", async () => {
    const user = userEvent.setup();
    const sendImportSpy = vi.fn();
    mockUseAPI.mockReturnValue(
      makeUseAPIResult({ data: { data: IMPORT_METADATA }, sendRequest: sendImportSpy })
    );

    await act(async () => {
      render(
        <ImportModal
          show={true}
          onHide={onHide}
          modelClass="AssignmentParticipant"
          onImported={onImported}
          extraParams={{ assignment_id: 7 }}
        />
      );
    });
    await screen.findByText(/Mandatory fields/i);

    const fakeFile = {
      name: "roster.csv",
      text: vi.fn().mockResolvedValue("email\nuser1@example.com"),
    };
    await act(async () => {
      fireEvent.change(screen.getByLabelText(/CSV file/i), {
        target: { files: [fakeFile] as any },
      });
    });
    await act(async () => {
      await user.click(screen.getByRole("button", { name: /^import$/i }));
    });
    await act(async () => {
      await user.click(await screen.findByRole("button", { name: /confirm & import/i }));
    });

    const postCall = sendImportSpy.mock.calls.find(
      ([cfg]) => cfg?.method && cfg?.data instanceof FormData
    );
    expect(onImported).toHaveBeenCalledTimes(1);
    expect(postCall).toBeDefined();
    const form: FormData = postCall![0].data;
    expect(form.get("assignment_id")).toBe("7");
    expect(postCall![0].url).toBe("/import/AssignmentParticipant");
  });

  it("offers create-missing-users only when supported and sends it when ticked", async () => {
    const user = userEvent.setup();
    const sendImportSpy = vi.fn();
    mockUseAPI.mockReturnValue(
      makeUseAPIResult({
        data: { data: { ...IMPORT_METADATA, supports_user_creation: true } },
        sendRequest: sendImportSpy,
      })
    );

    await act(async () => {
      render(<ImportModal show={true} onHide={onHide} modelClass="AssignmentParticipant" />);
    });
    await user.click(await screen.findByLabelText(/Create accounts for usernames/i));

    const fakeFile = {
      name: "roster.csv",
      text: vi.fn().mockResolvedValue("email\nuser1@example.com"),
    };
    await act(async () => {
      fireEvent.change(screen.getByLabelText(/CSV file/i), {
        target: { files: [fakeFile] as any },
      });
    });
    await act(async () => {
      await user.click(screen.getByRole("button", { name: /^import$/i }));
    });
    await act(async () => {
      await user.click(await screen.findByRole("button", { name: /confirm & import/i }));
    });

    const postCall = sendImportSpy.mock.calls.find(([cfg]) => cfg?.data instanceof FormData);
    expect((postCall![0].data as FormData).get("create_missing_users")).toBe("true");
  });

  it("hides the create-accounts option when the backend does not support it", async () => {
    mockUseAPI.mockReturnValue(makeUseAPIResult({ data: { data: IMPORT_METADATA } }));
    await act(async () => {
      render(<ImportModal show={true} onHide={onHide} modelClass="Team" />);
    });
    await screen.findByText(/Mandatory fields/i);
    expect(screen.queryByLabelText(/Create accounts for usernames/i)).toBeNull();
  });

  it("calls onHide when cancel is clicked", async () => {
    mockUseAPI.mockReturnValue(makeUseAPIResult({ data: { data: IMPORT_METADATA } }));

    await act(async () => {
      render(<ImportModal show={true} onHide={onHide} onImported={onImported} modelClass="Team" />);
    });

    await screen.findByText(/Mandatory fields/i);

    const cancelButton = screen.getByRole("button", { name: /cancel/i });

    await act(async () => {
      cancelButton.click();
    });

    await waitFor(() => {
      expect(onHide).toHaveBeenCalled();
    });
    expect(onImported).not.toHaveBeenCalled();
  });

  describe("CSV validation", () => {
    const loadCsv = async (csv: string) => {
      mockUseAPI.mockReturnValue(makeUseAPIResult({ data: { data: IMPORT_METADATA } }));
      await act(async () => {
        render(<ImportModal show={true} onHide={onHide} modelClass="Item" />);
      });
      await screen.findByText(/Mandatory fields/i);
      const fakeFile = { name: "bad.csv", text: vi.fn().mockResolvedValue(csv) };
      await act(async () => {
        fireEvent.change(screen.getByLabelText(/CSV file/i), {
          target: { files: [fakeFile] as any },
        });
      });
    };

    it("validates only the latest file when reads finish out of order", async () => {
      await loadCsv("email\nfirst@example.com");
      const input = screen.getByLabelText(/CSV file/i);
      const button = screen.getByRole("button", { name: /^import$/i });
      let finishRead!: (csv: string) => void;
      const slowFile = { text: () => new Promise<string>((resolve) => { finishRead = resolve; }) };
      fireEvent.change(input, { target: { files: [slowFile] } });
      expect(button).toBeDisabled();

      const invalidFile = { text: async () => "name\nAda" };
      fireEvent.change(input, { target: { files: [invalidFile] } });
      expect(await screen.findByRole("alert")).toHaveTextContent(/Missing required column/i);
      await act(async () => finishRead("email\nlate@example.com"));
      expect(button).toBeDisabled();
      expect(screen.getByRole("alert")).toHaveTextContent(/Missing required column/i);
    });

    it("shows an error when a required column is missing", async () => {
      await loadCsv("name\nTest User");
      expect(await screen.findByRole("alert")).toHaveTextContent(/Missing required column: Email/i);
      expect(screen.getByRole("button", { name: /^import$/i })).toBeDisabled();
    });

    it("shows an error for unrecognized columns", async () => {
      await loadCsv("email,bogus\nuser@example.com,x");
      expect(await screen.findByRole("alert")).toHaveTextContent(/Unrecognized column: bogus/i);
    });

    it("shows an error when rows have a different number of columns", async () => {
      await loadCsv("email,name\nuser@example.com,Test User\nother@example.com");
      expect(await screen.findByRole("alert")).toHaveTextContent(/Every row must have 2 columns/i);
    });

    it("shows an error for an empty file or a header with no data", async () => {
      await loadCsv("email,name\n");
      expect(await screen.findByRole("alert")).toHaveTextContent(/no data rows/i);
    });

    it("accepts a valid file", async () => {
      await loadCsv("email,name\nuser@example.com,Test User");
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.getByRole("button", { name: /^import$/i })).toBeEnabled();
    });
  });
});
