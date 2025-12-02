const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

// Configuração do servidor
const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Armazenamento em memória para salas (em produção, use um banco de dados)
const rooms = new Map();

// Servir arquivos estáticos
app.use(express.static(path.join(__dirname, 'public')));

// Rota principal
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// API para obter informações da sala
app.get('/api/room/:roomId', (req, res) => {
    const roomId = req.params.roomId;
    const room = rooms.get(roomId);
    
    if (room) {
        res.json({
            roomId: roomId,
            participants: Array.from(room.participants.values())
        });
    } else {
        res.status(404).json({ error: 'Sala não encontrada' });
    }
});

// API para listar todas as salas
app.get('/api/rooms', (req, res) => {
    const roomList = Array.from(rooms.entries()).map(([roomId, room]) => ({
        roomId,
        participantCount: room.participants.size,
        participants: Array.from(room.participants.values())
    }));
    
    res.json(roomList);
});

// Configuração Socket.io
io.on('connection', (socket) => {
    console.log('Novo cliente conectado:', socket.id);
    
    // Entrar em uma sala
    socket.on('join-room', (data) => {
        const { roomId, userId, username } = data;
        
        console.log(`Usuário ${userId} (${username}) entrando na sala ${roomId}`);
        
        // Criar sala se não existir
        if (!rooms.has(roomId)) {
            rooms.set(roomId, {
                participants: new Map()
            });
        }
        
        const room = rooms.get(roomId);
        
        // Adicionar participante à sala
        room.participants.set(userId, {
            userId,
            username,
            socketId: socket.id
        });
        
        // Entrar na sala do Socket.io
        socket.join(roomId);
        
        // Notificar o usuário que entrou
        socket.emit('room-joined', {
            roomId,
            participants: Array.from(room.participants.values())
        });
        
        // Notificar outros participantes na sala
        socket.to(roomId).emit('user-joined', {
            userId,
            username,
            participants: Array.from(room.participants.values())
        });
        
        // Atualizar todos os participantes sobre o novo estado da sala
        io.to(roomId).emit('room-info', {
            participants: Array.from(room.participants.values())
        });
    });
    
    // Oferecer conexão WebRTC
    socket.on('offer', (data) => {
        const { to, offer, roomId } = data;
        const room = rooms.get(roomId);
        
        if (room && room.participants.has(to)) {
            const targetParticipant = room.participants.get(to);
            io.to(targetParticipant.socketId).emit('offer', {
                from: socket.id,
                offer
            });
        }
    });
    
    // Responder a uma oferta WebRTC
    socket.on('answer', (data) => {
        const { to, answer, roomId } = data;
        const room = rooms.get(roomId);
        
        if (room && room.participants.has(to)) {
            const targetParticipant = room.participants.get(to);
            io.to(targetParticipant.socketId).emit('answer', {
                from: socket.id,
                answer
            });
        }
    });
    
    // Trocar ICE candidates
    socket.on('ice-candidate', (data) => {
        const { to, candidate, roomId } = data;
        const room = rooms.get(roomId);
        
        if (room && room.participants.has(to)) {
            const targetParticipant = room.participants.get(to);
            io.to(targetParticipant.socketId).emit('ice-candidate', {
                from: socket.id,
                candidate
            });
        }
    });
    
    // Sair da sala
    socket.on('leave-room', (data) => {
        const { roomId, userId } = data;
        const room = rooms.get(roomId);
        
        if (room) {
            // Remover participante
            room.participants.delete(userId);
            
            // Se a sala estiver vazia, removê-la
            if (room.participants.size === 0) {
                rooms.delete(roomId);
            } else {
                // Notificar outros participantes
                socket.to(roomId).emit('user-left', {
                    userId,
                    participants: Array.from(room.participants.values())
                });
                
                // Atualizar informações da sala
                io.to(roomId).emit('room-info', {
                    participants: Array.from(room.participants.values())
                });
            }
            
            // Sair da sala do Socket.io
            socket.leave(roomId);
        }
    });
    
    // Desconexão do socket
    socket.on('disconnect', () => {
        console.log('Cliente desconectado:', socket.id);
        
        // Remover participante de todas as salas
        rooms.forEach((room, roomId) => {
            let disconnectedUser = null;
            
            // Encontrar usuário desconectado
            for (const [userId, participant] of room.participants.entries()) {
                if (participant.socketId === socket.id) {
                    disconnectedUser = { userId, username: participant.username };
                    room.participants.delete(userId);
                    break;
                }
            }
            
            if (disconnectedUser) {
                // Se a sala estiver vazia, removê-la
                if (room.participants.size === 0) {
                    rooms.delete(roomId);
                } else {
                    // Notificar outros participantes
                    io