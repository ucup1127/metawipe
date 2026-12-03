import { connection } from "next/server";
import { KlyraApp } from "@/components/KlyraApp";

export default async function Home() {
  await connection();
  return <KlyraApp />;
}
