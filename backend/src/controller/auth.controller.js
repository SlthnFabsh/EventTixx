import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';
import { ok } from '../utils/response.js';
import { authService } from '../services/auth.service.js';
const REFRESH_COOKIE = 'refreshToken';
const getCookieOptions = () => ({
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: (env.NODE_ENV === 'production' ? 'none' : 'lax'),
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
});
const extractRefreshToken = (req) => {
    return (req.cookies?.[REFRESH_COOKIE] ??
        req.body?.refreshToken);
};
export const authController = {
    async requestRegistrationOtp(req, res) {
        const result = await authService.requestRegistrationOtp(req.body.email);
        ok(res, result, result.sent
            ? 'Kode OTP berhasil dikirim ke email Anda'
            : 'Kode OTP belum berhasil dikirim, silakan coba lagi');
    },
    async verifyRegistrationOtp(req, res) {
        const { email, code } = req.body;
        const result = await authService.verifyRegistrationOtp(email, code);
        ok(res, result, 'Email berhasil diverifikasi');
    },
    async completeRegistration(req, res) {
        const input = req.body;
        const result = await authService.completeRegistration(input);
        res.cookie(REFRESH_COOKIE, result.refreshToken, getCookieOptions());
        ok(res, result, 'Registrasi berhasil', 201);
    },
    async verifyEmail(req, res) {
        const result = await authService.verifyEmail(req.body.token);
        ok(res, result, 'Email berhasil diverifikasi');
    },
    async resendVerificationEmail(req, res) {
        const result = await authService.resendVerificationEmail(req.user.id);
        ok(res, result, result.sent
            ? 'Email verifikasi berhasil dikirim'
            : 'Email verifikasi belum berhasil dikirim');
    },
    async login(req, res) {
        const input = req.body;
        const result = await authService.login(input);
        res.cookie(REFRESH_COOKIE, result.refreshToken, getCookieOptions());
        ok(res, result, 'Login berhasil');
    },
    async refresh(req, res) {
        const token = extractRefreshToken(req);
        if (!token) {
            throw new AppError('TOKEN_REQUIRED', 'Refresh token diperlukan', 400);
        }
        const result = await authService.refresh(token);
        res.cookie(REFRESH_COOKIE, result.refreshToken, getCookieOptions());
        ok(res, result, 'Token berhasil diperbarui');
    },
    async logout(req, res) {
        const token = extractRefreshToken(req);
        await authService.logout(token);
        res.clearCookie(REFRESH_COOKIE, {
            ...getCookieOptions(),
            maxAge: undefined,
        });
        ok(res, null, 'Logout berhasil');
    },
    async getMe(req, res) {
        const userId = req.user.id;
        const result = await authService.getMe(userId);
        ok(res, result);
    },
    async updateMe(req, res) {
        const userId = req.user.id;
        const input = req.body;
        const result = await authService.updateMe(userId, input);
        ok(res, result, 'Profil berhasil diperbarui');
    },
};
