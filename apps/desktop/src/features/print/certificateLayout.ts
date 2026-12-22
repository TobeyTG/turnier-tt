import { useStored } from "@/hooks/useStored";

/** How certificates look on this computer's printer and paper. */
export type CertificateLayout = {
  /** Places that get a certificate: 1 to this. */
  places: number;
  title: string;
  /** Pre-printed paper: only the player's lines, no heading, tournament name or frame. */
  preprinted: boolean;
  /** Space above the text in mm, to fit a pre-printed design. */
  top: number;
};

export const defaultCertificateLayout: CertificateLayout = { places: 4, title: "Urkunde", preprinted: false, top: 0 };

export function useCertificateLayout() {
  const [stored, setStored] = useStored("certificate-layout");
  const layout: CertificateLayout = { ...defaultCertificateLayout, ...(stored ? JSON.parse(stored) : {}) };
  return [layout, (next: Partial<CertificateLayout>) => setStored(JSON.stringify({ ...layout, ...next }))] as const;
}
