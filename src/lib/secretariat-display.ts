/** Scope shared by result cards and deliverable cards. */
export type SecretariatDisplayRecord = {
  id: string;
  priority: string;
  budgetSection?: {
    id: string;
    number: string;
    name: string;
    programme?: { number: number; title: string } | null;
  };
  component?: string | null;
  detailsAvailable?: boolean;
  scopeAvailable?: boolean;
  reference: {
    entity: string;
    context: {
      entity: { id: string; name: string; code?: string | null };
      subprogramme?: { id: string; name: string };
    };
  };
};
