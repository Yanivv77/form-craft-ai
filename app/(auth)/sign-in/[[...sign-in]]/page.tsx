"use client";

import dynamic from "next/dynamic";

const SignIn = dynamic(() => import("@clerk/nextjs").then((clerk) => clerk.SignIn), {
  ssr: false,
  loading: () => <div className="h-[460px] w-full max-w-sm rounded-3xl bg-card motion-safe:animate-pulse" />,
});

export default function SignInPage() {
  return <SignIn path="/sign-in" />;
}
