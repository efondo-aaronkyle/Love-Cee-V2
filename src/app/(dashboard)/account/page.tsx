import { redirect } from "next/navigation";
import { AccountSecurityView } from "@/features/account/components/account-security-view";
import { getCurrentActor } from "@/server/auth/session";

export default async function AccountSecurityPage() {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/login?next=/account");
  }

  return (
    <AccountSecurityView
      user={{
        id: actor.id,
        fullName: actor.fullName,
        username: actor.username,
        email: actor.email,
        role: actor.role,
        permissions: actor.permissions,
      }}
    />
  );
}
