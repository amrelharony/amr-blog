import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdminUser } from "@/lib/auth/require-admin";
import Seal from "@/components/admin/Seal";
import SignIn from "./SignIn";

export const metadata: Metadata = { title: { absolute: "Sign in · Console" } };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await isAdminUser()) redirect("/admin");
  return (
    <main className="adm-login" id="main-content">
      <div className="adm-brand"><Seal /><span><b>Fintech Bilinguals</b><span>Console</span></span></div>
      <SignIn />
      <p><Link className="adm-link" href="/">Back to the site</Link></p>
    </main>
  );
}
