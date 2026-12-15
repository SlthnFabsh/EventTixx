import nodemailer from 'nodemailer';
import { EmailStatus, OrderStatus } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from './prisma.js';
import { createEmailVerificationToken } from './email-verification.js';
import { decryptCredential } from './credential-cipher.js';
import { createOrderTicketUrl, escapeHtml } from './mailer.logic.js';
import { AppError } from '../utils/app-error.js';
const getSafeErrorMessage = (error) => {
    let message = error instanceof Error ? `${error.name}: ${error.message}` : 'Unknown error';
    for (const secret of [env.SMTP_PASS, env.SMTP_USER]) {
        if (secret)
            message = message.replaceAll(secret, '[redacted]');
    }
    return message.slice(0, 1000);
};
const createTransporter = () => {
    if (!env.SMTP_HOST) {
        throw new AppError('EMAIL_NOT_CONFIGURED', 'Konfigurasi SMTP belum tersedia', 503);
    }
    if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASS)) {
        throw new AppError('EMAIL_CONFIGURATION_INVALID', 'Kredensial SMTP tidak lengkap', 503);
    }
    return nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        ...(env.SMTP_USER && env.SMTP_PASS
            ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } }
            : {}),
    });
};
const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const sendEmailWithRetry = async ({ toEmail, type, subject, html, logContext }) => {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
        const emailLog = await prisma.emailLog.create({
            data: {
                toEmail,
                type,
                subject,
                status: EmailStatus.QUEUED,
            },
        });
        try {
            const transporter = createTransporter();
            await transporter.sendMail({
                from: env.MAIL_FROM,
                to: toEmail,
                subject,
                html,
            });
        }
        catch (error) {
            const errorMessage = getSafeErrorMessage(error);
            await prisma.emailLog.update({
                where: { id: emailLog.id },
                data: { status: EmailStatus.FAILED, errorMessage },
            });
            console.error(`${logContext} attempt ${attempt} failed:`, error instanceof Error ? error.name : 'Unknown error');
            if (attempt < 3)
                await delay(attempt * 500);
            continue;
        }
        await prisma.emailLog.update({
            where: { id: emailLog.id },
            data: {
                status: EmailStatus.SENT,
                sentAt: new Date(),
                errorMessage: null,
            },
        });
        return { sent: true, attempts: attempt };
    }
    return { sent: false, attempts: 3 };
};
export const sendTicketEmail = async (orderId, initialEmailLogId) => {
    const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: {
            event: { select: { title: true, venueName: true, startAt: true } },
            user: { select: { id: true, name: true, email: true, emailVerifiedAt: true } },
            items: {
                include: { ticketCategory: { select: { name: true } } },
            },
            tickets: {
                include: { ticketCategory: { select: { name: true } } },
            },
        },
    });
    if (!order || order.status !== OrderStatus.PAID || order.tickets.length === 0) {
        throw new AppError('PAID_ORDER_TICKETS_NOT_FOUND', 'Tiket untuk order berbayar tidak ditemukan', 409);
    }
    const [pendingAccountCredential] = await prisma.$queryRaw`
      SELECT "encryptedPassword"
      FROM "pending_account_credentials"
      WHERE "orderId" = ${order.id}
      LIMIT 1
    `;
    const subject = `Tiket Anda untuk ${order.event.title} - ${order.orderCode}`;
    const date = new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'full',
        timeStyle: 'short',
        timeZone: 'Asia/Jakarta',
    }).format(order.event.startAt);
    const orderUrl = createOrderTicketUrl(env.APP_URL, order.orderCode, order.accessToken);
    const ticketRows = order.tickets
        .map((ticket) => `
        <tr>
          <td style="padding:12px;border-bottom:1px solid #e5e7eb">
            ${escapeHtml(ticket.ticketCategory.name)}
          </td>
          <td style="padding:12px;border-bottom:1px solid #e5e7eb">
            ${escapeHtml(ticket.ticketCode)}
          </td>
        </tr>`)
        .join('');
    const items = order.items
        .map((item) => `
        <li>${escapeHtml(item.ticketCategory.name)} × ${item.quantity}
          — Rp${item.subtotal.toLocaleString('id-ID')}</li>`)
        .join('');
    const guestCallout = order.userId
        ? ''
        : '<p>Order ini tetap dapat dibuka sebagai tamu melalui tautan tiket di atas.</p>';
    for (let attempt = 1; attempt <= 3; attempt += 1) {
        const emailLog = attempt === 1 && initialEmailLogId
            ? await prisma.emailLog.findUniqueOrThrow({
                where: { id: initialEmailLogId },
            })
            : await prisma.emailLog.create({
                data: {
                    orderId: order.id,
                    toEmail: order.buyerEmail,
                    type: 'TICKET',
                    subject,
                    status: EmailStatus.QUEUED,
                },
            });
        try {
            const password = pendingAccountCredential
                ? decryptCredential(pendingAccountCredential.encryptedPassword, env.JWT_REFRESH_SECRET)
                : null;
            const verificationUrl = password && order.user && !order.user.emailVerifiedAt
                ? `${env.APP_URL.replace(/\/$/, '')}/verify-email?token=${encodeURIComponent(createEmailVerificationToken(order.user))}`
                : null;
            const accountDetails = password
                ? `<h2 style="font-size:18px">Akun EventTixx Anda</h2>
                  <p>Akun telah dibuat untuk email <strong>${escapeHtml(order.buyerEmail)}</strong>.</p>
                  <p>Password awal: <strong>${escapeHtml(password)}</strong></p>
                  ${verificationUrl
                      ? `<p><a href="${escapeHtml(verificationUrl)}">Verifikasi email akun</a></p>`
                      : ''}`
                : '';
            const html = `
            <!doctype html>
            <html lang="id">
              <body style="margin:0;background:#f3f4f6;font-family:Arial,sans-serif;color:#111827">
                <div style="max-width:640px;margin:24px auto;padding:24px;background:#fff;border-radius:12px">
                  <h1 style="font-size:24px">Pembayaran berhasil</h1>
                  <p>Pesanan <strong>${escapeHtml(order.orderCode)}</strong> untuk
                    <strong>${escapeHtml(order.event.title)}</strong> sudah dikonfirmasi.</p>
                  <p>${escapeHtml(order.event.venueName)} · ${escapeHtml(date)}</p>
                  ${accountDetails}
                  <h2 style="font-size:18px">Ringkasan pesanan</h2>
                  <ul>${items}</ul>
                  <p>Total: <strong>Rp${order.totalAmount.toLocaleString('id-ID')}</strong></p>
                  <h2 style="font-size:18px">Tiket Anda</h2>
                  <table style="width:100%;border-collapse:collapse">
                    <thead><tr><th align="left">Kategori</th><th align="left">Kode tiket</th></tr></thead>
                    <tbody>${ticketRows}</tbody>
                  </table>
                  <p style="text-align:center">
                    <a href="${escapeHtml(orderUrl)}"
                      style="display:inline-block;padding:12px 20px;background:#6d28d9;color:#fff;text-decoration:none;border-radius:8px">
                      Lihat QR Tiket Online
                    </a>
                  </p>
                  ${guestCallout}
                </div>
              </body>
            </html>`;
            const transporter = createTransporter();
            await transporter.sendMail({
                from: env.MAIL_FROM,
                to: order.buyerEmail,
                subject,
                html,
            });
        }
        catch (error) {
            const errorMessage = getSafeErrorMessage(error);
            await prisma.emailLog.update({
                where: { id: emailLog.id },
                data: { status: EmailStatus.FAILED, errorMessage },
            });
            console.error(`Ticket email attempt ${attempt} failed for order ${order.orderCode}:`, error instanceof Error ? error.name : 'Unknown error');
            if (attempt < 3)
                await delay(attempt * 500);
            continue;
        }
        await prisma.emailLog.update({
            where: { id: emailLog.id },
            data: {
                status: EmailStatus.SENT,
                sentAt: new Date(),
                errorMessage: null,
            },
        });
        if (pendingAccountCredential) {
            await prisma.$executeRaw`
              DELETE FROM "pending_account_credentials"
              WHERE "orderId" = ${order.id}
            `;
        }
        return { sent: true, attempts: attempt };
    }
    return { sent: false, attempts: 3 };
};
export const sendVerificationEmail = async (user, token) => {
    const subject = 'Verifikasi email EventTixx';
    const verificationUrl = `${env.APP_URL.replace(/\/$/, '')}/verify-email?token=${encodeURIComponent(token)}`;
    const html = `
    <!doctype html>
    <html lang="id">
      <body style="font-family:Arial,sans-serif;color:#111827">
        <h1>Verifikasi email</h1>
        <p>Halo ${escapeHtml(user.name)}, klik tautan berikut untuk memverifikasi email Anda.</p>
        <p><a href="${escapeHtml(verificationUrl)}">Verifikasi email EventTixx</a></p>
        <p>Tautan berlaku selama 24 jam. Abaikan email ini jika Anda tidak membuat akun.</p>
      </body>
    </html>`;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
        const emailLog = await prisma.emailLog.create({
            data: {
                toEmail: user.email,
                type: 'VERIFY_EMAIL',
                subject,
                status: EmailStatus.QUEUED,
            },
        });
        try {
            const transporter = createTransporter();
            await transporter.sendMail({
                from: env.MAIL_FROM,
                to: user.email,
                subject,
                html,
            });
        }
        catch (error) {
            const errorMessage = getSafeErrorMessage(error);
            await prisma.emailLog.update({
                where: { id: emailLog.id },
                data: { status: EmailStatus.FAILED, errorMessage },
            });
            console.error(`Verification email attempt ${attempt} failed for user ${user.id}:`, error instanceof Error ? error.name : 'Unknown error');
            if (attempt < 3)
                await delay(attempt * 500);
            continue;
        }
        await prisma.emailLog.update({
            where: { id: emailLog.id },
            data: {
                status: EmailStatus.SENT,
                sentAt: new Date(),
                errorMessage: null,
            },
        });
        return { sent: true, attempts: attempt };
    }
    return { sent: false, attempts: 3 };
};
export const sendRegistrationOtpEmail = async ({ email, code, expiresMinutes }) => {
    const subject = 'Kode OTP pendaftaran EventTixx';
    const html = `
    <!doctype html>
    <html lang="id">
      <body style="font-family:Arial,sans-serif;color:#111827">
        <h1>Verifikasi email pendaftaran</h1>
        <p>Gunakan kode berikut untuk melanjutkan pendaftaran akun EventTixx:</p>
        <p style="font-size:32px;font-weight:bold;letter-spacing:8px">${escapeHtml(code)}</p>
        <p>Kode berlaku selama ${expiresMinutes} menit. Jangan bagikan kode ini kepada siapa pun.</p>
        <p>Abaikan email ini jika Anda tidak meminta kode pendaftaran.</p>
      </body>
    </html>`;
    return sendEmailWithRetry({
        toEmail: email,
        type: 'REGISTER_OTP',
        subject,
        html,
        logContext: `Registration OTP email for ${email}`,
    });
};
const organizerStatusCopy = {
    SUBMITTED: {
        type: 'ORGANIZER_SUBMITTED',
        subject: 'Pengajuan organizer EventTixx diterima',
        heading: 'Pengajuan organizer diterima',
        body: (organizerName) => `Pengajuan organizer <strong>${escapeHtml(organizerName)}</strong> sudah kami terima dan sedang ditinjau admin. Kami akan mengabari lewat email setelah pengajuan Anda diverifikasi.`,
    },
    VERIFIED: {
        type: 'ORGANIZER_VERIFIED',
        subject: 'Organizer EventTixx Anda sudah aktif',
        heading: 'Organizer Anda sudah aktif',
        body: (organizerName) => `Organizer <strong>${escapeHtml(organizerName)}</strong> sudah diverifikasi. Akun Anda sekarang dapat mengelola event melalui organizer dashboard.`,
    },
    REJECTED: {
        type: 'ORGANIZER_SUSPENDED',
        subject: 'Pengajuan organizer EventTixx tidak disetujui',
        heading: 'Pengajuan organizer tidak disetujui',
        body: (organizerName) => `Pengajuan organizer <strong>${escapeHtml(organizerName)}</strong> belum dapat kami setujui.`,
    },
    SUSPENDED: {
        type: 'ORGANIZER_SUSPENDED',
        subject: 'Organizer EventTixx Anda ditangguhkan',
        heading: 'Organizer Anda ditangguhkan',
        body: (organizerName) => `Organizer <strong>${escapeHtml(organizerName)}</strong> untuk sementara ditangguhkan oleh admin.`,
    },
};
export const sendOrganizerStatusEmail = async ({ toEmail, userName, organizerName, status, reason }) => {
    const copy = organizerStatusCopy[status];
    if (!copy) {
        throw new AppError('ORGANIZER_EMAIL_STATUS_INVALID', 'Status email organizer tidak dikenal', 400);
    }
    const dashboardUrl = `${env.APP_URL.replace(/\/$/, '')}/workspace/organizer`;
    const reasonBlock = (status === 'REJECTED' || status === 'SUSPENDED') && reason
        ? `<p><strong>Alasan:</strong> ${escapeHtml(reason)}</p>`
        : '';
    const actionBlock = status === 'VERIFIED'
        ? `<p><a href="${escapeHtml(dashboardUrl)}">Buka organizer dashboard</a></p>`
        : '';
    const html = `
    <!doctype html>
    <html lang="id">
      <body style="font-family:Arial,sans-serif;color:#111827">
        <h1>${escapeHtml(copy.heading)}</h1>
        <p>Halo ${escapeHtml(userName)},</p>
        <p>${copy.body(organizerName)}</p>
        ${reasonBlock}
        ${actionBlock}
      </body>
    </html>`;
    return sendEmailWithRetry({
        toEmail,
        type: copy.type,
        subject: copy.subject,
        html,
        logContext: `Organizer ${status} email for ${toEmail}`,
    });
};
