/**
 * app/page.tsx — Home page (route: /).
 *
 * Server Component shell that renders the ResuMadeApp client component tree.
 * Keeping this file minimal allows Next.js to stream the page shell immediately
 * while the client component hydrates.
 */
import { ResuMadeApp } from "@/components/ResuMadeApp";

export default function Home() {
  return <ResuMadeApp />;
}
