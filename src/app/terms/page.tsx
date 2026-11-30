import { LegalDocument } from "@/components/legal-document";
import { termsOfService } from "@/content/legal/terms-of-service";

export const metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return <LegalDocument markdown={termsOfService} />;
}
