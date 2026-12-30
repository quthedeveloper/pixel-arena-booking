import { useNavigate } from "react-router-dom";
import { LogIn } from "lucide-react";
import Modal from "./Modal";

interface Props {
  returnTo: string;
  onClose: () => void;
}

export default function LoginPromptModal({ returnTo, onClose }: Props) {
  const navigate = useNavigate();

  return (
    <Modal title="Log in to book" onClose={onClose}>
      <div className="modal-body">
        <span className="modal-icon">
          <LogIn size={26} aria-hidden />
        </span>
        <p>
          You need an account to book a station, so we can keep your booking code
          and session safe. Log in or create an account and we will bring you
          straight back here.
        </p>
        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate("/login", { state: { returnTo } })}
          >
            Log in
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => navigate("/register", { state: { returnTo } })}
          >
            Create account
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Maybe later
          </button>
        </div>
      </div>
    </Modal>
  );
}
