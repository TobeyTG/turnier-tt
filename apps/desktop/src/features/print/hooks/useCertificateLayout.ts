import { useStored } from "@/hooks/useStored";
import { type CertificateLayout, defaultCertificateLayout } from "../lib/certificateLayout";

export function useCertificateLayout() {
  const [stored, setStored] = useStored("certificate-layout");
  const layout: CertificateLayout = { ...defaultCertificateLayout, ...(stored ? JSON.parse(stored) : {}) };
  return [layout, (next: Partial<CertificateLayout>) => setStored(JSON.stringify({ ...layout, ...next }))] as const;
}
