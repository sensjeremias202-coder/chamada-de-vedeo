README.md
markdown
# Sistema de Videochamada WebRTC

Sistema completo de videochamada em tempo real usando WebRTC para comunicação peer-to-peer.

## Funcionalidades

- ✅ Videochamada P2P em tempo real
- ✅ Múltiplas salas de conversação
- ✅ Controle de áudio/vídeo (mute/unmute)
- ✅ Troca de câmera frontal/traseira
- ✅ Lista de participantes em tempo real
- ✅ Interface responsiva e moderna
- ✅ Sinalização via WebSocket (Socket.IO)

## Tecnologias Utilizadas

- **Front-end**: HTML5, CSS3, JavaScript Vanilla
- **Back-end**: Node.js + Express
- **Sinalização**: Socket.IO
- **WebRTC**: RTCPeerConnection, MediaStream API

## Instalação e Execução

### Pré-requisitos
- Node.js (v14 ou superior)
- NPM ou Yarn

### Passos para instalação

1. **Clone o repositório ou copie os arquivos**
```bash
mkdir webrtc-videochat
cd webrtc-videochat
Instale as dependências

bash
npm install
Execute o servidor

bash
npm start
Para desenvolvimento com auto-reload:

bash
npm run dev
Acesse a aplicação
Abra o navegador e acesse:

text
http://localhost:3000
Como Usar
Criar/Entrar em uma sala

Digite um ID de sala ou clique em "Gerar"

Insira seu nome

Clique em "Entrar na Sala"

Compartilhar a sala

Compartilhe o ID da sala com outras pessoas

Elas devem usar o mesmo ID para entrar

Controles da videochamada

🎥 Vídeo: Liga/desliga sua câmera

🎤 Áudio: Muta/desmuta seu microfone

🔄 Câmera: Alterna entre câmeras disponíveis

📞 Sair: Finaliza a chamada

Arquitetura
Estrutura de Arquivos
text
webrtc-videochat/
├── public/           # Front-end
│   ├── index.html   # Interface principal
│   ├── style.css    # Estilos
│   └── script.js    # Lógica WebRTC
├── server.js        # Servidor Node.js
├── package.json     # Dependências
└── README.md        # Documentação
Fluxo de Conexão WebRTC
Sinalização: Socket.IO coordena a conexão inicial

Oferta/Resposta: Troca de SDP entre peers

ICE Candidates: Negociação de caminhos de rede

P2P Estabelecido: Conexão direta entre navegadores

Configuração para Produção
1. Servidores STUN/TURN
Para melhor conectividade em redes restritas, adicione servidores TURN no arquivo public/script.js:

javascript
this.iceServers = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        // Adicione seu servidor TURN aqui
        {
            urls: 'turn:seu-servidor-turn.com:3478',
            username: 'seu-usuario',
            credential: 'sua-senha'
        }
    ]
};
2. HTTPS
WebRTC requer HTTPS em produção. Use:

bash
# Com Express
const https = require('https');
const fs = require('fs');

const options = {
    key: fs.readFileSync('path/to/private-key.pem'),
    cert: fs.readFileSync('path/to/certificate.pem')
};

const server = https.createServer(options, app);
3. Escalabilidade
Use Redis para armazenar estado das salas

Implemente balanceamento de carga para Socket.IO

Considere usar um serviço de TURN dedicado

Solução de Problemas
1. Câmera/Microfone não funciona
Verifique permissões do navegador

Confirme que nenhum outro app está usando os dispositivos

Teste em https://webrtc.github.io/samples/src/content/getusermedia/gum/

2. Conexão não estabelece
Verifique se está usando HTTPS (em produção)

Confirme que os servidores STUN estão acessíveis

Verifique firewall/antivírus

3. Áudio/Vídeo com atraso
Reduza a qualidade do vídeo no código

Verifique sua conexão de internet

Feche outras aplicações que usam banda

API do Servidor
Endpoints HTTP
GET / - Interface principal

GET /api/room/:roomId - Informações da sala

GET /api/rooms - Lista todas as salas

Eventos Socket.IO
join-room - Entrar em uma sala

offer - Enviar oferta SDP

answer - Enviar resposta SDP

ice-candidate - Enviar candidato ICE

leave-room - Sair da sala

Personalização
Alterar Estilos
Modifique public/style.css para personalizar cores, layouts e responsividade.

Adicionar Funcionalidades
Chat de texto: Adicione eventos chat-message no Socket.IO

Gravação de chamadas: Use MediaRecorder API

Compartilhamento de tela: Adicione getDisplayMedia()

Filtros de vídeo: Use Canvas ou WebGL

Contribuição
Fork o projeto

Crie uma branch para sua feature

Commit suas mudanças

Push para a branch

Abra um Pull Request

Licença
MIT License - veja o arquivo LICENSE para detalhes.

Suporte
Para questões e suporte:

Verifique a seção de Solução de Problemas

Abra uma issue no repositório

Consulte a documentação WebRTC oficial