/** A template with its title and dates in. Obsidian lets a date say its form: {{date:YYYY-MM-DD}}, {{time:HH:mm}}. */
export const filled = (template: string, title: string, now = new Date()): string =>
  template.replaceAll(/\{\{(title|date|time)(?::([^{}]+))?\}\}/g, (whole, what: string, form?: string) =>
    what === "title" ? title : (dated(form ?? (what === "date" ? "YYYY-MM-DD" : "HH:mm"), now) ?? whole),
  );

/** A date in a form of Moment.js's, as Obsidian takes one; nothing when a letter of it isn't known here. */
function dated(form: string, now: Date): string | undefined {
  const two = (part: number) => `${part}`.padStart(2, "0");
  const word = (part: "month" | "weekday", length: "long" | "short") =>
    now.toLocaleDateString("en-US", { [part]: length });
  const [year, month, day, hour] = [now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours()];
  const nth = (day > 3 && day < 21 ? undefined : { 1: "st", 2: "nd", 3: "rd" }[day % 10]) ?? "th";
  const parts: Record<string, string> = {
    ...{ YYYY: `${year}`, YY: two(year % 100), MMMM: word("month", "long"), MMM: word("month", "short") },
    ...{ MM: two(month), M: `${month}`, DD: two(day), D: `${day}`, Do: `${day}${nth}` },
    ...{ dddd: word("weekday", "long"), ddd: word("weekday", "short"), HH: two(hour), H: `${hour}` },
    ...{ hh: two(hour % 12 || 12), h: `${hour % 12 || 12}`, mm: two(now.getMinutes()), ss: two(now.getSeconds()) },
    ...{ A: hour < 12 ? "AM" : "PM", a: hour < 12 ? "am" : "pm" },
  };
  let isKnown = true;
  const text = form.replaceAll(
    /\[([^\]]*)\]|YYYY|YY|M{1,4}|Do|DD?|d{3,4}|HH?|hh?|mm|ss|[A-Za-z]/g,
    (part, plain?: string) => {
      isKnown &&= plain !== undefined || part in parts;
      return plain ?? parts[part] ?? part;
    },
  );
  return isKnown ? text : undefined;
}
