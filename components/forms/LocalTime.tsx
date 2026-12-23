"use client";

import { useLocale } from "next-intl";
import { useSyncExternalStore } from "react";

const subscribeToNothing = () => () => {};

/** A moment in the reader's time zone. The server does not know it, so it starts in UTC. */
export function LocalTime({ iso }: { iso: string }) {
	const locale = useLocale();
	const timeZone = useSyncExternalStore(
		subscribeToNothing,
		() => undefined,
		() => "UTC",
	);
	const format = new Intl.DateTimeFormat(locale, {
		dateStyle: "medium",
		timeStyle: "short",
		timeZone,
	});
	return <time dateTime={iso}>{format.format(new Date(iso))}</time>;
}
