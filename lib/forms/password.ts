import { CHOICE_TYPES, type FieldType } from "@/lib/forms/types";

const PASSWORD_REQUESTS = [
	/^(please )?((re-?enter|enter|type|write|provide|give us|choose|create|set|confirm|repeat|what is|what's) )?((your|the|a|new|current|old|account|login|email|wi-?fi|portal|admin|user) )*pass(word|code|phrase)( (here|below|again|confirmation))?$/,
	/^((נא|אנא) )?((להזין|הזינו|הזן|הזיני|להקליד|הקלידו|הקלד|הקלידי|כתבו|בחרו|בחר|אמתו|אימות|מה|מהי) )?(את )?ה?סיסמ(ה|א|תך|תכם)( (שלך|שלכם|חדשה|החדשה|נוכחית|הנוכחית|לחשבון|שוב|כאן))*$/,
];

/**
 * Whether a typed question asks for a password and nothing else. Answers are
 * stored as plain text, so a form must not collect one. Matches whole labels
 * only: "What makes a strong password?" is a fair question.
 */
export function asksForPassword(field: {
	label: string;
	type: FieldType;
}): boolean {
	if (CHOICE_TYPES.has(field.type)) return false;
	const words = field.label
		.toLowerCase()
		.replace(/[’`]/g, "'")
		.replace(/\([^)]*\)/g, " ")
		.replace(/[\s:*?.!]+/g, " ")
		.trim();
	return PASSWORD_REQUESTS.some((request) => request.test(words));
}
