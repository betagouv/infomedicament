"use client";

import { HTMLAttributes } from "react";
import styled from "styled-components";
import { fr } from "@codegouvfr/react-dsfr";
import ContentContainer from "@/components/generic/ContentContainer";
import DocumentHtml from "../DocumentHtml";
import { NoticeData } from "@/types/SpecialiteTypes";
import { DetailedSpecialite } from "@/types/SpecialiteTypes";
import { Definition } from "@/types/GlossaireTypes";
import { isCentralisee } from "@/utils/specialites";
import CentraliseBlock from "../blocks/CentraliseBlock";
import DocumentSourceBlock from "../blocks/DocumentSourceBlock";

const NoticeBlockContainer = styled.div`
  .notice-highlight {
    background-color: var(--green-tilleul-verveine-950-100);
    border-radius: 2px;
  }
  .notice-highlight-quote {
    background-color: var(--yellow-tournesol-950-100);
    color: inherit;
    border-radius: 2px;
  }

  :root[data-fr-theme="dark"] & {
    .notice-highlight,
    .notice-highlight-quote {
      background-color: var(--yellow-tournesol-sun-407-moon-922);
      color: #161616;
    }
  }
`;

interface NoticeBlockProps extends HTMLAttributes<HTMLDivElement> {
  notice?: NoticeData;
  specialite?: DetailedSpecialite;
  definitions?: Definition[];
}

function NoticeBlock({
  notice,
  specialite,
  definitions,
  ...props
}: NoticeBlockProps) {
  return (
    <NoticeBlockContainer
      {...props}
      className={[props.className, fr.cx("fr-mt-3w")].join(" ")}
    >
      <ContentContainer
        id="noticeContainer"
        data-print-subtitle={notice?.dateNotif || undefined}
      >
        {notice ? (
          <>
            <DocumentSourceBlock url={notice.sourcePdfUrl} />
            <DocumentHtml
              contentHtml={notice.contentHtml}
              definitions={definitions}
            />
          </>
        ) : specialite && isCentralisee(specialite) ? (
          <CentraliseBlock />
        ) : null}
      </ContentContainer>
    </NoticeBlockContainer>
  );
}

export default NoticeBlock;
