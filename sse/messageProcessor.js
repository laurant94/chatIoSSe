// sse/messageProcessor.js
const sseService = require('./sseService'); // Importe le service SSE

/**
 * Traite un message reçu (via une API HTTP de votre Flutter par exemple)
 * le sauvegarde via l'API Laravel, puis déclenche les événements SSE.
 *
 * @param {Object} messageData Les données du message (token, conversationId, senderId, content, type).
 * @param {string} apiBaseUrl L'URL de base de l'API Laravel.
 * @returns {Promise<Object>} Le message sauvegardé.
 */
async function processAndBroadcastMessage(messageData, apiBaseUrl) {
    const { token, conversationId, senderId, content, type, media_url, thumbnail_url, metadata } = messageData;

    if (!conversationId || !senderId || !content || !token) {
        throw new Error('Données de message manquantes ou incomplètes.');
    }

    // console.log(`Processing message for conversation ${conversationId} from user ${senderId}: ${content}`);

    try {
        const laravelApiEndpoint = `${apiBaseUrl}/messages`;

        const response = await fetch(laravelApiEndpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
                'User-Agent': "Node-SSE-Dispatch V1"
            },
            body: JSON.stringify({
                conversation_id: conversationId,
                user_id: senderId,
                content: content,
                type: type || 'text',
                media_url,
                thumbnail_url,
                metadata,
            }),
        });

        const apiResponse = await response.json();

        if (!response.ok) {
            // console.error('Erreur de sauvegarde Laravel:', apiResponse.message || apiResponse.errors);
            throw new Error(apiResponse.message || (apiResponse.errors ? JSON.stringify(apiResponse.errors) : 'Erreur inconnue de Laravel'));
        }

        const savedMessage = apiResponse.data; // Le message sauvegardé par Laravel

        // Assurez-vous que Laravel renvoie 'participant_user_ids'
        const participantUserIds = savedMessage.participant_user_ids || [];
        if (participantUserIds.length === 0) {
            // console.warn(`Aucun ID de participant trouvé dans la réponse Laravel pour la conversation ${conversationId}.`);
        }

        // 1. Envoyer le message aux participants de la conversation (pour les écrans de chat ouverts)
        // Les clients écouteront 'newMessage' sur leur connexion SSE (s'ils sont connectés au SSE).
        // Ils auront besoin de filtrer les messages par conversationId côté Flutter.
        // Ou vous pouvez faire un endpoint SSE par conversation pour un ciblage plus fin.
        // Pour l'approche actuelle, chaque client recevra tout et devra filtrer.
        // C'est une simplification pour SSE; avec WebSockets, vous gériez les 'rooms'.
        // Pour un vrai ciblage "room-like" en SSE, il faudrait que les clients s'abonnent
        // à des endpoints différents, ou que l'on ait une map sseClients par conversation.
        // Pour rester simple et cohérent avec l'idée de "lobby", on notifie tout le monde
        // et le client Flutter filtre par conversationId s'il est dans un chat.
        // OU, la meilleure approche pour SSE ciblé:
        // Garder une trace de quel client est dans quelle conversation (comme avec WebSockets)
        // et n'envoyer 'newMessage' qu'aux clients dans cette conversation.

        // Implémentation simplifiée: envoie 'newMessage' à tous les participants
        // Cette logique suppose que le client Flutter écoute tous les 'newMessage'
        // et filtre/met à jour l'UI en fonction de `conversation_id`.
        sseService.sendSseEventToMultipleUsers(participantUserIds, 'newMessage', savedMessage);
        // console.log(`Événement 'newMessage' envoyé aux participants de la conversation ${conversationId}`);


        // 2. Émettre une notification de mise à jour aux clients sur la page des conversations (lobby)
        // Cibler uniquement les participants de la conversation
        sseService.sendSseEventToMultipleUsers(participantUserIds, 'conversationListUpdated', {
            conversationId: conversationId
        });
        // console.log(`Notification 'conversationListUpdated' ciblée envoyée aux participants du lobby.`);

        return savedMessage;

    } catch (error) {
        // console.error("Erreur lors du traitement/diffusion du message :", error.message);
        throw error;
    }
}

module.exports = {
    processAndBroadcastMessage,
};