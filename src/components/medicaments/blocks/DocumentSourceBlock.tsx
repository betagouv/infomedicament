import { fr } from "@codegouvfr/react-dsfr";

export default function DocumentSourceBlock({ url }: { url?: string | null }) {
  if (!url) return null;

  return (
    <aside
      className={fr.cx("fr-callout", "fr-mb-3w")}
      aria-label="Source du document"
    >
      <p className={fr.cx("fr-mb-1w")}>
        Ce contenu a été extrait automatiquement d’un document PDF publié par
        l’Agence européenne des médicaments (EMA). L’extraction peut comporter
        des erreurs de mise en forme ou de transcription.
      </p>
      <a href={url} target="_blank" rel="noopener noreferrer">
        Consulter le document PDF sur le site de l’EMA
      </a>
    </aside>
  );
}
