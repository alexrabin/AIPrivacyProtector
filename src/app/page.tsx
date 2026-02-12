import { redirect } from "next/navigation";
import { hasUserChoices } from "./actions/user-choices";

export default async function Home() {
  // Check if user has configured their privacy concerns
  const hasChoices = await hasUserChoices();

  // Redirect to appropriate page
  if (hasChoices) {
    redirect("/analyze");
  } else {
    redirect("/onboarding");
  }
}
