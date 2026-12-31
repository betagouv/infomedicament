import ClientHeader from "@/components/ClientHeader";
import { getAtcMenuItems } from "@/db/utils/atc";

export default async function InfoMedicamentHeader() {
  "use cache: remote";

  const atcs = await getAtcMenuItems();

  return (
    <ClientHeader
      atcs={atcs}
      maintenanceMode={process.env.MAINTENANCE_MODE?.toLowerCase() === "true"}
    />
  );
}
