export function formatTransactionDisplayName(name: string) {
  const words = name
    .replace(/\*/g, ' ')
    .replace(/([\p{Ll}\d])(\p{Lu})/gu, '$1 $2')
    .trim()
    .split(/\s+/)

  return words
    .map((word) => {
      const firstCharacter = word.charAt(0).toLocaleUpperCase('pt-BR')
      const remainingCharacters = word.slice(1).toLocaleLowerCase('pt-BR')
      return `${firstCharacter}${remainingCharacters}`
    })
    .join(' ')
}
