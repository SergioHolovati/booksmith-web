// Testes de unidade em português (a fonte dos textos), qualquer que seja o idioma do navegador simulado. O idioma é
// gravado antes de importar o i18n, que lê o idioma desta abertura assim que carrega.
localStorage.setItem('booksmith.lang', 'pt');

const { useDictionary } = await import('./app/core/i18n/i18n');
const { pt } = await import('./app/core/i18n/pt');
useDictionary(pt);

export {};
