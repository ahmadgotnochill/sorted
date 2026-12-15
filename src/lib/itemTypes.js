// The three kinds of item. One list, used by the form, the server action and the item list,
// so a type can never be spelled differently in two places.
// "stamp" is the colour class from components.css (the proposal says "Announcement", the stamp reads "Notice").
export const ITEM_TYPES = [
  { value: "deadline", label: "Deadline", plural: "Deadlines", stamp: "deadline", hint: "Has a date: quiz, assignment, exam, viva." },
  { value: "announcement", label: "Announcement", plural: "Announcements", stamp: "notice", hint: "Something said in class: room change, class cancelled." },
  { value: "material", label: "Study material", plural: "Study material", stamp: "study", hint: "A link or a short note to keep with the course." },
];

export const TYPE_VALUES = ITEM_TYPES.map((t) => t.value);
export const typeInfo = (value) => ITEM_TYPES.find((t) => t.value === value);
