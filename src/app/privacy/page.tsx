import { LegalDocument } from "@/components/legal-document";
import { privacyPolicy } from "@/content/legal/privacy-policy";

export const metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return <LegalDocument markdown={privacyPolicy} />;
}
