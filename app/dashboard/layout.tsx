import type { ReactNode } from "react";
import { forms, requireAccountId, requireOwner } from "@/lib/server";
import Header from "../_components/Header";
import SideNav from "./_components/SideNav";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const [owner, accountId] = await Promise.all([requireOwner(), requireAccountId()]);
  const [formCount, aiUsesLeft] = await Promise.all([forms().count(owner), forms().aiUsesLeft(accountId)]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <div className="flex flex-1 flex-col md:flex-row">
        <SideNav formCount={formCount} aiUsesLeft={aiUsesLeft} />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
