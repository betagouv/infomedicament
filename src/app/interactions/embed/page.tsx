import { StartDsfrOnHydration } from "@/dsfr-bootstrap";
import { Suspense } from "react";
import InteractionsWithSelection, {
  interactionsMetadata,
  type InteractionsPageProps,
} from "@/components/interactions/InteractionsWithSelection";

export const generateMetadata = interactionsMetadata;

export default function Page({ searchParams }: InteractionsPageProps) {
  return (
    <>
      <StartDsfrOnHydration />
      <Suspense fallback={<p role="status">Chargement des interactions…</p>}>
        <InteractionsWithSelection searchParams={searchParams} />
      </Suspense>
    </>
  );
}
