import { CHOICE_TYPES, type Field } from "@/lib/forms/types";

const EN = `(?:please )?(?:(?:re-?enter|enter|type(?: in)?|write|provide|give us|choose|create|set|confirm|repeat|insert) )?`;
const EN_WHOSE = `(?:(?:the|a|an|new|current|old|existing|account|login|email|wi-?fi|portal|admin|user|temporary) )*`;
const EN_END = `(?: (?:here|below|again|confirmation|to (?:continue|proceed|confirm|verify|access|log ?in|sign ?in)(?: .+)?|for (?:the|your|this|our) .+))?`;

const PASSWORD_REQUESTS = [
	// "Password", "Enter a new password", "Password for your account"
	new RegExp(`^${EN}${EN_WHOSE}pass(?:word|code|phrase)${EN_END}$`),
	// "Your Google password", "What is your email password"
	new RegExp(
		`^(?:${EN}|what is |what's )(?:your|my) (?:\\S+ ){0,3}pass(?:word|code|phrase)${EN_END}$`,
	),
	// "What is the password for the portal"
	new RegExp(
		`^(?:what is|what's) the (?:\\S+ ){0,2}pass(?:word|code|phrase)${EN_END}$`,
	),
	// "סיסמה", "הזינו סיסמה חדשה", "סיסמה לחשבון שלך"
	/^(?:(?:נא|אנא) )?(?:(?:להזין|הזינו|הזן|הזיני|להקליד|הקלידו|הקלד|הקלידי|כתבו|כתוב|רשמו|בחרו|בחר|אמתו|אימות|ספקו) )?(?:את )?ה?סיסמ(?:ה|א|תך|תכם)(?: (?:שלך|שלכם|חדשה|החדשה|נוכחית|הנוכחית|שוב|כאן|זמנית|כדי להמשיך|להמשך)| ל(?:חשבון|מייל|אימייל|אתר|פורטל|מערכת|דוא["״]?ל)(?: \S+){0,2})*$/,
	// "סיסמת החשבון שלך", "מה סיסמת הווייפיי"
	/^(?:(?:נא|אנא) )?(?:(?:להזין|הזינו|הזן|הזיני|להקליד|הקלידו|הקלד|הקלידי|כתבו|כתוב|רשמו|בחרו|בחר|מה|מהי) )?(?:את )?סיסמת (?:\S+ ?){1,3}$/,
	// "מה הסיסמה שלך", "מהי הסיסמה למייל שלך"
	/^(?:מה|מהי) (?:הסיסמ(?:ה|א)|סיסמ(?:תך|תכם))(?: \S+){0,3}$/,
];

const isRequest = (text: string) => {
	const words = text
		.toLowerCase()
		.replace(/[’`]/g, "'")
		// "Password (8 characters)" asks for one. "Password (how often do you
		// change it?)" does not.
		.replace(/\([^)?]*\)/g, " ")
		.replace(/[\s:*?.!,]+/g, " ")
		.trim();
	return PASSWORD_REQUESTS.some((request) => request.test(words));
};

/**
 * Whether a typed question asks for a password and nothing else. Answers are
 * stored as plain text, so a form must not collect one. It matches whole texts
 * only, because "What makes a strong password?" is a fair question. Unusual
 * wording can still get through.
 */
export const asksForPassword = ({
	label,
	type,
	placeholder = "",
}: Pick<Field, "label" | "type" | "placeholder">): boolean =>
	!CHOICE_TYPES.has(type) && (isRequest(label) || isRequest(placeholder));
