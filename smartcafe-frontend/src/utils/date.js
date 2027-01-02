// "2030-06-01" -> "01/06/2030". Anything else is returned unchanged.
export function dayMonthYear(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value || "";
}
