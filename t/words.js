/** Puts values into a text. `one` knows the words that change after a 1, for languages where they do. */
export const fill = (text, values, one = {}) => text.replace(/\{(\w+)\}( \w+)?/g, (_, name, word = '') => values[name] + (values[name] === '1' && one[word.trim()] ? ` ${one[word.trim()]}` : word));
