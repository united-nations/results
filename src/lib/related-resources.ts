import {
  BarChart3,
  BookOpen,
  FileText,
  Globe2,
  Landmark,
  Layers,
  Network,
  Users,
  Target,
  LayoutGrid,
  ListChecks,
  type LucideIcon,
} from "lucide-react";

export type RelatedResource = {
  title: string;
  description: string;
  href: string;
  icon: LucideIcon;
};

/** The UNSDG Chair's report on the results of the UN development
 * system, by SDG. */
export const chairReportResults: RelatedResource = {
  title: "UNSDG Chair Report: SDG results",
  description:
    "Results of the UN development system by SDG, from the 2026 report of the UNSDG Chair.",
  href: "https://unsdg.un.org/2026-unsdg-chair-report/sdg-results",
  icon: Target,
};

export const openUN: RelatedResource = {
  title: "Open UN",
  description: "Financial data on the UN Secretariat and the wider UN System.",
  href: "https://open.un.org/",
  icon: BarChart3,
};

export const systemChart: RelatedResource = {
  title: "UN System Chart",
  description: "Organizational structure of the United Nations system.",
  href: "https://systemchart.un.org/",
  icon: Network,
};

export const uninfo: RelatedResource = {
  title: "UN INFO",
  description:
    "Country-level Cooperation Frameworks, results and financial reporting.",
  href: "https://uninfo.org/",
  icon: FileText,
};

export const mandates: RelatedResource = {
  title: "UN Mandate Registry",
  description: "Explore UN mandates and their links to programmes and results.",
  href: "https://mandates.un.org/",
  icon: Landmark,
};

export const unsdg: RelatedResource = {
  title: "UN Sustainable Development Group",
  description: "How the UN works together to advance sustainable development.",
  href: "https://unsdg.un.org/",
  icon: Users,
};

export const secretariatResources: readonly RelatedResource[] = [
  mandates,
  openUN,
];

/** The home page: UN INFO and the Chair Report. The sister sites moved
 * to the SiteFamily band above the footer (owner, 18 Dec 2026). */
export const homeResources: readonly (readonly RelatedResource[])[] = [
  [uninfo, chairReportResults],
];

export const organizationResources: readonly RelatedResource[] = [
  openUN,
  systemChart,
];

export const countryTeamResources: readonly RelatedResource[] = [
  uninfo,
  unsdg,
  chairReportResults,
  openUN,
  systemChart,
];

export const evaluationResources: readonly RelatedResource[] = [
  {
    title: "Country-team evaluations",
    description:
      "Evaluation documents from UN country teams in the UNSDG resource library.",
    href: "https://unsdg.un.org/resources/unct-key-documents?f%5B0%5D=country_document_type_api:Eval&page=0",
    icon: FileText,
  },
  {
    title: "System-Wide Evaluation Office",
    description:
      "Independent evaluation evidence on collective UN development results.",
    href: "https://www.un.org/system-wide-evaluation-office/en",
    icon: Globe2,
  },
  {
    title: "United Nations Evaluation Group",
    description:
      "Evaluation standards, guidance and learning across the UN System.",
    href: "https://www.unevaluation.org/",
    icon: BookOpen,
  },
  {
    title: "Global SDG Synthesis Coalition",
    description: "Syntheses of evaluation evidence on what advances the SDGs.",
    href: "https://www.sdgsynthesiscoalition.org/",
    icon: Layers,
  },
];

export const evaluationEvidenceMaps: readonly RelatedResource[] = [
  {
    title: "By country",
    description: "Explore evaluation evidence by country and territory.",
    href: "https://system-wide-evaluation-office.github.io/UN_evaluation_evidence_map/#",
    icon: Globe2,
  },
  {
    title: "By SDG",
    description:
      "Explore evaluation coverage across the Sustainable Development Goals.",
    href: "https://www.sdgsynthesiscoalition.org/sites/default/files/2024-10/UNSWE_Interactive%20Evaluation%20Evidence%20Map_SDGs_v1.0.html",
    icon: Target,
  },
  {
    title: "By QCPR priority",
    description:
      "See evaluation coverage by Quadrennial Comprehensive Policy Review priority.",
    href: "https://www.sdgsynthesiscoalition.org/sites/default/files/2024-10/UNSWE_Interactive%20Evaluation%20Evidence%20Map_QCPR_coverage_v1.0.html",
    icon: LayoutGrid,
  },
  {
    title: "By QCPR priority (detailed evidence)",
    description: "Explore detailed evaluation evidence for each QCPR priority.",
    href: "https://www.sdgsynthesiscoalition.org/sites/default/files/2024-10/UNSWE_Interactive%20Evaluation%20Evidence%20Map_QCPR_detailed%20evidence_V1.0.html",
    icon: ListChecks,
  },
];
