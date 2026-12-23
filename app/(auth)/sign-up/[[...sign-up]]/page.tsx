"use client";

import dynamic from "next/dynamic";

const SignUp = dynamic(() => import("@clerk/nextjs").then((clerk) => clerk.SignUp), {
  ssr: false,
  loading: () => <div className="h-[460px] w-full max-w-sm rounded-3xl bg-card motion-safe:animate-pulse" />,
});

export default function SignUpPage() {
  return <SignUp path="/sign-up" />;
}
