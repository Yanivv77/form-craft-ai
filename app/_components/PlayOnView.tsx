"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** A list item that holds its animation until it scrolls into view. Without JavaScript it shows the finished picture. */
export default function PlayOnView({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLLIElement>(null);

  useEffect(() => {
    const item = ref.current!;
    // A visitor who starts further down has already passed it.
    if (item.getBoundingClientRect().top < 0) return;
    item.dataset.waiting = "";
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      delete item.dataset.waiting;
      observer.disconnect();
    }, { threshold: 0.5 });
    observer.observe(item);
    return () => observer.disconnect();
  }, []);

  return <li ref={ref} className={className}>{children}</li>;
}
