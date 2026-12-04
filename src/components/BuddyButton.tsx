import { toggleBuddy } from "@/lib/actions";
import { SubmitButton } from "./FormBits";

/** Add / remove a buddy. One-way, and the other person is not told. */
export function BuddyButton({ id, username, added }: { id: number; username: string; added: boolean }) {
  return (
    <form action={toggleBuddy}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="username" value={username} />
      <input type="hidden" name="added" value={added ? "1" : "0"} />
      <SubmitButton className={added ? "btn-quiet" : "btn"}>{added ? "✓ Your buddy" : "Add as buddy"}</SubmitButton>
    </form>
  );
}
