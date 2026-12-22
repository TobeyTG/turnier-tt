import Tournaments from "@/components/Tournaments";
import { PageHeader } from "@/components/Page";

export default function Home() {
  return (
    <>
      <PageHeader
        title="Turniere"
        description="Ergebnisse aktualisieren sich von selbst, sobald sie in der Halle eingetragen werden."
      />
      <Tournaments />
    </>
  );
}
