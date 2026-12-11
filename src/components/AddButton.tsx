import React from "react";
import { Button } from "react-bootstrap";
import { IoIosAddCircle } from "react-icons/io";

interface AddButtonProps {
  onClick: () => void;
  /** Tooltip and accessible name, e.g. "New user". */
  title: string;
  size?: number;
}

/** The green circular plus used for every "add / new" action across the site. */
const AddButton: React.FC<AddButtonProps> = ({ onClick, title, size = 38 }) => (
  <Button variant="link" onClick={onClick} title={title} aria-label={title} className="p-0">
    <IoIosAddCircle size={size} color="#388e3c" />
  </Button>
);

export default AddButton;
