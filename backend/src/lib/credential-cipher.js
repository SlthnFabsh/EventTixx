import crypto from 'node:crypto';

const deriveKey = (secret) => crypto.createHash('sha256').update(secret).digest();

export const encryptCredential = (value, secret) => {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', deriveKey(secret), iv);
    const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return [
        iv.toString('base64url'),
        cipher.getAuthTag().toString('base64url'),
        encrypted.toString('base64url'),
    ].join('.');
};

export const decryptCredential = (value, secret) => {
    const [encodedIv, encodedTag, encodedCiphertext, ...extra] = value.split('.');
    if (!encodedIv || !encodedTag || !encodedCiphertext || extra.length > 0) {
        throw new Error('Stored account credential is invalid');
    }

    const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        deriveKey(secret),
        Buffer.from(encodedIv, 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(encodedTag, 'base64url'));
    return Buffer.concat([
        decipher.update(Buffer.from(encodedCiphertext, 'base64url')),
        decipher.final(),
    ]).toString('utf8');
};
