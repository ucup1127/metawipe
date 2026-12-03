import { connection } from "next/server";
import { MetaWipeApp } from "@/components/MetaWipeApp";

export default async function Home() {
  await connection();
  return <MetaWipeApp />;
}
