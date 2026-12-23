// Stands in for Gemini in the e2e run, so tests cover the real route, limits,
// and clean-up without a key or a bill. What it answers depends on the prompt:
//   - "[fail]" in the prompt        → HTTP 500
//   - a form and a change to it     → renames the first field, makes the second
//                                     required, drops the last, and adds one
//   - anything else                 → nine questions in three sections, plus one
//                                     that asks for a password
import { createServer } from "node:http";

function draft() {
	const sections = ["About you", "Your visit", "Feedback"];
	const fields = Array.from({ length: 9 }, (_, i) => ({
		section: sections[Math.floor(i / 3)],
		label: `Question ${i + 1}`,
		type: "text",
		required: i % 3 === 0,
	}));
	fields.splice(1, 0, {
		section: sections[0],
		label: "Choose a password",
		type: "text",
		required: true,
	});
	return { title: "Big event", description: "", locale: "en", fields };
}

function edited(text) {
	const form = JSON.parse(
		text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
	);
	const fields = form.fields.slice(0, -1);
	fields[0] = { ...fields[0], label: "Full legal name" };
	fields[1] = { ...fields[1], required: true };
	fields.push({
		section: fields.at(-1).section,
		label: "What can't you eat?",
		type: "long_text",
		required: false,
	});
	return { ...form, fields };
}

createServer(async (request, response) => {
	let body = "";
	for await (const chunk of request) body += chunk;
	const text = body && JSON.parse(body).contents[0].parts[0].text;
	if (text.includes("[fail]")) {
		response.writeHead(500).end("asked to fail");
		return;
	}
	const form = text.startsWith("Form definition:") ? edited(text) : draft();
	response.setHeader("content-type", "application/json");
	response.end(
		JSON.stringify({
			candidates: [{ content: { parts: [{ text: JSON.stringify(form) }] } }],
		}),
	);
}).listen(8790, "127.0.0.1");
