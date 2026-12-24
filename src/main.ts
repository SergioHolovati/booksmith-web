import { loadLanguage } from './app/core/i18n/i18n';

// O dicionário do idioma vem antes do app: há módulos que montam rótulos (translate) assim que são carregados
loadLanguage()
  .then(async () => {
    const [{ bootstrapApplication }, { appConfig }, { App }] = await Promise.all([
      import('@angular/platform-browser'),
      import('./app/app.config'),
      import('./app/app'),
    ]);
    await bootstrapApplication(App, appConfig);
  })
  .catch((err) => console.error(err));
