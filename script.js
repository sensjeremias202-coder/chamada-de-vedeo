class VideoChat {
    constructor() {
        // Configuração inicial
        this.socket = null;
        this.localStream = null;
        this.peerConnections = {};
        this.roomId = null;
        this.username = null;
        this.userId = this.generateUserId();
        
        // Elementos da interface
        this.elements = {
            setupPanel: document.getElementById('setupPanel'),
            videochatPanel: document.getElementById('videochatPanel'),
            roomIdInput: document.getElementById('roomId'),
            usernameInput: document.getElementById('username'),
            currentRoomId: document.getElementById('currentRoomId'),
            localVideo: document.getElementById('localVideo'),
            remoteVideo: document.getElementById('remoteVideo'),
            localUsername: document.getElementById('localUsername'),
            remoteUsername: document.getElementById('remoteUsername'),
            userCount: document.getElementById('userCount'),
            participantsList: document.getElementById('participantsList'),
            localVideoStatus: document.getElementById('localVideoStatus'),
            localAudioStatus: document.getElementById('localAudioStatus'),
            remoteVideoStatus: document.getElementById('remoteVideoStatus'),
            remoteAudioStatus: document.getElementById('remoteAudioStatus')
        };
        
        // Configuração STUN/TURN (servidores públicos gratuitos)
        this.iceServers = {
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' },
                { urls: 'stun:stun2.l.google.com:19302' }
            ]
        };
        
        this.init();
    }
    
    generateUserId() {
        return 'user_' + Math.random().toString(36).substr(2, 9);
    }
    
    init() {
        // Event Listeners
        document.getElementById('generateRoomId').addEventListener('click', () => {
            this.elements.roomIdInput.value = this.generateRoomId();
        });
        
        document.getElementById('joinRoom').addEventListener('click', () => this.joinRoom());
        document.getElementById('toggleVideo').addEventListener('click', () => this.toggleVideo());
        document.getElementById('toggleAudio').addEventListener('click', () => this.toggleAudio());
        document.getElementById('switchCamera').addEventListener('click', () => this.switchCamera());
        document.getElementById('leaveRoom').addEventListener('click', () => this.leaveRoom());
        
        // Gerar ID de sala inicial
        this.elements.roomIdInput.value = this.generateRoomId();
        
        // Inicializar conexão Socket.io
        this.initSocket();
    }
    
    generateRoomId() {
        return Math.random().toString(36).substr(2, 8).toUpperCase();
    }
    
    initSocket() {
        // Conectar ao servidor de sinalização
        this.socket = io();
        
        // Configurar handlers de eventos do socket
        this.socket.on('connect', () => {
            console.log('Conectado ao servidor de sinalização');
        });
        
        this.socket.on('room-joined', (data) => {
            console.log('Entrou na sala:', data.roomId);
            this.roomId = data.roomId;
            this.username = this.elements.usernameInput.value || 'Usuário';
            this.elements.localUsername.textContent = this.username;
            this.elements.currentRoomId.textContent = this.roomId;
            
            // Atualizar interface
            this.elements.setupPanel.style.display = 'none';
            this.elements.videochatPanel.style.display = 'block';
            
            // Iniciar captura de mídia
            this.startLocalStream();
            
            // Atualizar lista de participantes
            this.updateParticipantsList(data.participants);
        });
        
        this.socket.on('user-joined', (data) => {
            console.log('Novo usuário entrou:', data.userId);
            this.createPeerConnection(data.userId);
            this.updateParticipantsList(data.participants);
        });
        
        this.socket.on('user-left', (data) => {
            console.log('Usuário saiu:', data.userId);
            this.removePeerConnection(data.userId);
            this.updateParticipantsList(data.participants);
        });
        
        this.socket.on('offer', async (data) => {
            console.log('Recebendo offer de:', data.from);
            await this.handleOffer(data.from, data.offer);
        });
        
        this.socket.on('answer', async (data) => {
            console.log('Recebendo answer de:', data.from);
            await this.handleAnswer(data.from, data.answer);
        });
        
        this.socket.on('ice-candidate', async (data) => {
            console.log('Recebendo ICE candidate de:', data.from);
            await this.handleIceCandidate(data.from, data.candidate);
        });
        
        this.socket.on('room-info', (data) => {
            this.elements.userCount.textContent = data.participants.length;
            this.updateParticipantsList(data.participants);
        });
    }
    
    async joinRoom() {
        const roomId = this.elements.roomIdInput.value.trim();
        const username = this.elements.usernameInput.value.trim() || 'Usuário';
        
        if (!roomId) {
            alert('Por favor, insira um ID de sala');
            return;
        }
        
        this.roomId = roomId;
        this.username = username;
        
        // Emitir evento para entrar na sala
        this.socket.emit('join-room', {
            roomId: roomId,
            userId: this.userId,
            username: username
        });
    }
    
    async startLocalStream() {
        try {
            // Solicitar acesso à câmera e microfone
            this.localStream = await navigator.mediaDevices.getUserMedia({
                video: {
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    frameRate: { ideal: 30 }
                },
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            });
            
            // Exibir vídeo local
            this.elements.localVideo.srcObject = this.localStream;
            
            // Configurar indicadores de status
            this.updateLocalStatusIndicators(true, true);
            
        } catch (error) {
            console.error('Erro ao acessar mídia:', error);
            alert('Não foi possível acessar a câmera/microfone. Por favor, verifique as permissões.');
        }
    }
    
    async switchCamera() {
        if (!this.localStream) return;
        
        // Obter dispositivos de vídeo disponíveis
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(device => device.kind === 'videoinput');
        
        if (videoDevices.length < 2) {
            alert('Nenhuma câmera adicional encontrada');
            return;
        }
        
        // Encontrar o dispositivo atual
        const currentTrack = this.localStream.getVideoTracks()[0];
        const currentDeviceId = currentTrack.getSettings().deviceId;
        
        // Encontrar próximo dispositivo
        const currentIndex = videoDevices.findIndex(device => device.deviceId === currentDeviceId);
        const nextIndex = (currentIndex + 1) % videoDevices.length;
        const nextDeviceId = videoDevices[nextIndex].deviceId;
        
        // Parar track atual
        currentTrack.stop();
        
        // Obter stream com novo dispositivo
        const newStream = await navigator.mediaDevices.getUserMedia({
            video: { deviceId: { exact: nextDeviceId } },
            audio: true
        });
        
        // Substituir track de vídeo
        const newVideoTrack = newStream.getVideoTracks()[0];
        this.localStream.removeTrack(currentTrack);
        this.localStream.addTrack(newVideoTrack);
        
        // Atualizar conexões peer com nova track
        Object.values(this.peerConnections).forEach(pc => {
            const sender = pc.getSenders().find(s => s.track && s.track.kind === 'video');
            if (sender) {
                sender.replaceTrack(newVideoTrack);
            }
        });
    }
    
    toggleVideo() {
        if (!this.localStream) return;
        
        const videoTrack = this.localStream.getVideoTracks()[0];
        if (videoTrack) {
            const isEnabled = !videoTrack.enabled;
            videoTrack.enabled = isEnabled;
            
            // Atualizar interface
            const videoBtn = document.getElementById('toggleVideo');
            videoBtn.classList.toggle('active', isEnabled);
            this.updateLocalStatusIndicators(isEnabled, null);
        }
    }
    
    toggleAudio() {
        if (!this.localStream) return;
        
        const audioTrack = this.localStream.getAudioTracks()[0];
        if (audioTrack) {
            const isEnabled = !audioTrack.enabled;
            audioTrack.enabled = isEnabled;
            
            // Atualizar interface
            const audioBtn = document.getElementById('toggleAudio');
            audioBtn.classList.toggle('active', isEnabled);
            this.updateLocalStatusIndicators(null, isEnabled);
        }
    }
    
    updateLocalStatusIndicators(videoEnabled, audioEnabled) {
        if (videoEnabled !== null) {
            const videoStatus = this.elements.localVideoStatus;
            videoStatus.classList.toggle('active', videoEnabled);
            videoStatus.innerHTML = `<i class="fas fa-video"></i> ${videoEnabled ? 'Vídeo Ativo' : 'Vídeo Desativado'}`;
        }
        
        if (audioEnabled !== null) {
            const audioStatus = this.elements.localAudioStatus;
            audioStatus.classList.toggle('active', audioEnabled);
            audioStatus.innerHTML = `<i class="fas fa-microphone"></i> ${audioEnabled ? 'Áudio Ativo' : 'Áudio Desativado'}`;
        }
    }
    
    createPeerConnection(targetUserId) {
        // Criar nova conexão RTCPeerConnection
        const pc = new RTCPeerConnection(this.iceServers);
        
        // Adicionar stream local à conexão
        if (this.localStream) {
            this.localStream.getTracks().forEach(track => {
                pc.addTrack(track, this.localStream);
            });
        }
        
        // Configurar handlers de eventos da conexão
        pc.onicecandidate = (event) => {
            if (event.candidate) {
                this.socket.emit('ice-candidate', {
                    to: targetUserId,
                    candidate: event.candidate,
                    roomId: this.roomId
                });
            }
        };
        
        pc.ontrack = (event) => {
            console.log('Recebendo stream remoto de:', targetUserId);
            this.elements.remoteVideo.srcObject = event.streams[0];
            
            // Atualizar indicadores de status remoto
            event.streams[0].getTracks().forEach(track => {
                track.onmute = () => this.updateRemoteStatusIndicators(track.kind, false);
                track.onunmute = () => this.updateRemoteStatusIndicators(track.kind, true);
                this.updateRemoteStatusIndicators(track.kind, !track.muted);
            });
        };
        
        pc.onconnectionstatechange = () => {
            console.log(`Estado da conexão com ${targetUserId}:`, pc.connectionState);
        };
        
        // Armazenar conexão
        this.peerConnections[targetUserId] = pc;
        
        // Criar e enviar offer se for o iniciador
        if (this.socket.id < targetUserId) {
            this.createAndSendOffer(targetUserId);
        }
        
        return pc;
    }
    
    async createAndSendOffer(targetUserId) {
        try {
            const pc = this.peerConnections[targetUserId];
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            
            this.socket.emit('offer', {
                to: targetUserId,
                offer: offer,
                roomId: this.roomId
            });
        } catch (error) {
            console.error('Erro ao criar offer:', error);
        }
    }
    
    async handleOffer(from, offer) {
        try {
            const pc = this.createPeerConnection(from);
            await pc.setRemoteDescription(new RTCSessionDescription(offer));
            
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            
            this.socket.emit('answer', {
                to: from,
                answer: answer,
                roomId: this.roomId
            });
        } catch (error) {
            console.error('Erro ao processar offer:', error);
        }
    }
    
    async handleAnswer(from, answer) {
        try {
            const pc = this.peerConnections[from];
            if (pc) {
                await pc.setRemoteDescription(new RTCSessionDescription(answer));
            }
        } catch (error) {
            console.error('Erro ao processar answer:', error);
        }
    }
    
    async handleIceCandidate(from, candidate) {
        try {
            const pc = this.peerConnections[from];
            if (pc) {
                await pc.addIceCandidate(new RTCIceCandidate(candidate));
            }
        } catch (error) {
            console.error('Erro ao processar ICE candidate:', error);
        }
    }
    
    updateRemoteStatusIndicators(kind, isActive) {
        if (kind === 'video') {
            const videoStatus = this.elements.remoteVideoStatus;
            videoStatus.classList.toggle('active', isActive);
            videoStatus.innerHTML = `<i class="fas fa-video"></i> ${isActive ? 'Vídeo' : 'Vídeo Desativado'}`;
        } else if (kind === 'audio') {
            const audioStatus = this.elements.remoteAudioStatus;
            audioStatus.classList.toggle('active', isActive);
            audioStatus.innerHTML = `<i class="fas fa-microphone"></i> ${isActive ? 'Áudio' : 'Áudio Desativado'}`;
        }
    }
    
    updateParticipantsList(participants) {
        const list = this.elements.participantsList;
        list.innerHTML = '';
        
        participants.forEach(participant => {
            const li = document.createElement('li');
            li.innerHTML = `
                <i class="fas fa-user${participant.userId === this.userId ? '' : '-friends'}"></i>
                <div>
                    <strong>${participant.username}</strong>
                    <small>${participant.userId === this.userId ? '(Você)' : ''}</small>
                </div>
            `;
            list.appendChild(li);
        });
        
        this.elements.userCount.textContent = participants.length;
    }
    
    removePeerConnection(userId) {
        const pc = this.peerConnections[userId];
        if (pc) {
            pc.close();
            delete this.peerConnections[userId];
        }
        
        // Se foi o último usuário remoto, limpar vídeo remoto
        if (Object.keys(this.peerConnections).length === 0) {
            this.elements.remoteVideo.srcObject = null;
            this.updateRemoteStatusIndicators('video', false);
            this.updateRemoteStatusIndicators('audio', false);
        }
    }
    
    leaveRoom() {
        // Fechar todas as conexões peer
        Object.values(this.peerConnections).forEach(pc => pc.close());
        this.peerConnections = {};
        
        // Parar stream local
        if (this.localStream) {
            this.localStream.getTracks().forEach(track => track.stop());
            this.localStream = null;
        }
        
        // Emitir evento de saída
        if (this.socket && this.roomId) {
            this.socket.emit('leave-room', {
                roomId: this.roomId,
                userId: this.userId
            });
        }
        
        // Resetar interface
        this.elements.setupPanel.style.display = 'block';
        this.elements.videochatPanel.style.display = 'none';
        this.elements.remoteVideo.srcObject = null;
        this.roomId = null;
        this.username = null;
        
        // Resetar botões
        document.getElementById('toggleVideo').classList.add('active');
        document.getElementById('toggleAudio').classList.add('active');
    }
}

// Inicializar aplicação quando a página carregar
window.addEventListener('DOMContentLoaded', () => {
    new VideoChat();
});