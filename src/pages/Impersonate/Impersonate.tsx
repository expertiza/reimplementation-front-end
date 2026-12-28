import { Container } from "react-bootstrap";
import { useLocation } from "react-router-dom";

// Placeholder until the Impersonate User task replaces it.
const Impersonate = (): JSX.Element => {
  const { state } = useLocation();
  return (
    <Container className="mt-4 text-center">
      <h2>Impersonate User</h2>
      <p>
        {state?.username ? `Impersonating ${state.username}` : "Impersonation"} is not available
        yet.
      </p>
    </Container>
  );
};

export default Impersonate;
