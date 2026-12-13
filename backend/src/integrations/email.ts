import type { Transporter } from 'nodemailer';
import nodemailer from 'nodemailer';

// Message builders (pure; used by the immediate senders and by the A12 outbox worker).
export function deletionMail(hostEmails: string[], deletedByName: string, deletedAt: Date, callCount: number) {
    return {
                from: process.env.EMAIL_USER || 'your-email@gmail.com',
                to: hostEmails.join(','),
                subject: 'CallFlow - Completed Calls Deleted',
                html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #dc2626;">🗑️ Completed Calls Deletion Notice</h2>
          <p>A HOST user has deleted completed calls from the system.</p>
          <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <strong>Deleted By:</strong> ${deletedByName}<br>
            <strong>Date:</strong> ${deletedAt.toLocaleDateString()}<br>
            <strong>Time:</strong> ${deletedAt.toLocaleTimeString()}<br>
            <strong>Number of Calls Deleted:</strong> ${callCount}
          </div>
          <p style="color: #6b7280; font-size: 12px;">
            This is an automated notification. The deleted data has been exported to the HOST's device.
          </p>
          <hr style="margin: 30px 0;">
          <p style="color: #6b7280; font-size: 12px;">CallFlow Call Management System</p>
        </div>
      `
            };
}

export function serviceDeletionMail(hostEmails: string[], deletedByName: string, deletedAt: Date, serviceCount: number) {
    return {
                from: process.env.EMAIL_USER || 'your-email@gmail.com',
                to: hostEmails.join(','),
                subject: 'CallFlow - Delivered Services Deleted',
                html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #dc2626;">🗑️ Delivered Services Deletion Notice</h2>
          <p>A HOST user has deleted delivered services from the system.</p>
          <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <strong>Deleted By:</strong> ${deletedByName}<br>
            <strong>Date:</strong> ${deletedAt.toLocaleDateString()}<br>
            <strong>Time:</strong> ${deletedAt.toLocaleTimeString()}<br>
            <strong>Number of Services Deleted:</strong> ${serviceCount}
          </div>
          <p style="color: #6b7280; font-size: 12px;">
            This is an automated notification. The deleted data has been exported to the HOST's device.
          </p>
          <hr style="margin: 30px 0;">
          <p style="color: #6b7280; font-size: 12px;">CallFlow Call Management System</p>
        </div>
      `
            };
}

export function createEmailTransport() {
    return nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 10000
    });
}

export function createEmailService(emailTransporter: Transporter) {
    async function sendOTPEmail(email: string, otp: string): Promise<boolean> {
        try {
            const mailOptions = {
                from: process.env.EMAIL_USER || 'your-email@gmail.com',
                to: email,
                subject: 'CallFlow - Password Reset OTP',
                html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">CallFlow Secret Password Reset</h2>
          <p>You have requested to reset your secret password for accessing User Management. Please use the following OTP to proceed:</p>
          <div style="background-color: #f3f4f6; padding: 20px; text-align: center; margin: 20px 0;">
            <h1 style="color: #1f2937; font-size: 32px; margin: 0; letter-spacing: 5px;">${otp}</h1>
          </div>
          <p>This OTP will expire in 10 minutes.</p>
          <p>If you didn't request this secret password reset, please ignore this email.</p>
          <hr style="margin: 30px 0;">
          <p style="color: #6b7280; font-size: 12px;">CallFlow Call Management System</p>
        </div>
      `
            };

            await emailTransporter.sendMail(mailOptions);
            return true;
        } catch (error) {
            console.error('Failed to send OTP email:', error);
            return false;
        }
    }

    async function sendDeletionNotificationEmail(
        hostEmails: string[],
        deletedByName: string,
        deletedAt: Date,
        callCount: number
    ): Promise<void> {
        try {
            const mailOptions = deletionMail(hostEmails, deletedByName, deletedAt, callCount);

            await emailTransporter.sendMail(mailOptions);
        } catch (error) {
            console.error('Failed to send deletion notification email:', error);
        }
    }

    async function sendServiceDeletionNotificationEmail(
        hostEmails: string[],
        deletedByName: string,
        deletedAt: Date,
        serviceCount: number
    ): Promise<void> {
        try {
            const mailOptions = serviceDeletionMail(hostEmails, deletedByName, deletedAt, serviceCount);

            await emailTransporter.sendMail(mailOptions);
        } catch (error) {
            console.error('Failed to send service deletion notification email:', error);
        }
    }
    return { sendOTPEmail, sendDeletionNotificationEmail, sendServiceDeletionNotificationEmail };
}
