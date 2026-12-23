/** French puts a space before : ; ! ? » and after «. It must not break, or the sign would start a line. */
export const keepSpaces = (text: string): string => text.replace(/ (?=[:;!?»])/g, '\u00a0').replace(/« /g, '«\u00a0');
