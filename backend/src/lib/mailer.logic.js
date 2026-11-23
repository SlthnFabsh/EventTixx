export const escapeHtml = (value) => value.replace(/[&<>"']/g, (character) => {
    const entities = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    };
    return entities[character] ?? character;
});

export const createOrderTicketUrl = (appUrl, orderCode, accessToken) =>
    `${appUrl.replace(/\/$/, '')}/orders/${encodeURIComponent(orderCode)}?token=${encodeURIComponent(accessToken)}`;
