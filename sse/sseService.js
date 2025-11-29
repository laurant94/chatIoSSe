// sse/sseService.js

// Map pour stocker les clients SSE connectés.
// Clé: userId, Valeur: Response (l'objet res d'Express pour écrire le flux)
const sseClients = new Map();

/**
 * Configure un endpoint SSE pour les mises à jour en temps réel.
 * Cette fonction retourne un middleware Express.
 *
 * @param {object} req - L'objet de requête Express.
 * @param {object} res - L'objet de réponse Express.
 * @param {function} next - La fonction next middleware.
 */
function setupSseEndpoint(req, res, next) {
    // Dans un cas réel, l'authentification se ferait via un middleware Express
    // et le userId serait attaché à req.user.id
    // Pour cet exemple, nous allons simuler un userId passé via la requête
    // En Flutter, vous enverrez probablement un header Authorization
    const userId = req.query.userId; // Ou depuis req.user.id après authentification
    // const userId = req.user.id; // Si vous utilisez un middleware d'authentification comme Passport/Sanctum

    if (!userId) {
        return res.status(401).send('Unauthorized: userId required for SSE connection.');
    }

    // Configurer les en-têtes SSE
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no', // Important pour Nginx pour désactiver le buffering
        'Access-Control-Allow-Origin': '*', // CORS: à ajuster pour votre domaine Flutter en production
        'Access-Control-Allow-Methods': 'GET',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    });

    // Envoyer un événement initial pour confirmer la connexion
    res.write(`data: ${JSON.stringify({ message: 'Connected to SSE updates.' })}\n\n`);

    // Ajouter le client à la map
    // Nous utilisons le userId comme clé pour pouvoir cibler les messages
    sseClients.set(parseInt(userId), res);
    // console.log(`SSE: Client ${userId} connecté. Total clients: ${sseClients.size}`);

    // Gérer la déconnexion du client
    req.on('close', () => {
        sseClients.delete(parseInt(userId) );
        // console.log(`SSE: Client ${userId} déconnecté. Total clients: ${sseClients.size}`);
        res.end(); // Terminer la réponse
    });
}

/**
 * Envoie un événement SSE à un utilisateur spécifique.
 * @param {string} userId L'ID de l'utilisateur cible.
 * @param {string} eventName Le nom de l'événement (ex: 'conversationListUpdated', 'newMessage').
 * @param {object} data Les données à envoyer avec l'événement.
 */
function sendSseEvent(userId, eventName, data) {
    const res = sseClients.get( parseInt(userId) );

    if (res && !res.finished) { // Vérifier si la connexion est toujours active
        try {
            res.write(`event: ${eventName}\n`);
            res.write(`data: ${JSON.stringify(data)}\n\n`);
            // S'assurer que les données sont envoyées immédiatement
            res.flushHeaders(); // For Express to send headers if not already sent
        } catch (error) {
            // console.error(`Erreur lors de l'envoi SSE à l'utilisateur ${userId}:`, error.message);
            sseClients.delete(parseInt(userId)); // Supprimer le client en cas d'erreur
        }
    } else {
        // console.log(`SSE: Client ${userId} non trouvé ou connexion fermée, impossible d'envoyer l'événement ${eventName}.`);
    }
}

/**
 * Envoie un événement SSE à plusieurs utilisateurs (participants d'une conversation).
 * @param {Array<string>} userIds Tableau des IDs des utilisateurs cibles.
 * @param {string} eventName Le nom de l'événement.
 * @param {object} data Les données à envoyer.
 */
function sendSseEventToMultipleUsers(userIds, eventName, data) {
    userIds.forEach(userId => {
        sendSseEvent(userId, eventName, data);
    });
}

// Pour des fins de débogage et pour montrer l'utilisation
// Décommenter si vous voulez simuler des événements périodiques
/*
let debugEventId = 0;
setInterval(() => {
    // Ceci enverrait à TOUS les clients connectés, ce qui est moins ciblé
    // Idéalement, vous appelleriez sendSseEvent avec des IDs spécifiques
    sseClients.forEach((res, userId) => {
        sendSseEvent(userId, 'debugUpdate', {
            id: debugEventId++,
            message: `Mise à jour de débogage pour ${userId} à ${new Date().toLocaleTimeString()}`
        });
    });
}, 10000); // Toutes les 10 secondes
*/

module.exports = {
    setupSseEndpoint,
    sendSseEvent,
    sendSseEventToMultipleUsers,
};