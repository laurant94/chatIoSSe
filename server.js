// server.js
require('dotenv').config();
const express = require('express');
const http = require('http'); // Module natif de Node.js
const cors = require('cors'); // Pour gérer les requêtes cross-origin
const sseService = require('./sse/sseService');
const messageProcessor = require('./sse/messageProcessor');

const app = express();
const server = http.createServer(app); // Crée un serveur HTTP avec l'application Express

const PORT = process.env.PORT || 3000;
const API_BASE_URL = process.env.API_BASE_URL;

// Middleware pour parser le JSON du corps des requêtes
app.use(express.json());

// Middleware CORS pour autoriser les requêtes depuis votre application Flutter
// En production, remplacez '*' par le domaine de votre application Flutter
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));

// --- Routes SSE ---
// Route principale pour la connexion SSE
// Flutter se connectera à cet endpoint: http://localhost:3000/sse/stream?userId=YOUR_USER_ID
app.get('/sse/stream', sseService.setupSseEndpoint);

// --- Routes HTTP pour interagir avec le serveur Node.js (simulant un client/API) ---
// Cette route simule l'envoi d'un message depuis votre application Flutter
// Flutter enverra un POST à cet endpoint: http://localhost:3000/api/send-message
app.post('/api/send-message', async (req, res) => {
    try {
        const savedMessage = await messageProcessor.processAndBroadcastMessage(req.body, API_BASE_URL);
        res.status(200).json({ success: true, message: 'Message traité et diffusé.', data: savedMessage });
    } catch (error) {
        // console.error('Erreur lors de l\'envoi du message via API:', error.message);
        res.status(500).json({ success: false, message: error.message });
    }
});

// Route de base (pour vérifier que le serveur est en marche)
app.get('/', (req, res) => {
    res.send('Serveur SSE Node.js en marche ! Connectez-vous à /sse/stream pour le flux.');
});

// Démarrer le serveur HTTP
server.listen(PORT, () => {
    // console.log(`Serveur SSE Node.js écoutant sur le port ${PORT}`);
    // console.log(`API_BASE_URL pour les requêtes Laravel: ${API_BASE_URL}`);
    // console.log(`Endpoint SSE: http://localhost:${PORT}/sse/stream?userId={votre_id_utilisateur}`);
    // console.log(`Endpoint pour envoyer des messages: http://localhost:${PORT}/api/send-message`);
});