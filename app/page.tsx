import { requireLibrarySession } from "./library-auth";
import { StoryLibrary } from "./story-library";

export const dynamic = "force-dynamic";

export default async function Home() {
  await requireLibrarySession("/");
  return <StoryLibrary />;
}
