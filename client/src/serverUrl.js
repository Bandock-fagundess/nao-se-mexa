// v1.1: ÚNICO lugar com o endereço do servidor online (Render). Trocar aqui se o servidor mudar.
// v1.3: configurável no build com VITE_SERVER_URL (ex.: VITE_SERVER_URL=https://meu-servidor.com) — usado pelo app Android.
const DEFAULT_SITE = 'https://nao-se-mexa-9uw8.onrender.com';
export const ONLINE_SITE = String(import.meta.env.VITE_SERVER_URL || DEFAULT_SITE).replace(/\/+$/, '');
export const ONLINE_WS = ONLINE_SITE.replace(/^http/i, 'ws');
// Página servida FORA do servidor do jogo (build itch.io / app Android = VITE_STANDALONE=1, itch.zone/itch.io ou arquivo local)?
// Então solo e multiplayer usam o servidor online.
export const STANDALONE = import.meta.env.VITE_STANDALONE === '1'
  || /(^|\.)itch\.(zone|io)$/i.test(location.hostname) || location.protocol === 'file:';
// Instalador do Windows (último release do GitHub, asset com nome fixo)
export const DOWNLOAD_WIN = 'https://github.com/Bandock-fagundess/nao-se-mexa/releases/latest/download/NaoSeMexa-Setup.exe';
// v1.3: app Android (mesmo release)
export const DOWNLOAD_ANDROID = 'https://github.com/Bandock-fagundess/nao-se-mexa/releases/latest/download/NaoSeMexa-Android.apk';
