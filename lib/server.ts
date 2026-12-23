import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "@/configs/db";
import { formStore } from "./forms";

export const forms = formStore(db);

export async function getUserEmail(): Promise<string | undefined> {
  return (await currentUser())?.primaryEmailAddress?.emailAddress;
}

/** Stays the same when the user changes their email. Redirects guests to sign in. */
export async function requireAccountId(): Promise<string> {
  const { userId, redirectToSignIn } = await auth();
  return userId ?? redirectToSignIn();
}

/** The signed-in user's email, which is what form rows are owned by. Redirects guests to sign in. */
export async function requireOwner(): Promise<string> {
  const email = await getUserEmail();
  return email ?? (await auth()).redirectToSignIn();
}
