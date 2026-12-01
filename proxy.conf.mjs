/**
 * Proxy do dev server. Com ele, tudo sai do mesmo endereço do app, o que faz o Booksmith funcionar também
 * pelo celular na rede local (http://192.168.x.x:4200):
 * - /api vai para a API (porta 8090), sem o cabeçalho Origin: para o navegador, app e API têm a mesma origem,
 *   então não é preciso liberar os endereços da rede local no CORS da API;
 * - /media vai para a API (/api/v1/media), que confere o cookie de mídia e lê o arquivo no MinIO (o bucket é
 *   fechado). Em desenvolvimento, a API devolve as URLs de imagem relativas (/media/...).
 */
export default {
  '/api': {
    target: 'http://localhost:8090',
    secure: false,
    changeOrigin: true,
    configure: (proxy) => {
      proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'));
    },
  },
  '/media': {
    target: 'http://localhost:8090',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/media/, '/api/v1/media'),
  },
};
