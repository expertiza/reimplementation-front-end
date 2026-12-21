import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { participantColumns } from "../participantColumns";
import { transformAssignmentParticipant } from "../participantUtil";

const onAuthorizationChange = vi.fn();
const data = [
  transformAssignmentParticipant({ id: 5, can_submit: true, user: { username: "pat" } }),
];
const columns = participantColumns({
  onAuthorizationChange,
  onDelete: vi.fn(),
  showMentor: true,
});

const Harness = () => {
  const table = useReactTable({ data, columns, getCoreRowModel: getCoreRowModel() });
  return (
    <table>
      <tbody>
        {table.getRowModel().rows.map((row) => (
          <tr key={row.id}>
            {row.getVisibleCells().map((cell) => (
              <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

describe("participant columns", () => {
  it("shows permissions and saves a new authorization from the dropdown", () => {
    render(
      <MemoryRouter>
        <Harness />
      </MemoryRouter>
    );

    expect(screen.getByAltText("Can submit")).toBeInTheDocument();
    expect(screen.getByLabelText("Not can review")).toBeInTheDocument();
    const dropdown = screen.getByLabelText("Authorization for pat");
    expect(dropdown).toHaveValue("participant");
    fireEvent.change(dropdown, { target: { value: "reader" } });
    expect(onAuthorizationChange).toHaveBeenCalledWith(5, "reader");
    expect(screen.getByRole("link", { name: "pat" })).toHaveAttribute("href", "/impersonate");
  });
});
